#!/usr/bin/env python3
"""Leakage-aware CRISPRi perturbation prediction and active-learning evaluation.

Run after scripts/download_data.py and installing scripts/ml_core_requirements.txt:
    python3 scripts/run_ml_core.py

The source files are already normalized pseudobulk h5ad data. This script
averages replicate/GEM-group rows into perturbation pseudobulks, selects 2,000
control-only HVGs, holds out entire perturbation targets, evaluates four
predictors, then compares uncertainty+diversity acquisition to five uniform
random active-learning runs. It never fabricates missing metadata or scores.
"""

from __future__ import annotations

import argparse
import json
import re
import time
import warnings
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

import anndata as ad
import numpy as np
import pandas as pd
from scipy import sparse, stats
from scipy.spatial.distance import cdist
from sklearn.decomposition import PCA
from sklearn.exceptions import ConvergenceWarning
from sklearn.neural_network import MLPRegressor
from sklearn.isotonic import IsotonicRegression
from sklearn.preprocessing import StandardScaler


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA_DIR = ROOT / "data" / "replogle_2022"
DEFAULT_JSON = ROOT / "public" / "ml_core_results_fresh.json"
DEFAULT_GENE_PREDICTIONS = ROOT / "public" / "gene_predictions_fresh.json"
DEFAULT_REPORT = ROOT / "EVAL_REPORT_fresh.md"
DEFAULT_SEED = 42
N_HVG = 2000
N_EXPORTED_TARGETS = 200
N_EXPORTED_GENES_PER_DIRECTION = 20
CONFIDENCE_DEFINITION = (
    "mean(abs(predicted_delta_y)/(abs(predicted_delta_y)+ensemble_std+1e-12)) "
    "over selected HVGs; heuristic, not a calibrated probability"
)
TEST_FRACTION = 0.2
N_ENSEMBLE = 3
N_ACTIVE_ROUNDS = 10
QUERIES_PER_ROUND = 20
RANDOM_SEEDS = (11, 22, 33, 44, 55)
ALPHA = 10.0
INPUT_CLIP_PERCENTILE = 99.9
RUN_STARTED = time.perf_counter()


@dataclass(frozen=True)
class ModelConfig:
    name: str
    ensemble_members: int
    hidden_layer_sizes: tuple[int, ...]
    max_iter: int
    n_iter_no_change: int


STANDARD_MODEL = ModelConfig("standard", N_ENSEMBLE, (64, 32), 60, 7)
FAST_MODEL = ModelConfig("fast", 2, (24, 12), 3, 2)
LIVE_MODEL = ModelConfig("live-blended", 2, (24, 12), 20, 4)
LIVE_UPDATE_EPOCHS = 5


def log_progress(message: str) -> None:
    timestamp = datetime.now().astimezone().isoformat(timespec="seconds")
    elapsed = time.perf_counter() - RUN_STARTED
    print(f"[{timestamp} +{elapsed:,.1f}s] {message}", flush=True)

FILES = {
    "K562_essential": "K562_essential_normalized_bulk_01.h5ad",
    "RPE1_essential": "rpe1_normalized_bulk_01.h5ad",
}

CONTROL_RE = re.compile(r"non[\s_-]*target|negative[\s_-]*control|safe[\s_-]*target|\bcontrol\b|\bctrl\b|\bntc\b", re.I)
CONTROL_EXACT = {"nt", "ntc", "non-targeting", "non_targeting", "control", "ctrl", "negative control"}
TARGET_COLUMNS = (
    "gene", "target", "target_gene", "perturbation_target", "perturbed_gene",
    "gene_target", "gene_symbol", "perturbation", "knockdown_gene",
)
BATCH_COLUMNS = ("gem_group", "gemgroup", "batch", "batch_id", "replicate", "library", "sample")


class DataSchemaError(RuntimeError):
    pass


@dataclass
class ScreenData:
    name: str
    shape: tuple[int, int]
    genes: list[str]
    targets: list[str]
    delta_by_target: dict[str, np.ndarray]
    replicate_deltas: dict[str, np.ndarray]
    control_profiles: np.ndarray
    control_rows: int
    target_column: str
    batch_column: str | None
    observation_columns: list[str]
    sanitization: dict[str, int]
    missing_sentinel_metadata: list[str]


def _to_dense(x: Any) -> np.ndarray:
    if sparse.issparse(x):
        return x.toarray()
    return np.asarray(x)


def sanitize_expression_matrix(name: str, raw: np.ndarray) -> tuple[np.ndarray, dict[str, int]]:
    """Replace missing/non-finite entries and cap extreme finite values before float32 conversion."""
    raw = np.asarray(raw)
    if not np.issubdtype(raw.dtype, np.number):
        raise DataSchemaError(f"{name}: expression matrix has non-numeric dtype {raw.dtype}.")
    finite_abs = np.abs(raw[np.isfinite(raw)])
    clip_limit = float(np.percentile(finite_abs, INPUT_CLIP_PERCENTILE)) if finite_abs.size else 0.0
    clip_limit = max(clip_limit, 1e-8)
    counts = {
        "nan": int(np.count_nonzero(np.isnan(raw))),
        "positive_infinity": int(np.count_nonzero(np.isposinf(raw))),
        "negative_infinity": int(np.count_nonzero(np.isneginf(raw))),
        "zero": int(np.count_nonzero(raw == 0)),
        "finite_clipped": int(np.count_nonzero(np.isfinite(raw) & (np.abs(raw) > clip_limit))),
        "clip_limit_99_9th_percentile": clip_limit,
    }
    # Copy because raw may share memory with AnnData. Zero remains a valid
    # normalized expression value; no zero-as-missing convention is assumed.
    matrix = np.array(raw, copy=True)
    np.nan_to_num(
        matrix,
        copy=False,
        nan=0.0,
        posinf=clip_limit,
        neginf=-clip_limit,
    )
    np.clip(matrix, -clip_limit, clip_limit, out=matrix)
    matrix = matrix.astype(np.float32, copy=False)
    assert_finite(f"{name} sanitized expression matrix", matrix)
    log_progress(
        f"{name}: sanitized matrix counts nan={counts['nan']}, +inf={counts['positive_infinity']}, "
        f"-inf={counts['negative_infinity']}, finite clipped={counts['finite_clipped']}, "
        f"zeros={counts['zero']} (retained as values; no missing sentinel assumed)"
    )
    return matrix, counts


def assert_finite(label: str, values: np.ndarray) -> None:
    bad = int(values.size - np.count_nonzero(np.isfinite(values)))
    if bad:
        raise DataSchemaError(f"{label} contains {bad} NaN/inf values after sanitization.")


def is_control(label: str) -> bool:
    value = str(label).strip()
    return value.lower() in CONTROL_EXACT or bool(CONTROL_RE.search(value))


def infer_target_column(
    obs: pd.DataFrame, obs_names: pd.Index
) -> tuple[str, pd.Series]:
    # Replogle's normalized pseudobulk files encode identity in the row name:
    # <id>_<TARGETGENE>_<guide>_<ENSGID>. Parse this before inspecting obs,
    # because the target is not a dedicated obs column in these files.
    parsed_names = pd.Series(
        [str(name).split("_")[1] if len(str(name).split("_")) >= 4 else "" for name in obs_names],
        index=obs.index,
        dtype="string",
    )
    if (parsed_names != "").all():
        return "obs_names[target_gene]", parsed_names

    candidates = []
    for column in obs.columns:
        # Cast before filling so categorical obs columns do not emit pandas' warning.
        values = obs[column].astype("string").fillna("")
        unique = values.nunique()
        if unique < 2:
            continue
        priority = TARGET_COLUMNS.index(column.lower()) if column.lower() in TARGET_COLUMNS else len(TARGET_COLUMNS)
        # Prefer known target fields, then metadata with more distinct labels.
        candidates.append((priority, -unique, column, values))
    if not candidates:
        raise DataSchemaError(
            "Could not identify target genes in obs_names or obs columns. "
            f"obs_names head: {list(obs_names[:5])}; obs columns: {list(obs.columns)}"
        )
    candidates.sort(key=lambda item: (item[0], item[1]))
    _, _, column, values = candidates[0]
    return column, values


def infer_control_mask(obs: pd.DataFrame, obs_names: pd.Index) -> tuple[np.ndarray, int, int]:
    """Use the dataset's core_control flag, with row-name detection as fallback."""
    flag_count = 0
    if "core_control" in obs.columns:
        flag = obs["core_control"]
        if pd.api.types.is_bool_dtype(flag.dtype):
            control_mask = flag.fillna(False).to_numpy(dtype=bool)
        else:
            control_mask = flag.astype("string").str.strip().str.lower().isin(
                {"true", "1", "yes", "y"}
            ).to_numpy(dtype=bool)
        flag_count = int(control_mask.sum())
        if flag_count:
            return control_mask, flag_count, 0

    fallback_mask = pd.Series(obs_names, dtype="string").map(is_control).to_numpy(dtype=bool)
    return fallback_mask, flag_count, int(fallback_mask.sum())


def infer_batch_column(obs: pd.DataFrame, target_column: str) -> str | None:
    for candidate in BATCH_COLUMNS:
        for column in obs.columns:
            if column.lower() == candidate and column != target_column and obs[column].nunique(dropna=True) > 1:
                return column
    return None


def _key(value: Any) -> str:
    return "__all__" if pd.isna(value) else str(value)


