"""Read-only FastAPI access to the evaluated CellScope JSON exports."""

from __future__ import annotations

import json
import os
import threading
import time
import uuid
from pathlib import Path
from threading import Lock
from typing import Any

import numpy as np

from fastapi import BackgroundTasks, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


ROOT = Path(__file__).resolve().parents[1]
GENE_PREDICTIONS_PATH = Path(
    os.getenv("GENE_PREDICTIONS_PATH", ROOT / "public" / "gene_predictions.json")
)
ML_RESULTS_PATH = Path(
    os.getenv("ML_RESULTS_PATH", ROOT / "public" / "ml_core_results.json")
)

ORACLES = {"K562": "K562_essential", "RPE1": "RPE1_essential"}
_CACHE: dict[Path, tuple[int, int, Any]] = {}
_CACHE_LOCK = Lock()
LIVE_RUNS: dict[str, dict[str, Any]] = {}
LIVE_LOCK = Lock()
LIVE_PREPARED: dict[str, Any] = {}
LIVE_POLICY_VALIDATION_PATH = ROOT / "public" / "ml_core_policy_validation.json"


class LiveRunRequest(BaseModel):
    oracle: str = Field(pattern="^(K562|RPE1)$")
    seed: int = Field(ge=0, le=4294967295)


def split_target_indices(target_count: int, seed: int, fraction: float = 0.2) -> tuple[np.ndarray, np.ndarray]:
    """Return train-pool and blind-test indices from one deterministic permutation."""
    permutation = np.random.default_rng(seed).permutation(target_count)
    test_count = max(1, int(round(target_count * fraction)))
    test_indices, train_indices = permutation[:test_count], permutation[test_count:]
    if len(set(map(int, train_indices)) & set(map(int, test_indices))):
        raise RuntimeError("train and blind-test target partitions overlap")
    return train_indices, test_indices


def live_policy_for_oracle(oracle: str) -> tuple[str, float, str]:
    """Use a completed, separate validation sweep when present; otherwise use provisional BALD blend."""
    try:
        validation = json.loads(LIVE_POLICY_VALIDATION_PATH.read_text(encoding="utf-8"))
        selected = validation.get("datasets", {}).get(oracle, {}).get("selected_policy")
        if validation.get("status") == "complete" and selected in {
            "uncertainty_only", "diversity_only", "bald_plus_diversity"
        }:
            choices = {
                "uncertainty_only": ("uncertainty", 1.0),
                "diversity_only": ("diversity", 0.0),
                "bald_plus_diversity": ("bald", 0.7),
            }
            acquisition, weight = choices[selected]
            return acquisition, weight, selected
    except (OSError, json.JSONDecodeError):
        pass
    return "bald", 0.7, "bald_plus_diversity (provisional; 20-seed sweep pending)"


def _live_update(run_id: str, update: dict[str, Any]) -> None:
    with LIVE_LOCK:
        state = LIVE_RUNS.get(run_id)
        if state is None or state["cancel"].is_set():
            return
        state["progress"] = {key: value for key, value in update.items() if key != "batch"}
        if update.get("batch"):
            state["batches"].append(update["batch"])
        if update.get("PDS") is not None:
            state["curve"].append({"round": update["round"], "PDS": update["PDS"]})


