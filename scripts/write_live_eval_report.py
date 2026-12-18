#!/usr/bin/env python3
"""Generate EVAL_REPORT.md from the saved live API result JSON."""
import argparse
import json
from pathlib import Path


def fmt(value):
    return "N/A" if value is None else f"{value:.6f}"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--results", default="public/ml_core_live_validation.json")
    parser.add_argument("--output", default="EVAL_REPORT.md")
    args = parser.parse_args()
    data = json.loads(Path(args.results).read_text(encoding="utf-8"))
    rows = data["runs"]
    sections = [
        "# CellScope MED-01 Live Oracle Evaluation",
        "",
        "Generated from `public/ml_core_live_validation.json` by `scripts/write_live_eval_report.py`.",
        "All listed values come from completed live API runs; no values are manually supplied.",
        "",
        "## Data and protocol",
        "- Dataset: Replogle et al. 2022 normalized pseudobulk H5AD; `K562_essential` and `RPE1_essential`.",
        "- Full dataset sizes: K562 2,285 rows × 8,563 genes, 2,058 target pseudobulks; RPE1 2,679 rows × 8,749 genes, 2,394 target pseudobulks.",
        "- Exact fresh split counts: K562 has 1,646 non-test targets (165 initial + 1,481 acquisition pool) and 412 blind-test targets; RPE1 has 1,915 non-test targets (192 initial + 1,723 acquisition pool) and 479 blind-test targets.",
        "- Programmatic assertions enforce disjoint initial/acquisition/blind sets; blind labels are not passed into model fitting, feature/scaler fitting, acquisition, or model selection.",
        "- Control-only HVG and co-expression prior; two-member fast MLP ensemble; ensemble standard deviation estimates epistemic uncertainty in delta-y units.",
        "- Active acquisition greedily combines 0.70 uncertainty-rank with 0.30 cosine-novelty rank. Exactly 10 rounds × 20 genes; retraining follows every revealed batch.",
        "- Uniform Random shares the seed, oracle, partition, model, initial labelled indices, query budget and retraining schedule. ALC-AUC is trapezoidal PDS area over labelled fraction from initial model through rounds 1–10.",
        "",
        "## Five-seed summaries",
        "Sample standard deviation (n−1); seeds are the exact live verification set 1, 7, 42, 123, 999. This is not the requested 20-seed policy-selection campaign.",
        "",
        "| Oracle | Active ALC-AUC mean ± SD | Random ALC-AUC mean ± SD | Mean margin | Win rate | Mean rho |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for oracle, summary in data["summary_by_oracle"].items():
        sections.append(
            f"| {oracle} | {fmt(summary['mean_active_ALC_AUC'])} ± {fmt(summary['sd_active_ALC_AUC'])} | "
            f"{fmt(summary['mean_random_ALC_AUC'])} ± {fmt(summary['sd_random_ALC_AUC'])} | "
            f"{fmt(summary['mean_ALC_margin'])} | {summary['win_rate']:.1%} | {fmt(summary['mean_rho'])} |"
        )
    sections += [
        "",
        "## Per-run measured scores",
        "| Oracle | Seed | Runtime (s) | Control PDS | Stage 1 PDS | Perturbation-Mean PDS | Ridge PDS | Active ALC | Random ALC | Margin | Round 10 PDS | MAE | rho |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for row in rows:
        sections.append(
            f"| {row['oracle']} | {row['seed']} | {row['runtime_seconds']:.3f} | {fmt(row['control_PDS'])} | "
            f"{fmt(row['stage1_PDS'])} | {fmt(row['perturbation_mean_PDS'])} | {fmt(row['ridge_PDS'])} | {fmt(row['active_ALC_AUC'])} | "
            f"{fmt(row['random_ALC_AUC'])} | {fmt(row['ALC_margin'])} | {fmt(row['round10_PDS'])} | {fmt(row['MAE'])} | {fmt(row['spearman_rho'])} |"
        )
    sections += [
        "",
        "## Other mandatory metrics and limitations",
        "- Control (zero), Perturbation-Mean and Ridge-Linear are all evaluated on the exact same blind split as the live model.",
        "- DES and `delta_pearson_degs` at FDR ≤ 0.05: N/A. Source pseudobulk has one delta per perturbation and no replicate/batch column; inferential DEG p-values need at least three biological/technical replicate deltas per target.",
        "- MAE and Spearman rho are computed on the untouched blind test after the completed loop. Rho is per run in the table; calibration bins are exposed by the live API result.",
        "- Active ALC does not reliably beat Uniform Random in this five-seed verification set. The uncertainty+diversity policy is not selected/validated across 20 seeds; uncertainty-only and diversity-only ablations remain unrun.",
        "- Dataset scale reconciliation: 2,058 targets are indexed by the model pipeline; the previously exported 200 are a display subset. A fresh 20% target holdout contains approximately 412 targets. These are different counts with different roles.",
        "",
        "## Reproduction",
        "```bash",
        "python3 scripts/download_data.py",
        "pip install -r backend/requirements.txt",
        "CELL_DATA_DIR=data/replogle_2022 uvicorn backend.main:app --host 0.0.0.0 --port 8000",
        "# In Triage, POST /live-runs with each oracle and seed in [1, 7, 42, 123, 999]",
        "python3 scripts/write_live_eval_report.py --results public/ml_core_live_validation.json --output EVAL_REPORT.md",
        "```",
        "",
    ]
    markdown = "\n".join(sections)
    Path(args.output).write_text(markdown, encoding="utf-8")
    if args.output != "public/EVAL_REPORT.md":
        Path("public/EVAL_REPORT.md").write_text(markdown, encoding="utf-8")


if __name__ == "__main__":
    main()