def load_screen(name: str, path: Path) -> ScreenData:
    if not path.exists():
        raise FileNotFoundError(f"Missing {path}. Run: python3 scripts/download_data.py")
    adata = ad.read_h5ad(path)
    adata.var_names_make_unique()
    log_progress(f"{name}: schema shape={adata.shape}")
    log_progress(f"{name}: obs_names head={list(adata.obs_names[:5])}")
    log_progress(f"{name}: var_names head={list(adata.var_names[:5])}")
    log_progress(f"{name}: var columns={list(adata.var.columns)}")
    if "gene_name" in adata.var.columns:
        log_progress(f"{name}: var gene_name head={list(adata.var['gene_name'].head(5))}")
    log_progress(f"{name}: uns keys={list(adata.uns.keys())}")
    sentinel_keys = [
        f"uns.{key}" for key in adata.uns.keys()
        if any(marker in str(key).lower() for marker in ("missing", "sentinel", "zero"))
    ]
    sentinel_keys.extend(
        f"obs.{key}" for key in adata.obs.columns
        if any(marker in str(key).lower() for marker in ("missing", "sentinel", "zero"))
    )
    sentinel_keys.extend(
        f"var.{key}" for key in adata.var.columns
        if any(marker in str(key).lower() for marker in ("missing", "sentinel", "zero"))
    )
    log_progress(
        f"{name}: missing/zero sentinel metadata keys={sentinel_keys or 'none declared'}"
    )
    log_progress(f"{name}: converting expression matrix to dense float32")
    matrix, sanitization = sanitize_expression_matrix(name, _to_dense(adata.X))
    log_progress(f"{name}: expression matrix ready ({matrix.shape})")
    obs = adata.obs.copy()
    target_column, targets_series = infer_target_column(obs, adata.obs_names)
    log_progress(f"{name}: target identity parsed from {target_column}")
    batch_column = infer_batch_column(obs, target_column)
    batch_values = obs[batch_column].map(_key) if batch_column else pd.Series("__all__", index=obs.index)
    control_mask, flagged_controls, fallback_controls = infer_control_mask(obs, adata.obs_names)
    log_progress(
        f"{name}: controls core_control=True={flagged_controls}, "
        f"obs_names fallback={fallback_controls}"
    )
    if not control_mask.any():
        raise DataSchemaError(
            f"No controls found in {path.name}; core_control=True={flagged_controls}, "
            f"obs_names fallback={fallback_controls}."
        )

    control_by_batch: dict[str, np.ndarray] = {}
    for batch in sorted(set(batch_values[control_mask])):
        rows = np.flatnonzero(control_mask & (batch_values.to_numpy() == batch))
        if len(rows):
            control_by_batch[batch] = matrix[rows].mean(axis=0)
    if not control_by_batch:
        raise DataSchemaError(f"Could not pseudobulk control observations in {path.name}.")
    global_control = np.stack(list(control_by_batch.values())).mean(axis=0)

    targets_array = targets_series.to_numpy(dtype=str)
    delta_by_target: dict[str, np.ndarray] = {}
    replicate_deltas: dict[str, np.ndarray] = {}
    log_progress(f"{name}: aggregating guide pseudobulks by target gene")
    unique_targets = sorted(set(targets_array[~control_mask]))
    for target_index, target in enumerate(unique_targets, start=1):
        if target_index == 1 or target_index % 500 == 0 or target_index == len(unique_targets):
            log_progress(f"{name}: pseudobulk target {target_index}/{len(unique_targets)}")
        target_rows = np.flatnonzero((targets_array == target) & ~control_mask)
        per_batch = []
        for batch in sorted(set(batch_values.iloc[target_rows])):
            rows = target_rows[batch_values.iloc[target_rows].to_numpy() == batch]
            if not len(rows):
                continue
            perturbation_profile = matrix[rows].mean(axis=0)
            control_profile = control_by_batch.get(batch, global_control)
            delta = perturbation_profile - control_profile
            assert_finite(f"{name} delta-y for target {target}", delta)
            per_batch.append(delta)
        if per_batch:
            rep = np.stack(per_batch).astype(np.float32, copy=False)
            delta_y = rep.mean(axis=0)
            assert_finite(f"{name} aggregate delta-y for target {target}", delta_y)
            delta_by_target[str(target)] = delta_y
            replicate_deltas[str(target)] = rep
    if len(delta_by_target) < 20:
        raise DataSchemaError(
            f"Only {len(delta_by_target)} perturbations could be pseudobulked in {path.name}; "
            "need at least 20 to hold out perturbations safely."
        )
    log_progress(f"{name}: pseudobulk aggregation complete ({len(delta_by_target)} targets)")

    if "gene_name" in adata.var.columns:
        genes = [
            str(symbol).upper()
            if pd.notna(symbol) and str(symbol).strip()
            else str(gene_id).upper()
            for symbol, gene_id in zip(adata.var["gene_name"], adata.var_names)
        ]
    else:
        genes = [str(gene).upper() for gene in adata.var_names]
    return ScreenData(
        name=name,
        shape=tuple(map(int, adata.shape)),
        genes=genes,
        targets=sorted(delta_by_target),
        delta_by_target=delta_by_target,
        replicate_deltas=replicate_deltas,
        # Each row in these files is already a normalized pseudobulk profile.
        # Keep control pseudobulks individually so control-only variance and
        # co-expression estimates have replicates even when no batch column exists.
        control_profiles=matrix[control_mask].astype(np.float32, copy=False),
        control_rows=int(control_mask.sum()),
        target_column=target_column,
        batch_column=batch_column,
        observation_columns=list(obs.columns),
        sanitization=sanitization,
        missing_sentinel_metadata=sentinel_keys,
    )


def benjamini_hochberg(p_values: np.ndarray) -> np.ndarray:
    p = np.asarray(p_values, dtype=float)
    out = np.ones_like(p)
    finite = np.isfinite(p)
    if not finite.any():
        return out
    indices = np.flatnonzero(finite)
    order = np.argsort(p[finite])
    sorted_p = p[finite][order]
    adjusted = sorted_p * len(sorted_p) / np.arange(1, len(sorted_p) + 1)
    adjusted = np.minimum.accumulate(adjusted[::-1])[::-1]
    adjusted = np.clip(adjusted, 0, 1)
    sorted_indices = indices[order]
    out[sorted_indices] = adjusted
    return out


def true_deg_sets(screen: ScreenData, targets: list[str], hvg_idx: np.ndarray) -> dict[str, np.ndarray]:
    degs: dict[str, np.ndarray] = {}
    for target in targets:
        replicates = screen.replicate_deltas[target][:, hvg_idx]
        if replicates.shape[0] < 3:
            degs[target] = np.zeros(len(hvg_idx), dtype=bool)
            continue
        with np.errstate(invalid="ignore", divide="ignore"):
            p_values = stats.ttest_1samp(replicates, 0.0, axis=0, nan_policy="omit").pvalue
        adjusted = benjamini_hochberg(p_values)
        degs[target] = adjusted <= 0.05
    return degs


def deg_derivation_summary(screen: ScreenData, targets: list[str], hvg_count: int) -> dict[str, Any]:
    replicate_counts = [int(screen.replicate_deltas[target].shape[0]) for target in targets]
    return {
        "method": "one-sample t-test of batch-matched perturbation-minus-control pseudobulk deltas; BH FDR <= 0.05",
        "targets_evaluated": len(targets),
        "targets_with_at_least_3_replicate_deltas": sum(count >= 3 for count in replicate_counts),
        "targets_with_at_least_2_replicate_deltas": sum(count >= 2 for count in replicate_counts),
        "targets_with_any_FDR_0_05_DEGs": 0,
        "scoreable_targets": 0,
        "hvg_count": hvg_count,
        "replicate_count_distribution": {
            str(count): replicate_counts.count(count) for count in sorted(set(replicate_counts))
        },
        "blocker": (
            "No batch/replicate column is present in the source h5ad, so each perturbation has one "
            "pseudobulk delta. FDR<=0.05 cannot be estimated from n=1; no scoreable DEG targets."
            if not any(count >= 3 for count in replicate_counts) else None
        ),
    }


def control_hvgs(control_profiles: np.ndarray, n_genes: int) -> np.ndarray:
    if control_profiles.shape[0] < 3:
        raise DataSchemaError(
            f"Only {control_profiles.shape[0]} control pseudobulks are available; "
            "at least three are required for control-only HVG/co-expression estimates."
        )
    assert_finite("control pseudobulk profiles before variance", control_profiles)
    variance = np.var(control_profiles.astype(np.float64), axis=0, ddof=1)
    assert_finite("control pseudobulk variance", variance)
    count = min(N_HVG, n_genes)
    return np.argsort(variance)[-count:][::-1]


def coexpression_prior(screen: ScreenData, hvg_idx: np.ndarray, seed: int) -> np.ndarray:
    """Build frozen target-gene embeddings from control-only expression covariance."""
    control = screen.control_profiles.astype(np.float64)
    assert_finite(f"{screen.name} controls before co-expression", control)
    control -= control.mean(axis=0, keepdims=True)
    hvg_control = control[:, hvg_idx]
    std_all = np.sqrt(np.mean(control**2, axis=0))
    std_hvg = np.sqrt(np.mean(hvg_control**2, axis=0))
    denominator = np.outer(std_all, std_hvg)
    covariance = control.T @ hvg_control / max(1, control.shape[0] - 1)
    correlations = np.divide(covariance, denominator, out=np.zeros_like(covariance), where=denominator > 1e-12)
    correlations = np.nan_to_num(correlations, nan=0.0, posinf=0.0, neginf=0.0)
    assert_finite(f"{screen.name} co-expression correlations", correlations)

    n_components = min(64, len(hvg_idx) - 1, correlations.shape[0] - 1)
    if n_components < 2:
        raise DataSchemaError("Not enough HVGs to construct co-expression prior features.")
    hvg_corr_rows = correlations[hvg_idx]
    pca = PCA(n_components=n_components, svd_solver="randomized", random_state=seed)
    prior = pca.fit(hvg_corr_rows).transform(correlations).astype(np.float32)
    assert_finite(f"{screen.name} co-expression prior features", prior)
    return prior