def _execute_live_run(run_id: str, oracle: str, seed: int) -> None:
    started = time.perf_counter()
    try:
        import sys
        sys.path.insert(0, str(ROOT))
        from scripts import run_ml_core as ml

        with LIVE_LOCK:
            state = LIVE_RUNS[run_id]
        state["progress"] = {"stage": "loading", "round": 0}
        data_dir = Path(os.getenv("CELL_DATA_DIR", ROOT / "data" / "replogle_2022"))
        dataset = "K562_essential" if oracle == "K562" else "RPE1_essential"
        with LIVE_LOCK:
            prepared = LIVE_PREPARED.get(dataset)
        if prepared is None:
            screen = ml.load_screen(dataset, data_dir / ml.FILES[dataset])
            hvg_idx = ml.control_hvgs(screen.control_profiles, len(screen.genes))
            # Match the historical seed-42 co-expression prior used for the strongest reference run.
            prior = ml.coexpression_prior(screen, hvg_idx, seed=42)
            targets = list(screen.targets)
            all_y = np.stack([screen.delta_by_target[target][hvg_idx] for target in targets])
            by_gene = {gene: prior[index] for index, gene in enumerate(screen.genes)}
            all_x = np.stack([by_gene.get(target.upper(), np.zeros(prior.shape[1])) for target in targets])
            prepared = (screen, hvg_idx, targets, all_x, all_y)
            with LIVE_LOCK:
                LIVE_PREPARED[dataset] = prepared
        screen, hvg_idx, targets, all_x, all_y = prepared
        selected_genes = [screen.genes[index] for index in hvg_idx]
        # First deterministic partition reserves a blind test set. The acquisition split
        # and initial set are formed only from the remaining targets by active_learning.
        train_idx, test_idx = split_target_indices(len(targets), seed, ml.TEST_FRACTION)
        train_set = set(map(int, train_idx)); test_set = set(map(int, test_idx))
        assert not (train_set & test_set)
        train_targets = [targets[index] for index in train_idx]
        test_targets = [targets[index] for index in test_idx]
        assert not (set(train_targets) & set(test_targets))
        x, y = all_x[train_idx], all_y[train_idx]
        test_x, test_y = all_x[test_idx], all_y[test_idx]
        degs = ml.true_deg_sets(screen, test_targets, hvg_idx)
        alpha_tuning_indices = ml.initial_label_indices(len(x), seed)
        blend_tuning = ml.tune_live_blend(
            x[alpha_tuning_indices], y[alpha_tuning_indices],
            [train_targets[index] for index in alpha_tuning_indices], selected_genes,
            seed, ml.LIVE_MODEL,
        )
        acquisition_policy, acquisition_weight, acquisition_policy_name = live_policy_for_oracle(oracle)
        cancelled = state["cancel"]
        state["progress"] = {"stage": "training", "round": 0, "split": {"initial_pool": len(train_idx), "blind_test": len(test_idx)}}
        active = ml.active_learning(x, y, train_targets, test_x, test_y, test_targets, selected_genes,
                                    degs, seed, acquisition_policy, ml.LIVE_MODEL, acquisition_weight,
                                    progress_callback=lambda update: _live_update(run_id, update), cancel_event=cancelled,
                                    ridge_blend_alpha=blend_tuning["alpha"],
                                    uncertainty_calibrator=blend_tuning["calibrator"],
                                    bald_noise_variance=blend_tuning["bald_noise_variance"])
        initial_count = len(active["initial_indices"])
        initial_idx = np.asarray(active["initial_indices"], dtype=int)
        initial_x, initial_y = x[initial_idx], y[initial_idx]
        mean_prediction = np.repeat(initial_y.mean(axis=0)[None, :], len(test_y), axis=0)
        control_prediction = np.zeros_like(test_y)
        ridge_model = ml.ridge_fit(initial_x, initial_y)
        ridge_prediction = ml.ridge_predict(ridge_model, test_x)
        control_pds = ml.pds_score(control_prediction, test_y, test_targets, selected_genes)
        mean_pds = ml.pds_score(mean_prediction, test_y, test_targets, selected_genes)
        ridge_pds = ml.pds_score(ridge_prediction, test_y, test_targets, selected_genes)
        random_seed = int(seed)
        with LIVE_LOCK:
            state["progress"] = {"stage": "evaluating random baseline", "round": 10}
        random = ml.active_learning(x, y, train_targets, test_x, test_y, test_targets, selected_genes,
                                    degs, random_seed, "uniform", ml.LIVE_MODEL,
                                    progress_callback=lambda update: None, cancel_event=cancelled,
                                    ridge_blend_alpha=blend_tuning["alpha"],
                                    uncertainty_calibrator=blend_tuning["calibrator"],
                                    bald_noise_variance=blend_tuning["bald_noise_variance"])
        if active["initial_indices"] != random["initial_indices"]:
            raise RuntimeError("Active and Uniform Random did not share their initial labeled set")
        if len(active["batches"]) != 10 or any(len(batch["genes"]) != 20 for batch in active["batches"]):
            raise RuntimeError("Live run did not produce exactly 10 batches of 20 genes")
        selected = [item["gene"] for batch in active["batches"] for item in batch["genes"]]
        if len(selected) != 200 or len(set(selected)) != 200:
            raise RuntimeError("Live active loop contains duplicate or missing selections")
        initial_targets = {train_targets[index] for index in active["initial_indices"]}
        acquisition_targets = set(selected)
        blind_targets = set(test_targets)
        if initial_targets & acquisition_targets or initial_targets & blind_targets or acquisition_targets & blind_targets:
            raise RuntimeError("Initial, acquisition and blind-test gene sets are not disjoint")
        active["batches"] = active["batches"]
        active_curve = [{"round": index, "PDS": value} for index, value in enumerate(active["PDS_curve"])]
        random_curve = [{"round": index, "PDS": value} for index, value in enumerate(random["PDS_curve"])]
        result = {
            "oracle": oracle, "seed": seed, "runtime_seconds": time.perf_counter() - started,
            "split": {"train_pool": len(train_idx), "blind_test": len(test_idx), "overlap": 0},
            "initial_labelled": initial_count,
            "incremental_training_updates": active["incremental_training_updates"],
            "update_epochs_per_batch": active["update_epochs_per_batch"],
            "stage1_PDS": active["PDS_curve"][0], "control_PDS": control_pds, "perturbation_mean_PDS": mean_pds,
            "ridge_PDS": ridge_pds, "active_ALC_AUC": active["ALC_AUC"],
            "random_ALC_AUC": random["ALC_AUC"],
            "ALC_margin": active["ALC_AUC"] - random["ALC_AUC"],
            "round10_PDS": active["PDS_curve"][-1],
            "spearman_rho": active["final_metrics"].get("spearman_rho_uncertainty_vs_error"),
            "MAE": active["final_metrics"]["MAE"], "DES": None,
            "delta_pearson_degs": None, "deg_blocker": ml.deg_derivation_summary(screen, test_targets, len(hvg_idx))["blocker"],
            "active_curve": active_curve, "random_curve": random_curve,
            "batches": active["batches"], "calibration_bins": active["final_metrics"].get("calibration_bins", []),
            "ridge_blend_alpha": blend_tuning["alpha"],
            "acquisition_policy": acquisition_policy_name,
            "alpha_validation": {key: value for key, value in blend_tuning.items() if key != "calibrator"},
            "model_config": {"ensemble_members": ml.LIVE_MODEL.ensemble_members, "hidden_layer_sizes": list(ml.LIVE_MODEL.hidden_layer_sizes), "max_iter": ml.LIVE_MODEL.max_iter},
            "method": f"{ml.LIVE_MODEL.ensemble_members}-member, {ml.LIVE_MODEL.max_iter}-epoch initial MLP and bootstrap Ridge ensemble; MLPs warm-update for {ml.LIVE_UPDATE_EPOCHS} passes after each revealed batch using the original training-fitted scaler. Validation-selected alpha={blend_tuning['alpha']:.2f}. Alpha and isotonic uncertainty calibration are fit on a held-out subset of the initial labelled targets only. Policy={acquisition_policy_name} (uncertainty and cosine novelty ranks weighted {acquisition_weight:.2f}/{1-acquisition_weight:.2f}; BALD-style scores use ensemble variance / validation residual variance). Uniform Random has the same selected blend, calibrated uncertainty, seed, split, model and budget.",
            "status": "complete",
        }
        with LIVE_LOCK:
            state.update(status="complete", result=result, progress={"stage": "complete", "round": 10}, runtime_seconds=result["runtime_seconds"])
    except InterruptedError:
        with LIVE_LOCK:
            if run_id in LIVE_RUNS:
                LIVE_RUNS[run_id].update(status="cancelled", progress={"stage": "cancelled"})
    except Exception as exc:
        with LIVE_LOCK:
            if run_id in LIVE_RUNS:
                LIVE_RUNS[run_id].update(status="failed", error=str(exc), progress={"stage": "failed"})


