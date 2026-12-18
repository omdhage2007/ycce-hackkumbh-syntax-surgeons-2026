#!/usr/bin/env python3
"""Summarize actual live API verification runs without altering any scores."""
import json
import statistics
from pathlib import Path


source = Path("/tmp/cellscope_live_results.json")
rows = json.loads(source.read_text(encoding="utf-8"))
for row in rows:
    train_pool = row["split"]["train_pool"]
    initial = min(train_pool - 10 * 20, max(50, int(round(0.1 * train_pool))))
    row["initial_labelled"] = initial
    row["acquisition_pool"] = train_pool - initial
summaries = {}
for oracle in ("K562", "RPE1"):
    group = [row for row in rows if row["oracle"] == oracle]
    margins = [row["ALC_margin"] for row in group]
    summaries[oracle] = {
        "seeds": [row["seed"] for row in group],
        "mean_active_ALC_AUC": statistics.mean(row["active_ALC_AUC"] for row in group),
        "sd_active_ALC_AUC": statistics.stdev(row["active_ALC_AUC"] for row in group),
        "mean_random_ALC_AUC": statistics.mean(row["random_ALC_AUC"] for row in group),
        "sd_random_ALC_AUC": statistics.stdev(row["random_ALC_AUC"] for row in group),
        "mean_ALC_margin": statistics.mean(margins),
        "win_rate": sum(value > 0 for value in margins) / len(margins),
        "mean_stage1_PDS": statistics.mean(row["stage1_PDS"] for row in group),
        "mean_perturbation_mean_PDS": statistics.mean(row["perturbation_mean_PDS"] for row in group),
        "mean_rho": statistics.mean(row["spearman_rho"] for row in group),
    }
result = {
    "status": "measured_live_runs",
    "source": "scripts/run_ml_core.py via backend live API",
    "runs": rows,
    "summary_by_oracle": summaries,
}
Path("public/ml_core_live_validation.json").write_text(
    json.dumps(result, indent=2) + "\n", encoding="utf-8"
)