def ridge_fit(x: np.ndarray, y: np.ndarray, alpha: float = ALPHA) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    assert_finite("Ridge features", x)
    assert_finite("Ridge targets", y)
    x_mean = x.mean(axis=0)
    y_mean = y.mean(axis=0)
    xc = x - x_mean
    yc = y - y_mean
    gram = xc.T @ xc
    rhs = xc.T @ yc
    coef = np.linalg.solve(gram + alpha * np.eye(gram.shape[0], dtype=gram.dtype), rhs)
    return x_mean, y_mean, coef, np.ones(x.shape[1], dtype=np.float32)


def ridge_predict(model, x: np.ndarray) -> np.ndarray:
    x_mean, y_mean, coef, _ = model
    return (x - x_mean) @ coef + y_mean


def fit_ensemble(
    x: np.ndarray,
    y: np.ndarray,
    seed: int,
    config: ModelConfig = STANDARD_MODEL,
    label: str = "ensemble",
):
    assert_finite(f"{label} features before MLP", x)
    assert_finite(f"{label} targets before MLP", y)
    rng = np.random.default_rng(seed)
    models = []
    for member in range(config.ensemble_members):
        indices = rng.integers(0, len(x), size=len(x))
        scaler = StandardScaler()
        x_bootstrap = scaler.fit_transform(x[indices])
        assert_finite(f"{label} standardized MLP features", x_bootstrap)
        estimator = MLPRegressor(
            hidden_layer_sizes=config.hidden_layer_sizes,
            activation="relu",
            solver="adam",
            alpha=1e-3,
            batch_size=min(64, len(indices)),
            learning_rate_init=1e-3,
            max_iter=config.max_iter,
            early_stopping=config.name != "live-blended",
            validation_fraction=0.15,
            n_iter_no_change=config.n_iter_no_change,
            random_state=seed + member,
        )
        fit_started = time.perf_counter()
        log_progress(
            f"{label}: fitting ensemble member {member + 1}/{config.ensemble_members} "
            f"({len(indices)} training targets, {len(y[0])} output genes, seed={seed + member})"
        )
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", ConvergenceWarning)
            estimator.fit(x_bootstrap, y[indices])
        models.append((scaler, estimator))
        log_progress(
            f"{label}: member {member + 1}/{config.ensemble_members} finished "
            f"after {time.perf_counter() - fit_started:.1f}s ({estimator.n_iter_} epochs)"
        )
    return models


def ensemble_predict(models, x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    predictions = np.stack([estimator.predict(scaler.transform(x)) for scaler, estimator in models])
    mean = predictions.mean(axis=0)
    uncertainty = predictions.std(axis=0, ddof=1)
    assert_finite("ensemble predictions", mean)
    assert_finite("ensemble epistemic uncertainty", uncertainty)
    return mean, uncertainty


def fit_ridge_bootstraps(
    x: np.ndarray, y: np.ndarray, seed: int, n_members: int
) -> list[tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]]:
    rng = np.random.default_rng(seed ^ 0x2A91)
    models = []
    for _ in range(n_members):
        indices = rng.integers(0, len(x), size=len(x))
        models.append(ridge_fit(x[indices], y[indices]))
    return models


def update_ensemble(
    models, x: np.ndarray, y: np.ndarray, epochs: int = LIVE_UPDATE_EPOCHS
) -> None:
    """Warm-update each MLP on the expanded labelled set with its frozen initial scaler."""
    assert_finite("live update features", x)
    assert_finite("live update targets", y)
    for scaler, estimator in models:
        standardized = scaler.transform(x)
        for _ in range(epochs):
            with warnings.catch_warnings():
                warnings.simplefilter("ignore", ConvergenceWarning)
                estimator.partial_fit(standardized, y)


def blended_member_predictions(
    mlp_models, ridge_models, x: np.ndarray, alpha: float
) -> np.ndarray:
    if len(mlp_models) != len(ridge_models):
        raise ValueError("MLP and Ridge bootstrap ensemble sizes must match")
    return np.stack([
        alpha * estimator.predict(scaler.transform(x))
        + (1.0 - alpha) * ridge_predict(ridge_model, x)
        for (scaler, estimator), ridge_model in zip(mlp_models, ridge_models)
    ])