def read_export(path: Path) -> Any:
    """Read an export and refresh the in-process cache when the file changes."""
    try:
        stat = path.stat()
    except OSError as exc:
        raise HTTPException(status_code=503, detail=f"Data export unavailable: {path.name}") from exc

    signature = (stat.st_mtime_ns, stat.st_size)
    with _CACHE_LOCK:
        cached = _CACHE.get(path)
        if cached and cached[:2] == signature:
            return cached[2]
        try:
            value = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise HTTPException(
                status_code=503, detail=f"Data export cannot be read: {path.name}"
            ) from exc
        _CACHE[path] = (*signature, value)
        return value


def normalize_oracle(value: str) -> tuple[str, str]:
    normalized = value.strip().upper()
    aliases = {
        "K562": "K562_essential",
        "K562_ESSENTIAL": "K562_essential",
        "RPE1": "RPE1_essential",
        "RPE1_ESSENTIAL": "RPE1_essential",
    }
    dataset = aliases.get(normalized)
    if dataset is None:
        raise HTTPException(status_code=422, detail="oracle must be K562 or RPE1")
    return dataset.removesuffix("_essential"), dataset


def dataset_predictions(oracle: str) -> tuple[str, dict[str, Any], dict[str, Any]]:
    public_oracle, dataset = normalize_oracle(oracle)
    export = read_export(GENE_PREDICTIONS_PATH)
    block = export.get("datasets", {}).get(dataset)
    if not isinstance(block, dict) or block.get("status") != "evaluated":
        raise HTTPException(
            status_code=503,
            detail=f"Predictions for {public_oracle} are not evaluated yet",
        )
    return public_oracle, block, export


