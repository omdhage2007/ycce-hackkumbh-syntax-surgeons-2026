#!/usr/bin/env python3
"""Run the fixed five-seed live verification set through the FastAPI runner."""
import contextlib
import io
import json
import threading
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.main import LIVE_RUNS, _execute_live_run


rows = []
for oracle in ("K562", "RPE1"):
    for seed in (1, 7, 42, 123, 999):
        run_id = f"validation-{oracle}-{seed}"
        LIVE_RUNS[run_id] = {
            "status": "running", "cancel": threading.Event(), "progress": {},
            "batches": [], "curve": [],
        }
        with contextlib.redirect_stdout(io.StringIO()):
            _execute_live_run(run_id, oracle, seed)
        state = LIVE_RUNS[run_id]
        if state["status"] != "complete":
            raise RuntimeError(f"{run_id} failed: {state.get('error')}")
        result = state["result"]
        rows.append({
            key: result[key] for key in (
                "oracle", "seed", "runtime_seconds", "split", "initial_labelled", "incremental_training_updates",
                "update_epochs_per_batch", "model_config", "ridge_blend_alpha", "acquisition_policy",
                "stage1_PDS", "control_PDS",
                "perturbation_mean_PDS", "ridge_PDS", "active_ALC_AUC", "random_ALC_AUC",
                "ALC_margin", "round10_PDS", "spearman_rho", "MAE", "DES",
                "delta_pearson_degs", "deg_blocker", "calibration_bins",
            )
        })
        print(json.dumps(rows[-1], separators=(",", ":")), flush=True)

Path("/tmp/cellscope_live_results.json").write_text(json.dumps(rows, indent=2) + "\n")