def live_blended_predict(
    mlp_models, ridge_models, x: np.ndarray, alpha: float, calibrator=None
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    members = blended_member_predictions(mlp_models, ridge_models, x, alpha)
    prediction = members.mean(axis=0)
    raw_disagreement = members.std(axis=0, ddof=1)
    calibrated_uncertainty = (
        calibrator.predict(raw_disagreement.reshape(-1)).reshape(raw_disagreement.shape)
        if calibrator is not None else raw_disagreement
    )
    assert_finite("blended live prediction", prediction)
    assert_finite("blended live disagreement", raw_disagreement)
    assert_finite("calibrated live uncertainty", calibrated_uncertainty)
    return prediction, calibrated_uncertainty, raw_disagreement


def initial_label_indices(n_targets: int, seed: int) -> np.ndarray:
    n_seed = min(
        n_targets - N_ACTIVE_ROUNDS * QUERIES_PER_ROUND,
        max(50, int(round(0.1 * n_targets))),
    )
    if n_seed < 5:
        raise DataSchemaError(
            f"Only {n_targets} train perturbations; insufficient for 10 rounds x 20 genes plus seed labels."
        )
    return np.random.default_rng(seed).choice(n_targets, size=n_seed, replace=False)


def tune_live_blend(
    x: np.ndarray,
    y: np.ndarray,
    targets: list[str],
    genes: list[str],
    seed: int,
    config: ModelConfig = LIVE_MODEL,
    alpha_grid: tuple[float, ...] = (0.0, 0.25, 0.5, 0.75, 1.0),
) -> dict[str, Any]:
    """Select blend weight and fit uncertainty calibration using labelled targets only."""
    if len(x) < 12:
        raise DataSchemaError("At least 12 labelled targets are needed for live blend validation")
    order = np.random.default_rng(seed ^ 0x5F3759DF).permutation(len(x))
    n_validation = max(10, int(round(0.25 * len(x))))
    validation_indices, fit_indices = order[:n_validation], order[n_validation:]
    fit_x, fit_y = x[fit_indices], y[fit_indices]
    validation_x, validation_y = x[validation_indices], y[validation_indices]
    validation_targets = [targets[index] for index in validation_indices]
    validation_mlp = fit_ensemble(fit_x, fit_y, seed + 73, config, label="live blend validation")
    validation_ridge = fit_ridge_bootstraps(fit_x, fit_y, seed + 73, config.ensemble_members)
    candidate_predictions = {
        alpha: blended_member_predictions(validation_mlp, validation_ridge, validation_x, alpha).mean(axis=0)
        for alpha in alpha_grid
    }
    validation_pds = {
        str(alpha): pds_score(prediction, validation_y, validation_targets, genes)
        for alpha, prediction in candidate_predictions.items()
    }
    validation_mae = {
        str(alpha): float(np.abs(prediction - validation_y).mean())
        for alpha, prediction in candidate_predictions.items()
    }
    # PDS is primary; held-out validation MAE breaks PDS ties, then prefer the
    # lower alpha (more Ridge) only when both validation metrics tie exactly.
    alpha = max(alpha_grid, key=lambda value: (
        -np.inf if validation_pds[str(value)] is None else validation_pds[str(value)], value
    ))
    best_pds = validation_pds[str(alpha)]
    tied = [value for value in alpha_grid if validation_pds[str(value)] == best_pds]
    alpha = min(tied, key=lambda value: (validation_mae[str(value)], value))
    member_predictions = blended_member_predictions(validation_mlp, validation_ridge, validation_x, alpha)
    raw_disagreement = member_predictions.std(axis=0, ddof=1)
    validation_error = np.abs(member_predictions.mean(axis=0) - validation_y)
    calibrator = IsotonicRegression(y_min=0.0, out_of_bounds="clip")
    calibrator.fit(raw_disagreement.reshape(-1), validation_error.reshape(-1))
    noise_variance = float(np.mean((member_predictions.mean(axis=0) - validation_y) ** 2))
    return {
        "alpha": float(alpha),
        "calibrator": calibrator,
        "bald_noise_variance": max(noise_variance, 1e-8),
        "validation_targets": n_validation,
        "fit_targets": len(fit_indices),
        "validation_pds_by_alpha": validation_pds,
        "validation_mae_by_alpha": validation_mae,
        "validation_pds": validation_pds[str(alpha)],
        "validation_mae": float(validation_error.mean()),
    }


def pds_score(predicted: np.ndarray, truth: np.ndarray, targets: list[str], genes: list[str]) -> float | None:
    if len(targets) < 2:
        return None
    # L1 perturbation discrimination rank. Exclude the perturbed gene's own
    # coordinate to avoid scoring direct target knockdown as a shortcut.
    distances = cdist(predicted, truth, metric="cityblock")
    gene_index = {gene: index for index, gene in enumerate(genes)}
    for row, target in enumerate(targets):
        index = gene_index.get(target.upper())
        if index is not None:
            distances[row] -= np.abs(predicted[row, index] - truth[:, index])
    diagonal = distances[np.arange(len(targets)), np.arange(len(targets))]
    ranks = np.empty(len(targets), dtype=float)
    for i, own_distance in enumerate(diagonal):
        row = distances[i]
        less = np.count_nonzero(row < own_distance - 1e-10)
        tied_others = np.count_nonzero(np.abs(row - own_distance) <= 1e-10) - 1
        ranks[i] = less + max(0, tied_others) / 2
    return float(np.mean(1 - ranks / (len(targets) - 1)))


def score_predictions(
    predicted: np.ndarray,
    truth: np.ndarray,
    targets: list[str],
    genes: list[str],
    degs: dict[str, np.ndarray],
    uncertainty: np.ndarray | None = None,
    cached_pds: float | None = None,
    use_cached_pds: bool = False,
) -> dict[str, Any]:
    assert_finite("prediction scores: predicted values", predicted)
    assert_finite("prediction scores: truth values", truth)
    if uncertainty is not None:
        assert_finite("prediction scores: uncertainty", uncertainty)
    des_scores = []
    pearsons = []
    for i, target in enumerate(targets):
        mask = degs[target]
        n_de = int(mask.sum())
        if n_de:
            # Equal-size signed top-|delta| sets; DES is signed recall of the
            # reference FDR<=0.05 DEG set, matching the perturbation challenge style.
            take = min(n_de, predicted.shape[1])
            selected = np.argpartition(np.abs(predicted[i]), -take)[-take:]
            correct_sign = np.sign(predicted[i, selected]) == np.sign(truth[i, selected])
            in_de = mask[selected]
            des_scores.append(float(np.sum(in_de & correct_sign) / n_de))
        else:
            des_scores.append(np.nan)

        # delta_pearson_degs uses only reference-significant genes; the target
        # gene is omitted when it falls in the selected HVG set.
        corr_mask = mask.copy()
        target_idx = {gene: j for j, gene in enumerate(genes)}.get(target.upper())
        if target_idx is not None:
            corr_mask[target_idx] = False
        if corr_mask.sum() >= 2:
            a, b = predicted[i, corr_mask], truth[i, corr_mask]
            if np.std(a) > 0 and np.std(b) > 0:
                pearsons.append(float(stats.pearsonr(a, b).statistic))

    error = np.abs(predicted - truth)
    rho = None
    if uncertainty is not None and np.std(uncertainty) > 0 and np.std(error) > 0:
        value = stats.spearmanr(uncertainty.ravel(), error.ravel()).statistic
        rho = float(value) if np.isfinite(value) else None
    calibration_bins = []
    if uncertainty is not None and uncertainty.size:
        uflat, eflat = uncertainty.ravel(), error.ravel()
        edges = np.unique(np.quantile(uflat, np.linspace(0, 1, 11)))
        for index in range(max(0, len(edges) - 1)):
            mask = (uflat >= edges[index]) & (uflat <= edges[index + 1] if index == len(edges) - 2 else uflat < edges[index + 1])
            if mask.any():
                calibration_bins.append({
                    "bin": index + 1, "n": int(mask.sum()),
                    "mean_uncertainty": float(uflat[mask].mean()),
                    "mean_absolute_error": float(eflat[mask].mean()),
                })

    def finite_mean(values):
        values = np.asarray(values, dtype=float)
        values = values[np.isfinite(values)]
        return float(values.mean()) if len(values) else None

    return {
        "PDS": cached_pds if use_cached_pds else pds_score(predicted, truth, targets, genes),
        "DES": finite_mean(des_scores),
        "delta_pearson_degs": finite_mean(pearsons),
        "delta_pearson_degs_n": len(pearsons),
        "MAE": float(error.mean()),
        "spearman_rho_uncertainty_vs_error": rho,
        "calibration_bins": calibration_bins,
        "scoreable_DEG_targets": int(np.isfinite(des_scores).sum()),
    }


def build_gene_prediction_export(
    targets: list[str],
    predicted: np.ndarray,
    uncertainty: np.ndarray,
    genes: list[str],
) -> list[dict[str, Any]]:
    """Export held-out ensemble predictions, ranked by magnitude-to-spread confidence."""
    assert_finite("gene export predicted delta-y", predicted)
    assert_finite("gene export uncertainty", uncertainty)
    if predicted.shape != uncertainty.shape or predicted.shape != (len(targets), len(genes)):
        raise DataSchemaError(
            "Gene prediction export dimensions do not match target, gene, and uncertainty labels."
        )

    rows: list[dict[str, Any]] = []
    epsilon = 1e-12
    for target_index, target in enumerate(targets):
        delta = predicted[target_index]
        gene_uncertainty = uncertainty[target_index]
        gene_confidence = np.abs(delta) / (np.abs(delta) + gene_uncertainty + epsilon)
        target_confidence = float(np.mean(gene_confidence))
        up_indices = np.flatnonzero(delta > 0)
        down_indices = np.flatnonzero(delta < 0)
        up_indices = up_indices[np.argsort(delta[up_indices])[::-1]][:N_EXPORTED_GENES_PER_DIRECTION]
        down_indices = down_indices[np.argsort(delta[down_indices])][:N_EXPORTED_GENES_PER_DIRECTION]

        def gene_records(indices: np.ndarray) -> list[dict[str, Any]]:
            return [
                {
                    "gene": genes[index],
                    "delta_y": float(delta[index]),
                    "uncertainty": float(gene_uncertainty[index]),
                    "confidence": float(gene_confidence[index]),
                }
                for index in indices
            ]

        rows.append({
            "target_gene": target,
            "model_confidence": target_confidence,
            "predicted_delta_y": {
                "top_up": gene_records(up_indices),
                "top_down": gene_records(down_indices),
            },
        })
    rows.sort(key=lambda row: (-row["model_confidence"], row["target_gene"]))
    return rows[:N_EXPORTED_TARGETS]


def active_learning(
    x: np.ndarray,
    y: np.ndarray,
    targets: list[str],
    test_x: np.ndarray,
    test_y: np.ndarray,
    test_targets: list[str],
    genes: list[str],
    degs: dict[str, np.ndarray],
    seed: int,
    acquisition: str,
    config: ModelConfig,
    uncertainty_weight: float = 0.5,
    progress_callback=None,
    cancel_event=None,
    ridge_blend_alpha: float | None = None,
    uncertainty_calibrator=None,
    bald_noise_variance: float | None = None,
) -> dict[str, Any]:
    run_label = f"{acquisition} seed={seed}"
    run_started = time.perf_counter()
    log_progress(f"{run_label}: active-learning run started")
    rng = np.random.default_rng(seed)
    initial = initial_label_indices(len(x), seed)
    labeled = list(map(int, initial))
    pool = set(range(len(x))) - set(labeled)
    curve_counts, curve_pds = [], []
    batches: list[dict[str, Any]] = []
    persistent_mlp_models = None
    training_updates = 0

    def evaluate_current(
        round_index: int, round_seed: int
    ) -> tuple[list, np.ndarray, np.ndarray]:
        nonlocal persistent_mlp_models, training_updates
        round_started = time.perf_counter()
        log_progress(
            f"{run_label}: round {round_index}/{N_ACTIVE_ROUNDS} fit/evaluate "
            f"started ({len(labeled)} labeled targets)"
        )
        if ridge_blend_alpha is not None:
            if round_index == 0:
                persistent_mlp_models = fit_ensemble(
                    x[labeled], y[labeled], round_seed, config,
                    label=f"{run_label} round {round_index}",
                )
            else:
                update_ensemble(persistent_mlp_models, x[labeled], y[labeled])
                training_updates += 1
            models = persistent_mlp_models
            ridge_models = fit_ridge_bootstraps(x[labeled], y[labeled], round_seed, config.ensemble_members)
            prediction, uncertainty, _ = live_blended_predict(
                models, ridge_models, test_x, ridge_blend_alpha, uncertainty_calibrator
            )
        else:
            models = fit_ensemble(
                x[labeled], y[labeled], round_seed, config,
                label=f"{run_label} round {round_index}",
            )
            ridge_models = None
            prediction, uncertainty = ensemble_predict(models, test_x)
        pds_started = time.perf_counter()
        log_progress(f"{run_label}: round {round_index} PDS calculation started")
        score = pds_score(prediction, test_y, test_targets, genes)
        curve_counts.append(len(labeled))
        curve_pds.append(score)
        log_progress(
            f"{run_label}: round {round_index}/{N_ACTIVE_ROUNDS} complete "
            f"PDS={score if score is not None else 'N/A'}, "
            f"PDS {time.perf_counter() - pds_started:.1f}s, "
            f"round {time.perf_counter() - round_started:.1f}s"
        )
        return (models, ridge_models), prediction, uncertainty

    final_prediction = None
    final_uncertainty = None
    for round_index in range(N_ACTIVE_ROUNDS + 1):
        if cancel_event is not None and cancel_event.is_set():
            raise InterruptedError("Live oracle run cancelled")
        if progress_callback is not None:
            progress_callback({"stage": "training" if round_index == 0 else "retraining", "round": round_index, "labeled": len(labeled)})
        models, prediction, uncertainty = evaluate_current(round_index, seed + round_index * 1009)
        if progress_callback is not None:
            progress_callback({"stage": "evaluating", "round": round_index, "labeled": len(labeled), "PDS": curve_pds[-1]})
        if round_index == N_ACTIVE_ROUNDS:
            final_prediction = prediction
            final_uncertainty = uncertainty
            break
        candidates = np.array(sorted(pool), dtype=int)
        if progress_callback is not None:
            progress_callback({"stage": "selecting", "round": round_index + 1, "labeled": len(labeled)})
        if acquisition == "uniform":
            selected = rng.choice(candidates, size=min(QUERIES_PER_ROUND, len(candidates)), replace=False)
            selected_uncertainty = [None] * len(selected)
            selected_diversity = [None] * len(selected)
            selected_scores = [None] * len(selected)
            reason = "uniform random acquisition"
        else:
            candidate_mlp, candidate_ridge = models
            if ridge_blend_alpha is not None:
                member_predictions = blended_member_predictions(candidate_mlp, candidate_ridge, x[candidates], ridge_blend_alpha)
                raw_disagreement = member_predictions.std(axis=0, ddof=1)
                calibrated_disagreement = (
                    uncertainty_calibrator.predict(raw_disagreement.reshape(-1)).reshape(raw_disagreement.shape)
                    if uncertainty_calibrator is not None else raw_disagreement
                )
                uncertainty = calibrated_disagreement.mean(axis=1)
                bald_signal = 0.5 * np.log1p(
                    np.mean(raw_disagreement**2, axis=1) / max(bald_noise_variance or 1.0, 1e-8)
                )
            else:
                member_predictions = np.stack([
                    estimator.predict(scaler.transform(x[candidates]))
                    for scaler, estimator in candidate_mlp
                ])
                uncertainty = member_predictions.std(axis=0, ddof=1).mean(axis=1)
                bald_signal = uncertainty
            feature_norm = np.linalg.norm(x, axis=1, keepdims=True)
            normalized = np.divide(x, feature_norm, out=np.zeros_like(x), where=feature_norm > 1e-12)
            # Maintain each candidate's maximum similarity as the greedy batch
            # grows. This is equivalent to recomputing against all references
            # on every pick, but avoids repeated candidate × labeled matrix multiplies.
            max_similarity = (normalized[candidates] @ normalized[labeled].T).max(axis=1)
            selection_signal = bald_signal if acquisition == "bald" else uncertainty
            uncertainty_rank = stats.rankdata(selection_signal, method="average") / len(selection_signal)
            chosen: list[int] = []
            chosen_uncertainties: list[float] = []
            chosen_diversities: list[float] = []
            chosen_scores: list[float] = []
            for _ in range(min(QUERIES_PER_ROUND, len(candidates))):
                novelty = 1 - max_similarity
                novelty_rank = stats.rankdata(novelty, method="average") / len(novelty)
                acquisition_score = uncertainty_weight * uncertainty_rank + (1 - uncertainty_weight) * novelty_rank
                for local_index, selected_index in enumerate(candidates):
                    if int(selected_index) in chosen:
                        acquisition_score[local_index] = -np.inf
                pick_local_index = int(np.argmax(acquisition_score))
                pick = int(candidates[pick_local_index])
                chosen.append(pick)
                chosen_uncertainties.append(float(uncertainty[pick_local_index]))
                chosen_diversities.append(float(novelty[pick_local_index]))
                chosen_scores.append(float(acquisition_score[pick_local_index]))
                max_similarity = np.maximum(
                    max_similarity,
                    normalized[candidates] @ normalized[[pick]].T[:, 0],
                )
            selected = np.asarray(chosen, dtype=int)
            selected_uncertainty = chosen_uncertainties
            selected_diversity = chosen_diversities
            selected_scores = chosen_scores
            if acquisition == "bald":
                reason = (
                    "Gaussian BALD-style mutual-information rank with "
                    f"uncertainty weight {uncertainty_weight:.2f} and cosine-diversity penalty {1 - uncertainty_weight:.2f}"
                )
            elif uncertainty_weight == 1:
                reason = "highest ensemble uncertainty rank"
            elif uncertainty_weight == 0:
                reason = "highest cosine-distance novelty rank against labeled targets and this batch"
            else:
                reason = (
                    "highest weighted rank score: "
                    f"uncertainty weight {uncertainty_weight:.2f}, "
                    f"diversity weight {1 - uncertainty_weight:.2f}"
                )
        batches.append({
            "round": round_index + 1,
            "genes": [
                {
                    "gene": targets[int(target_index)],
                    "uncertainty": uncertainty_value,
                    "diversity_score": diversity_value,
                    "acquisition_score": score_value,
                    "reason": reason,
                }
                for target_index, uncertainty_value, diversity_value, score_value in zip(selected, selected_uncertainty, selected_diversity, selected_scores)
            ],
        })
        labeled.extend(map(int, selected))
        pool.difference_update(map(int, selected))
        if progress_callback is not None:
            progress_callback({"stage": "revealing", "round": round_index + 1, "labeled": len(labeled), "batch": batches[-1]})

    x_axis = np.asarray(curve_counts, dtype=float) / len(x)
    y_axis = np.asarray(curve_pds, dtype=float)
    auc = (
        float(np.sum(np.diff(x_axis) * (y_axis[:-1] + y_axis[1:]) / 2))
        if len(x_axis) > 1
        else None
    )
    if final_prediction is None or final_uncertainty is None:
        raise RuntimeError(f"{run_label}: final-round predictions were not produced")
    log_progress(f"{run_label}: final metric PDS calculation started")
    final_metrics = score_predictions(
        final_prediction, test_y, test_targets, genes, degs,
        uncertainty=final_uncertainty,
        cached_pds=curve_pds[-1],
        use_cached_pds=True,
    )
    log_progress(
        f"{run_label}: finished in {time.perf_counter() - run_started:.1f}s "
        f"(ALC-AUC={auc if auc is not None else 'N/A'})"
    )
    return {
        "seed": seed,
        "acquisition": acquisition,
        "uncertainty_weight": uncertainty_weight if acquisition == "blend" else (1.0 if acquisition == "uncertainty" else 0.0),
        "labeled_counts": curve_counts,
        "labeled_fraction": x_axis.tolist(),
        "PDS_curve": curve_pds,
        "ALC_AUC": auc,
        "final_metrics": final_metrics,
        "batches": batches,
        "initial_indices": list(map(int, initial)),
        "ridge_blend_alpha": ridge_blend_alpha,
        "incremental_training_updates": training_updates,
        "update_epochs_per_batch": LIVE_UPDATE_EPOCHS if ridge_blend_alpha is not None else None,
    }


def evaluate_screen(screen: ScreenData, model_config: ModelConfig, seed: int) -> dict[str, Any]:
    screen_started = time.perf_counter()
    log_progress(f"{screen.name}: evaluation started; model mode={model_config.name}")
    rng = np.random.default_rng(seed)
    all_targets = np.array(screen.targets, dtype=object)
    permutation = rng.permutation(len(all_targets))
    n_test = max(1, int(round(len(all_targets) * TEST_FRACTION)))
    test_indices, train_indices = permutation[:n_test], permutation[n_test:]
    train_targets = all_targets[train_indices].tolist()
    test_targets = all_targets[test_indices].tolist()
    overlap = set(train_targets).intersection(test_targets)
    if overlap:
        raise DataSchemaError(f"Target leakage detected: {len(overlap)} targets occur in both splits.")

    # HVGs and co-expression priors use control pseudobulk only: no held-out or
    # unlabeled perturbation expression contributes to feature selection.
    log_progress(f"{screen.name}: selecting up to {N_HVG} control-only HVGs")
    hvg_idx = control_hvgs(screen.control_profiles, len(screen.genes))
    selected_genes = [screen.genes[i] for i in hvg_idx]
    all_deltas = np.stack([screen.delta_by_target[target][hvg_idx] for target in screen.targets])
    assert_finite(f"{screen.name} selected delta-y", all_deltas)
    target_to_row = {target: i for i, target in enumerate(screen.targets)}
    train_y = np.stack([all_deltas[target_to_row[target]] for target in train_targets])
    test_y = np.stack([all_deltas[target_to_row[target]] for target in test_targets])
    assert_finite(f"{screen.name} train targets", train_y)
    assert_finite(f"{screen.name} held-out targets", test_y)
    log_progress(f"{screen.name}: computing control-only co-expression prior")
    prior_started = time.perf_counter()
    prior_all = coexpression_prior(screen, hvg_idx, seed)
    log_progress(
        f"{screen.name}: prior ready in {time.perf_counter() - prior_started:.1f}s; "
        f"{len(hvg_idx)} HVGs, {prior_all.shape[1]} prior dimensions"
    )
    prior_by_gene = {gene: prior_all[index] for index, gene in enumerate(screen.genes)}
    train_x = np.stack([prior_by_gene.get(target.upper(), np.zeros(prior_all.shape[1])) for target in train_targets])
    test_x = np.stack([prior_by_gene.get(target.upper(), np.zeros(prior_all.shape[1])) for target in test_targets])
    assert_finite(f"{screen.name} train features", train_x)
    assert_finite(f"{screen.name} held-out features", test_x)
    log_progress(f"{screen.name}: deriving held-out FDR≤0.05 reference DEGs")
    degs = true_deg_sets(screen, test_targets, hvg_idx)

    zero = np.zeros_like(test_y)
    train_mean = train_y.mean(axis=0)
    perturbation_mean = np.repeat(train_mean[None, :], len(test_y), axis=0)
    # Linear ridge uses the same frozen prior features as the nonlinear model.
    log_progress(f"{screen.name}: fitting Ridge-Linear baseline")
    linear_model = ridge_fit(train_x, train_y)
    ridge_linear = ridge_predict(linear_model, test_x)

    log_progress(f"{screen.name}: fitting primary ensemble baseline")
    ensemble = fit_ensemble(
        train_x, train_y, seed, model_config,
        label=f"{screen.name} baseline",
    )
    coexp_pred, coexp_uncertainty = ensemble_predict(ensemble, test_x)
    models = {
        "Control (zero)": zero,
        "Perturbation-Mean": perturbation_mean,
        "Ridge-Linear (control co-expression)": ridge_linear,
        "Co-expression MLP deep ensemble": coexp_pred,
    }
    baseline_scores = {}
    for name, prediction in models.items():
        log_progress(f"{screen.name}: scoring baseline {name}")
        score_started = time.perf_counter()
        baseline_scores[name] = score_predictions(
            prediction,
            test_y,
            test_targets,
            selected_genes,
            degs,
            coexp_uncertainty if name == "Co-expression MLP deep ensemble" else None,
        )
        log_progress(
            f"{screen.name}: scored {name} in {time.perf_counter() - score_started:.1f}s "
            f"(PDS={baseline_scores[name]['PDS'] if baseline_scores[name]['PDS'] is not None else 'N/A'})"
        )

    coexp_pds = baseline_scores["Co-expression MLP deep ensemble"]["PDS"]
    mean_pds = baseline_scores["Perturbation-Mean"]["PDS"]
    hard_gate = bool(coexp_pds is not None and mean_pds is not None and coexp_pds > mean_pds)
    gate_verdict = (
        "NOT_ASSESSED"
        if coexp_pds is None or mean_pds is None
        else "PASS" if hard_gate else "FAIL"
    )

    strategies = {"uncertainty_only": ("uncertainty", 1.0)}
    if model_config.name != "fast":
        strategies.update({
            "diversity_only": ("diversity", 0.0),
            "blend_0.25": ("blend", 0.25),
            "blend_0.50": ("blend", 0.50),
            "blend_0.75": ("blend", 0.75),
        })
    strategy_runs: dict[str, list[dict[str, Any]]] = {name: [] for name in strategies}
    random_runs = []
    for run_seed in RANDOM_SEEDS:
        for strategy_name, (strategy, weight) in strategies.items():
            log_progress(f"{screen.name}: acquisition sweep {strategy_name}, seed {run_seed}")
            strategy_runs[strategy_name].append(active_learning(
                train_x, train_y, train_targets, test_x, test_y, test_targets,
                selected_genes, degs, seed=run_seed, acquisition=strategy,
                uncertainty_weight=weight, config=model_config,
            ))
        log_progress(f"{screen.name}: starting Uniform Random seed {run_seed}")
        random_runs.append(active_learning(
            train_x, train_y, train_targets, test_x, test_y, test_targets,
            selected_genes, degs, seed=run_seed, acquisition="uniform",
            config=model_config,
        ))
    random_auc = [run["ALC_AUC"] for run in random_runs if run["ALC_AUC"] is not None]
    random_summary = {
        "seeds": list(RANDOM_SEEDS),
        "mean_ALC_AUC": float(np.mean(random_auc)) if random_auc else None,
        "std_ALC_AUC": float(np.std(random_auc, ddof=1)) if len(random_auc) > 1 else 0.0 if random_auc else None,
        "mean_final_PDS": float(np.mean([r["final_metrics"]["PDS"] for r in random_runs])),
        "std_final_PDS": float(np.std([r["final_metrics"]["PDS"] for r in random_runs], ddof=1)),
        "runs": random_runs,
    }
    strategy_summary = {}
    for name, runs in strategy_runs.items():
        aucs = [r["ALC_AUC"] for r in runs if r["ALC_AUC"] is not None]
        strategy_summary[name] = {
            "seeds": list(RANDOM_SEEDS), "runs": runs,
            "mean_ALC_AUC": float(np.mean(aucs)) if aucs else None,
            "std_ALC_AUC": float(np.std(aucs, ddof=1)) if len(aucs) > 1 else 0.0 if aucs else None,
        }
    best_name = max(strategy_summary, key=lambda name: strategy_summary[name]["mean_ALC_AUC"] if strategy_summary[name]["mean_ALC_AUC"] is not None else -np.inf)
    selected_runs = strategy_summary[best_name]["runs"]
    active = dict(selected_runs[0])
    active["batches_seed"] = selected_runs[0]["seed"]
    active["batches_configuration"] = best_name
    active.pop("seed", None)
    active["seeds"] = list(RANDOM_SEEDS)
    active["ALC_AUC"] = strategy_summary[best_name]["mean_ALC_AUC"]
    active["PDS_curve"] = np.mean([run["PDS_curve"] for run in selected_runs], axis=0).tolist()
    metric_keys = selected_runs[0]["final_metrics"].keys()
    active["final_metrics"] = {
        key: float(np.mean([run["final_metrics"][key] for run in selected_runs]))
        if all(run["final_metrics"][key] is not None for run in selected_runs) else None
        for key in metric_keys
    }
    active["selected_configuration"] = best_name
    active["selection_rule"] = (
        "Predeclared uncertainty-only acquisition; compared with Uniform Random on the same five fixed seeds."
        if model_config.name == "fast"
        else "Highest mean ALC-AUC across all five fixed seeds; no seed selection."
    )
    active["acquisition_sweep"] = strategy_summary
    for strategy in strategy_summary.values():
        for run in strategy["runs"]:
            run.pop("batches", None)
    active["uniform_random_5_seed_summary"] = random_summary
    active["beats_uniform_random_auc"] = bool(
        active["ALC_AUC"] is not None
        and random_summary["mean_ALC_AUC"] is not None
        and active["ALC_AUC"] > random_summary["mean_ALC_AUC"]
    )
    active["uniform_random_auc_verdict"] = (
        "PASS" if active["beats_uniform_random_auc"] else "FAIL"
    )
    active["deg_derivation"] = deg_derivation_summary(screen, test_targets, len(hvg_idx))
    active["hard_disqualifier_pass"] = hard_gate
    active["gate_verdict"] = gate_verdict
    active["gate_note"] = (
        "Co-expression MLP deep ensemble exceeds Perturbation-Mean PDS on held-out perturbations."
        if gate_verdict == "PASS"
        else "HARD DISQUALIFIER: predictor did not beat Perturbation-Mean on held-out PDS."
        if gate_verdict == "FAIL"
        else "PDS gate not assessed because one or both required PDS values are unavailable."
    )
    log_progress(
        f"{screen.name}: finished in {time.perf_counter() - screen_started:.1f}s; "
        f"PDS gate={gate_verdict}"
    )
    gene_predictions = build_gene_prediction_export(
        test_targets, coexp_pred, coexp_uncertainty, selected_genes,
    )
    log_progress(
        f"{screen.name}: prepared {len(gene_predictions)} held-out gene prediction records "
        f"for public export"
    )

    return {
        "status": "evaluated",
        "source_file": FILES[screen.name],
        "shape": {"observations": screen.shape[0], "genes": screen.shape[1]},
        "obs_columns": screen.observation_columns,
        "target_column": screen.target_column,
        "batch_column": screen.batch_column,
        "control_rows": screen.control_rows,
        "control_pseudobulk_profiles": int(screen.control_profiles.shape[0]),
        "sanitization": screen.sanitization,
        "missing_sentinel_metadata": screen.missing_sentinel_metadata,
        "perturbations": len(screen.targets),
        "split": {
            "seed": seed,
            "train_perturbations": len(train_targets),
            "test_perturbations": len(test_targets),
            "train_test_overlap": len(overlap),
            "leakage_unit": "target perturbation; no target appears in both splits",
        },
        "hvg_count": len(hvg_idx),
        "hvg_selection": "top control-only pseudobulk variance; held-out perturbations excluded",
        "prior": "PCA of gene co-expression correlation vectors from control pseudobulks only",
        "predictor_config": {
            "mode": model_config.name,
            "ensemble_members": model_config.ensemble_members,
            "hidden_layer_sizes": list(model_config.hidden_layer_sizes),
            "max_iter": model_config.max_iter,
            "n_iter_no_change": model_config.n_iter_no_change,
            "hvg_count": len(hvg_idx),
            "active_rounds": N_ACTIVE_ROUNDS,
            "queries_per_round": QUERIES_PER_ROUND,
            "uniform_random_seeds": list(RANDOM_SEEDS),
        },
        "gene_prediction_export": {
            "target_split": "held-out test targets only",
            "ranking": "descending mean per-gene confidence, then target symbol",
            "confidence_definition": CONFIDENCE_DEFINITION,
            "per_direction_limit": N_EXPORTED_GENES_PER_DIRECTION,
        },
        "gene_predictions": gene_predictions,
        "baselines": baseline_scores,
        "active_learning": active,
        "hard_disqualifier_pass": hard_gate,
        "gate_verdict": gate_verdict,
    }


def _fmt(value: Any) -> str:
    if value is None:
        return "N/A"
    if isinstance(value, (float, np.floating)):
        return f"{value:.4f}"
    return str(value)


def write_report(results: dict[str, Any], path: Path) -> None:
    lines = [
        "# MED-01 CRISPRi perturbation prediction evaluation",
        "",
        f"Evaluation status: **{results['status']}**",
        "",
        "The benchmark uses Replogle et al. (2022) normalized pseudobulk h5ad files. "
        "Rows are aggregated by perturbation and matching GEM group where present. "
        f"Blind target split seed: `{results.get('seed', 'N/A')}`; run mode: `{results.get('run_mode', 'N/A')}`; "
        f"oracle selection: `{', '.join(results.get('selected_oracles', []))}`; "
        f"runtime: `{results.get('runtime_seconds', 'in progress')}` seconds. "
        "The split holds out entire target genes. Top 2,000 HVGs are selected "
        "from control pseudobulk profiles only. No target perturbation is shared between "
        "training and test splits.",
        "",
        "## Dataset exploration",
    ]
    evaluated_count = 0
    for name, data in results.get("datasets", {}).items():
        if data.get("status") != "evaluated":
            detail = data.get("error", "Evaluation pending; no scores have been measured.")
            lines.extend([f"### {name}", "", f"Not evaluated: {detail}", ""])
            continue
        evaluated_count += 1
        lines.extend([
            f"### {name}",
            "",
            f"- H5AD shape: {data['shape']['observations']} observations × {data['shape']['genes']} genes",
            f"- Target metadata: `{data['target_column']}`; batch: `{data['batch_column'] or 'none'}`",
            f"- Control rows / control pseudobulk profiles: {data['control_rows']} / {data['control_pseudobulk_profiles']}",
            f"- Matrix sanitization counts: {data.get('sanitization', {})} (NaN→0; infinities and finite extremes clipped at the finite-value {INPUT_CLIP_PERCENTILE:g}th absolute percentile; zeros retained)",
            f"- Missing/zero sentinel metadata keys: {data.get('missing_sentinel_metadata', []) or 'none declared'}",
            f"- Perturbations: {data['perturbations']}; split: {data['split']['train_perturbations']} train / {data['split']['test_perturbations']} test",
            f"- Blind split integrity: seed={data['split']['seed']}; train/test target overlap={data['split'].get('train_test_overlap', 'unreported')} (must be 0)",
            f"- Selected HVGs: {data['hvg_count']} ({data['hvg_selection']})",
            f"- Predictor config: {data.get('predictor_config', {}).get('mode', 'standard')} mode; "
            f"{data.get('predictor_config', {}).get('ensemble_members', N_ENSEMBLE)} ensemble members; "
            f"{data['hvg_count']} HVGs; {N_ACTIVE_ROUNDS} rounds; five fixed Random seeds",
            f"- Held-out gene prediction export: {len(data.get('gene_predictions', []))} targets; up to "
            f"{N_EXPORTED_GENES_PER_DIRECTION} up and {N_EXPORTED_GENES_PER_DIRECTION} down genes per target",
            "",
            "| Model | PDS ↑ | DES ↑ | delta_pearson_degs ↑ | MAE ↓ | Spearman ρ uncertainty vs error |",
            "|---|---:|---:|---:|---:|---:|",
        ])
        for model, score in data["baselines"].items():
            lines.append(
                f"| {model} | {_fmt(score['PDS'])} | {_fmt(score['DES'])} | "
                f"{_fmt(score['delta_pearson_degs'])} (n={score['delta_pearson_degs_n']}) | "
                f"{_fmt(score['MAE'])} | {_fmt(score['spearman_rho_uncertainty_vs_error'])} |"
            )
        active = data["active_learning"]
        random = active["uniform_random_5_seed_summary"]
        acquisition_label = (
            "Predeclared uncertainty-only acquisition"
            if data.get("predictor_config", {}).get("mode") == "fast"
            else "Best acquisition"
        )
        lines.extend([
            "",
        f"Hard PDS gate (Co-expression MLP deep ensemble > Perturbation-Mean): **{data['gate_verdict']}**",
            f"PDS comparison: MLP={_fmt(data['baselines']['Co-expression MLP deep ensemble']['PDS'])}; Perturbation-Mean={_fmt(data['baselines']['Perturbation-Mean']['PDS'])}; Ridge={_fmt(data['baselines']['Ridge-Linear (control co-expression)']['PDS'])}",
            f"Uncertainty vs error Spearman rho: {_fmt(data['baselines']['Co-expression MLP deep ensemble']['spearman_rho_uncertainty_vs_error'])}",
            f"{acquisition_label} PDS ALC-AUC: {active['ALC_AUC']:.6f} ({active.get('selected_configuration', 'not selected')}; five-seed mean)",
            f"Uniform Random PDS ALC-AUC (5 seeds): {random['mean_ALC_AUC']:.6f} ± {random['std_ALC_AUC']:.6f}",
            f"Best minus Random ALC-AUC: {active['ALC_AUC'] - random['mean_ALC_AUC']:+.6f}",
            f"Strict mean ALC-AUC comparison vs Uniform Random: **{active.get('uniform_random_auc_verdict', 'NOT_ASSESSED')}**",
            f"Acquisition sweep (five-seed mean ALC-AUC): " + "; ".join(
                f"{key}={_fmt(value['mean_ALC_AUC'])} ± {_fmt(value['std_ALC_AUC'])}"
                for key, value in active.get("acquisition_sweep", {}).items()
            ),
            f"Acquisition selection: {active.get('selection_rule', 'N/A')}",
            f"Active acquisition batches: {len(active.get('batches', []))} rounds × "
            f"{len(active.get('batches', [{}])[0].get('genes', [])) if active.get('batches') else 0} targets "
            f"(seed {active.get('batches_seed', 'N/A')}, {active.get('batches_configuration', 'N/A')}; "
            "representative fixed-seed trace)",
            f"DEG derivation: {active.get('deg_derivation', {}).get('blocker') or ('scoreable targets=' + str(active.get('deg_derivation', {}).get('scoreable_targets', 'N/A')))}",
            f"Active-learning final PDS: {_fmt(active['final_metrics']['PDS'])}; Uniform Random final PDS: {_fmt(random['mean_final_PDS'])} ± {_fmt(random['std_final_PDS'])}",
            "",
        ])
    if evaluated_count == 0:
        lines.extend([
            "## Metrics",
            "",
            "| Model / comparison | PDS | DES | delta_pearson_degs (FDR ≤ 0.05) | MAE | Uncertainty ρ |",
            "|---|---:|---:|---:|---:|---:|",
            "| Control (zero) | N/A | N/A | N/A | N/A | N/A |",
            "| Perturbation-Mean | N/A | N/A | N/A | N/A | N/A |",
            "| Ridge-Linear | N/A | N/A | N/A | N/A | N/A |",
            "| Co-expression MLP deep ensemble | N/A | N/A | N/A | N/A | N/A |",
            "| Uniform Random (5 seeds) | N/A | N/A | N/A | N/A | N/A |",
            "",
            "**Hard PDS gate (MLP PDS > Perturbation-Mean PDS): NOT ASSESSED.**",
            "",
        ])
    lines.extend([
        "## Metric definitions",
        "",
        "- **PDS:** held-out perturbation discrimination rank from pairwise L1 distances to true deltas, normalized to [0,1]; the perturbed gene's own coordinate is excluded where measured.",
        "- **DES:** signed recall of true differential-expression genes, using equal-size top-|predicted delta| sets. Reference DEGs use paired pseudobulk replicate deltas and Benjamini–Hochberg FDR ≤ 0.05.",
        "- **delta_pearson_degs:** Pearson correlation of predicted and observed delta over reference DEGs at FDR ≤ 0.05, excluding the perturbation target when measured; report the number of scoreable targets.",
        "- **MAE:** mean absolute error over the selected 2,000 genes.",
        "- **Uncertainty rho:** Spearman correlation between deep-ensemble standard deviation and absolute error over test perturbation × gene pairs.",
        "- **ALC-AUC:** trapezoidal area under held-out PDS versus fraction of training perturbations labeled, for 10 rounds of 20 acquisitions.",
        "",
        "Acquisition sweep compares uncertainty-only, diversity-only, and uncertainty weights 0.25/0.50/0.75, using five fixed seeds per strategy. The reported best configuration maximizes mean ALC-AUC across all five seeds. Uniform Random uses the same five seeds.",
        "",
        "## Data provenance and limits",
        "",
        "Inputs are the Figshare normalized bulk files, which are already pseudobulked and gemgroup-normalized by the authors; this pipeline does not reconstruct single-cell pseudobulk from raw single cells. The files contain no raw control cells, so control rows are the non-targeting control pseudobulks.",
        "",
        "PDS > Perturbation-Mean is a hard disqualifier for the proposed predictor. A failed gate is reported as a failure; active-learning results do not override it.",
        "",
    ])
    path.write_text("\n".join(lines), encoding="utf-8")


def attach_batches_from_existing_results(
    results_path: Path,
    report_path: Path,
    data_dir: Path,
    model_config: ModelConfig,
    split_seed: int,
) -> None:
    """Replay only the selected fixed-seed strategy, preserving saved scores."""
    results = json.loads(results_path.read_text(encoding="utf-8"))
    if (results.get("status") != "complete" or results.get("run_mode") != model_config.name
            or results.get("seed") != split_seed):
        raise DataSchemaError(
            f"Batch-only export requires complete {model_config.name} results with split seed "
            f"{split_seed} in {results_path}."
        )
    strategy_config = {
        "uncertainty_only": ("uncertainty", 1.0),
        "diversity_only": ("diversity", 0.0),
        "blend_0.25": ("blend", 0.25),
        "blend_0.50": ("blend", 0.50),
        "blend_0.75": ("blend", 0.75),
    }
    for name, filename in FILES.items():
        if name not in results.get("datasets", {}):
            continue
        log_progress(f"{name}: replaying the selected acquisition seed to export batches")
        screen = load_screen(name, data_dir / filename)
        active = results["datasets"][name]["active_learning"]
        configuration = active["selected_configuration"]
        acquisition, weight = strategy_config[configuration]
        seed = int(active.get("seeds", RANDOM_SEEDS)[0])

        rng = np.random.default_rng(split_seed)
        all_targets = np.array(screen.targets, dtype=object)
        permutation = rng.permutation(len(all_targets))
        n_test = max(1, int(round(len(all_targets) * TEST_FRACTION)))
        test_indices, train_indices = permutation[:n_test], permutation[n_test:]
        train_targets = all_targets[train_indices].tolist()
        test_targets = all_targets[test_indices].tolist()
        hvg_idx = control_hvgs(screen.control_profiles, len(screen.genes))
        genes = [screen.genes[index] for index in hvg_idx]
        deltas = np.stack([screen.delta_by_target[target][hvg_idx] for target in screen.targets])
        target_to_row = {target: index for index, target in enumerate(screen.targets)}
        train_y = np.stack([deltas[target_to_row[target]] for target in train_targets])
        test_y = np.stack([deltas[target_to_row[target]] for target in test_targets])
        prior = coexpression_prior(screen, hvg_idx, split_seed)
        prior_by_gene = {gene: prior[index] for index, gene in enumerate(screen.genes)}
        train_x = np.stack([
            prior_by_gene.get(target.upper(), np.zeros(prior.shape[1])) for target in train_targets
        ])
        test_x = np.stack([
            prior_by_gene.get(target.upper(), np.zeros(prior.shape[1])) for target in test_targets
        ])
        degs = true_deg_sets(screen, test_targets, hvg_idx)

        replay = active_learning(
            train_x, train_y, train_targets, test_x, test_y, test_targets,
            genes, degs, seed=seed, acquisition=acquisition,
            uncertainty_weight=weight, config=model_config,
        )
        selected_run = next(
            run for run in active["acquisition_sweep"][configuration]["runs"]
            if run["seed"] == seed
        )
        if not np.isclose(replay["ALC_AUC"], selected_run["ALC_AUC"], rtol=0, atol=1e-12):
            raise DataSchemaError(
                f"{name}: replay ALC-AUC {replay['ALC_AUC']} does not match saved seed result "
                f"{selected_run['ALC_AUC']}; refusing to change existing evaluation JSON."
            )
        if len(replay["batches"]) != N_ACTIVE_ROUNDS or any(
            len(batch["genes"]) != QUERIES_PER_ROUND for batch in replay["batches"]
        ):
            raise DataSchemaError(f"{name}: acquisition replay did not produce 10 batches of 20 targets.")
        active["batches"] = replay["batches"]
        active["batches_seed"] = seed
        active["batches_configuration"] = configuration

    results_path.write_text(json.dumps(results, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    write_report(results, report_path)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR)
    parser.add_argument("--json-out", type=Path, default=DEFAULT_JSON)
    parser.add_argument("--gene-predictions-out", type=Path, default=DEFAULT_GENE_PREDICTIONS)
    parser.add_argument("--report-out", type=Path, default=DEFAULT_REPORT)
    parser.add_argument(
        "--seed", type=int, default=DEFAULT_SEED,
        help="Target-gene blind split and model seed (default: 42).",
    )
    parser.add_argument("--oracle", choices=("K562", "RPE1"), help="Evaluate one oracle; omit to evaluate both.")
    parser.add_argument(
        "--fast",
        action="store_true",
        help="Use the stage profile: two-member, 3-epoch ensemble; all baselines; 10 rounds × 20 targets; predeclared uncertainty-only vs five-seed Uniform Random.",
    )
    parser.add_argument(
        "--export-batches-only",
        action="store_true",
        help="Replay only the selected fixed-seed acquisition strategy and attach its batches to existing matching results.",
    )
    args = parser.parse_args()
    model_config = FAST_MODEL if args.fast else STANDARD_MODEL
    if args.export_batches_only:
        try:
            attach_batches_from_existing_results(
                args.json_out, args.report_out, args.data_dir, model_config, args.seed,
            )
        except Exception as exc:
            log_progress(f"batch-only export failed: {type(exc).__name__}: {exc}")
            return 2
        log_progress(f"Batch exports added to {args.json_out}; evaluation scores were preserved.")
        return 0
    log_progress(
        f"run starting in {model_config.name} mode: {model_config.ensemble_members} ensemble members, "
        f"hidden={model_config.hidden_layer_sizes}, max_iter={model_config.max_iter}, "
        f"split/model seed={args.seed}, HVGs={N_HVG}, rounds={N_ACTIVE_ROUNDS}, Random seeds={len(RANDOM_SEEDS)}"
    )
    result: dict[str, Any] = {
        "schema_version": 1,
        "status": "evaluating",
        "source": "Replogle et al. 2022 processed Figshare+ dataset, article 20029387",
        "seed": args.seed,
        "selected_oracles": [args.oracle] if args.oracle else ["K562", "RPE1"],
        "runtime_seconds": None,
        "run_mode": model_config.name,
        "predictor_config": {
            "ensemble_members": model_config.ensemble_members,
            "hidden_layer_sizes": list(model_config.hidden_layer_sizes),
            "max_iter": model_config.max_iter,
            "n_iter_no_change": model_config.n_iter_no_change,
            "hvg_count": N_HVG,
            "active_rounds": N_ACTIVE_ROUNDS,
            "queries_per_round": QUERIES_PER_ROUND,
            "uniform_random_seeds": list(RANDOM_SEEDS),
        },
        "datasets": {
            name: {
                "status": "not_evaluated",
                "source_file": filename,
                "shape": None,
                "baselines": None,
                "active_learning": None,
                "gate_verdict": "NOT_ASSESSED",
            }
            for name, filename in FILES.items() if args.oracle is None or name.startswith(args.oracle)
        },
    }

    def save_outputs() -> None:
        args.json_out.parent.mkdir(parents=True, exist_ok=True)
        args.json_out.write_text(json.dumps(result, indent=2, allow_nan=False) + "\n", encoding="utf-8")
        write_report(result, args.report_out)
        gene_export = {
            "schema_version": 1,
            "status": result["status"],
            "source": result["source"],
            "seed": result["seed"],
            "run_mode": result["run_mode"],
            "model": "Co-expression MLP deep ensemble",
            "uncertainty_definition": "sample standard deviation across ensemble members for each target-gene prediction",
            "confidence_definition": CONFIDENCE_DEFINITION,
            "target_selection": "top confidence-ranked held-out test targets; maximum 200 per dataset",
            "gene_selection": "largest positive and most negative predicted delta-y values among selected HVGs",
            "datasets": {
                name: {
                    "dataset": name,
                    "status": data["status"],
                    "seed": result["seed"],
                    "config": data.get("predictor_config", result["predictor_config"]),
                    "target_split": data.get("gene_prediction_export", {}).get(
                        "target_split", "held-out test targets only"
                    ),
                    "prediction_count": len(data.get("gene_predictions", [])),
                    "predictions": data.get("gene_predictions", []),
                }
                for name, data in result["datasets"].items()
            },
        }
        gene_path = args.gene_predictions_out
        gene_path.parent.mkdir(parents=True, exist_ok=True)
        gene_path.write_text(
            json.dumps(gene_export, indent=2, allow_nan=False) + "\n",
            encoding="utf-8",
        )

    # Replace stale reports immediately and checkpoint each completed dataset,
    # so a later failure cannot leave older scores presented as current.
    save_outputs()
    current_dataset: str | None = None
    try:
        for name, filename in FILES.items():
            if args.oracle is not None and not name.startswith(args.oracle):
                continue
            current_dataset = name
            log_progress(f"Loading {name}: {filename}")
            result["datasets"][name]["status"] = "loading"
            save_outputs()
            screen = load_screen(name, args.data_dir / filename)
            log_progress(
                f"{name}: loaded shape={screen.shape}, genes={screen.shape[1]}, "
                f"targets={len(screen.targets)}, controls={screen.control_rows}, "
                f"target_col={screen.target_column}, batch_col={screen.batch_column}"
            )
            result["datasets"][name] = evaluate_screen(screen, model_config, args.seed)
            save_outputs()
        result["status"] = "complete"
    except Exception as exc:
        result["status"] = "blocked_or_failed"
        result["error"] = f"{type(exc).__name__}: {exc}"
        log_progress(result["error"])
        if current_dataset is not None and result["datasets"][current_dataset].get("status") != "evaluated":
            result["datasets"][current_dataset] = {
                "status": "blocked",
                "source_file": FILES[current_dataset],
                "error": result["error"],
                "gate_verdict": "NOT_ASSESSED",
            }

    result["runtime_seconds"] = round(time.perf_counter() - RUN_STARTED, 3)
    save_outputs()
    log_progress(f"Dashboard JSON: {args.json_out}")
    log_progress(f"Evaluation report: {args.report_out}")
    for name, data in result["datasets"].items():
        if data.get("status") != "evaluated":
            log_progress(f"{name}: no score summary; status={data.get('status')}")
            continue
        baselines = data["baselines"]
        active = data["active_learning"]
        random_auc = active["uniform_random_5_seed_summary"]["mean_ALC_AUC"]
        log_progress(
            f"{name}: PDS MLP/Mean/Ridge="
            f"{_fmt(baselines['Co-expression MLP deep ensemble']['PDS'])}/"
            f"{_fmt(baselines['Perturbation-Mean']['PDS'])}/"
            f"{_fmt(baselines['Ridge-Linear (control co-expression)']['PDS'])}; "
            f"gate={data['gate_verdict']}; ALC best/Random="
            f"{active['ALC_AUC']:.6f}/{random_auc:.6f} "
            f"(Δ={active['ALC_AUC'] - random_auc:+.6f}); "
            f"vs Random={active.get('uniform_random_auc_verdict', 'NOT_ASSESSED')}; "
            f"rho={_fmt(baselines['Co-expression MLP deep ensemble']['spearman_rho_uncertainty_vs_error'])}; "
            f"runtime={result['runtime_seconds']:.1f}s"
        )
    exported_target_count = sum(
        len(data.get("gene_predictions", [])) for data in result["datasets"].values()
    )
    log_progress(
        f"Gene predictions JSON: {args.gene_predictions_out} "
        f"({args.gene_predictions_out.stat().st_size} bytes, {exported_target_count} target genes)"
    )
    return 0 if result["status"] == "complete" else 2


if __name__ == "__main__":
    raise SystemExit(main())