class PredictionRequest(BaseModel):
    oracle: str = Field(min_length=1)
    target_gene: str = Field(min_length=1)


app = FastAPI(
    title="CellScope Oracle API",
    description="Read-only API for measured CellScope gene predictions and evaluation results.",
    version="1.0.0",
)

configured_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", *configured_origins],
    # Includes Vercel production, preview, and deployment hostnames.
    allow_origin_regex=r"https://[a-zA-Z0-9-]+\.vercel\.app",
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.post("/live-runs", status_code=202)
def start_live_run(request: LiveRunRequest, background_tasks: BackgroundTasks) -> dict[str, Any]:
    with LIVE_LOCK:
        if any(state["status"] == "running" for state in LIVE_RUNS.values()):
            raise HTTPException(status_code=409, detail="A live run is already in progress")
        run_id = str(uuid.uuid4())
        LIVE_RUNS[run_id] = {
            "status": "running", "oracle": request.oracle, "seed": request.seed,
            "progress": {"stage": "queued", "round": 0}, "batches": [], "curve": [],
            "result": None, "error": None, "cancel": threading.Event(),
        }
    background_tasks.add_task(_execute_live_run, run_id, request.oracle, request.seed)
    return {"run_id": run_id, "status": "running"}


@app.get("/live-runs/{run_id}")
def live_run_status(run_id: str) -> dict[str, Any]:
    with LIVE_LOCK:
        state = LIVE_RUNS.get(run_id)
        if state is None:
            raise HTTPException(status_code=404, detail="Live run not found")
        return {key: value for key, value in state.items() if key != "cancel"}


@app.post("/live-runs/{run_id}/cancel")
def cancel_live_run(run_id: str) -> dict[str, str]:
    with LIVE_LOCK:
        state = LIVE_RUNS.get(run_id)
        if state is None:
            raise HTTPException(status_code=404, detail="Live run not found")
        state["cancel"].set()
    return {"status": "cancellation requested"}


