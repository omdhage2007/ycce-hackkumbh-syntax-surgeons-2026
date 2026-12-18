"""Read-only FastAPI access to the evaluated CellScope JSON exports."""

from __future__ import annotations

import json
import os
from pathlib import Path
from threading import Lock
from typing import Any

from fastapi import FastAPI, HTTPException, Query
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