@app.delete("/live-runs/{run_id}")
def reset_live_run(run_id: str) -> dict[str, str]:
    with LIVE_LOCK:
        state = LIVE_RUNS.get(run_id)
        if state is None:
            return {"status": "reset"}
        if state["status"] == "running":
            state["cancel"].set()
            state["status"] = "cancelled"
        LIVE_RUNS.pop(run_id, None)
    return {"status": "reset"}


@app.get("/health")
def health() -> dict[str, Any]:
    """Report API liveness and the statuses recorded in both exports."""
    statuses: dict[str, Any] = {"api": "ok"}
    for name, path in (
        ("gene_predictions", GENE_PREDICTIONS_PATH),
        ("evaluation", ML_RESULTS_PATH),
    ):
        try:
            statuses[name] = read_export(path).get("status", "unknown")
        except HTTPException:
            statuses[name] = "unavailable"
    return statuses


@app.get("/genes")
def genes(oracle: str = Query(..., description="K562 or RPE1")) -> dict[str, Any]:
    """List target genes with evaluated exported predictions for an oracle."""
    public_oracle, block, _ = dataset_predictions(oracle)
    predictions = block.get("predictions", [])
    return {
        "oracle": public_oracle,
        "status": block["status"],
        "count": len(predictions),
        "genes": [item["target_gene"] for item in predictions if item.get("target_gene")],
    }


@app.post("/predict")
def predict(request: PredictionRequest) -> dict[str, Any]:
    """Return the exported top shifts and per-gene ensemble uncertainty."""
    public_oracle, block, export = dataset_predictions(request.oracle)
    target = request.target_gene.strip().upper()
    prediction = next(
        (
            item
            for item in block.get("predictions", [])
            if str(item.get("target_gene", "")).upper() == target
        ),
        None,
    )
    if prediction is None:
        raise HTTPException(
            status_code=404,
            detail=f"No exported prediction for target_gene {target} in {public_oracle}",
        )
    shifts = prediction["predicted_delta_y"]
    return {
        "oracle": public_oracle,
        "target_gene": prediction["target_gene"],
        "model_confidence": prediction.get("model_confidence"),
        "uncertainty_definition": export.get("uncertainty_definition"),
        "top_up": shifts.get("top_up", []),
        "top_down": shifts.get("top_down", []),
    }


@app.get("/eval")
def evaluation() -> dict[str, Any]:
    """Return the measured baseline and active-learning summary by dataset."""
    results = read_export(ML_RESULTS_PATH)
    summary: dict[str, Any] = {
        "status": results.get("status"),
        "run_mode": results.get("run_mode"),
        "source": results.get("source"),
        "seed": results.get("seed"),
        "datasets": {},
    }
    for oracle, dataset in ORACLES.items():
        data = results.get("datasets", {}).get(dataset, {})
        active = data.get("active_learning") or {}
        summary["datasets"][oracle] = {
            "status": data.get("status"),
            "gate_verdict": data.get("gate_verdict"),
            "baselines": data.get("baselines"),
            "active_learning": {
                "selected_configuration": active.get("selected_configuration"),
                "selection_rule": active.get("selection_rule"),
                "ALC_AUC": active.get("ALC_AUC"),
                "uniform_random_5_seed_summary": _random_summary(active),
                "acquisition_sweep": _sweep_summary(active),
                "final_metrics": active.get("final_metrics"),
                "deg_derivation": active.get("deg_derivation"),
            },
        }
    return summary


def _random_summary(active: dict[str, Any]) -> dict[str, Any] | None:
    value = active.get("uniform_random_5_seed_summary")
    if not isinstance(value, dict):
        return None
    return {
        key: value.get(key)
        for key in ("seeds", "mean_ALC_AUC", "std_ALC_AUC", "mean_final_PDS", "std_final_PDS")
    }


def _sweep_summary(active: dict[str, Any]) -> dict[str, Any]:
    sweep = active.get("acquisition_sweep", {})
    return {
        name: {
            "seeds": result.get("seeds"),
            "mean_ALC_AUC": result.get("mean_ALC_AUC"),
            "std_ALC_AUC": result.get("std_ALC_AUC"),
        }
        for name, result in sweep.items()
    }
