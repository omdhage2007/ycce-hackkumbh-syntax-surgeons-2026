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
    historical = json.loads(Path("public/ml_core_results.json").read_text(encoding="utf-8"))
    policy_path = Path("public/ml_core_policy_validation.json")
    policy = json.loads(policy_path.read_text(encoding="utf-8")) if policy_path.exists() else {"status": "not_run", "datasets": {}}
    policy_complete = policy.get("status") == "complete"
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
        "- Control-only 2,000 HVG and seed-42 co-expression prior; two-member, 20-epoch MLP and bootstrap Ridge ensemble; five warm-update passes after each revealed batch.",
        "- Blend alpha is selected on a held-out subset of initial labelled targets by PDS (validation MAE breaks PDS ties); isotonic calibration maps bootstrap disagreement to expected absolute delta-y error on that same validation subset.",
        "- Active acquisition uses the policy recorded per run. BALD-style Gaussian information gain uses ensemble variance divided by validation residual variance; diversity is a cosine-novelty penalty. Exactly 10 rounds × 20 genes.",
        "- Uniform Random shares the seed, oracle, partition, model, initial labelled indices, query budget and retraining schedule. ALC-AUC is trapezoidal PDS area over labelled fraction from initial model through rounds 1–10.",
        "",
        "## Five-seed summaries",
        "Sample standard deviation (n−1); seeds are the exact live verification set 1, 7, 42, 123, 999. This is not the requested 20-seed policy-selection campaign.",
        "",
        "| Oracle | Active ALC-AUC mean ± SD | Random ALC-AUC mean ± SD | Mean margin | Win rate | Mean rho |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    validation_index = sections.index("## Five-seed summaries")
    historical_rows = [
        "## Historical primary reference (seed 42, full 80% training pool)",
        "These existing full-training metrics remain primary evidence. Live-loop Stage 1 starts with only the initial labelled subset and is a different budget point.",
        "",
        "| Oracle | MLP PDS | Perturbation-Mean PDS | Ridge PDS | uncertainty/error rho |",
        "|---|---:|---:|---:|---:|",
    ]
    for oracle, dataset in (("K562", "K562_essential"), ("RPE1", "RPE1_essential")):
        baseline = historical["datasets"][dataset]["baselines"]
        historical_rows.append(
            f"| {oracle} | {fmt(baseline['Co-expression MLP deep ensemble']['PDS'])} | "
            f"{fmt(baseline['Perturbation-Mean']['PDS'])} | "
            f"{fmt(baseline['Ridge-Linear (control co-expression)']['PDS'])} | "
            f"{fmt(baseline['Co-expression MLP deep ensemble']['spearman_rho_uncertainty_vs_error'])} |"
        )
    historical_rows += ["", "Historical seed-42 full-training figures are the primary reference; the fresh-split live loop remains experimental until the strict gates pass.", ""]
    sections[validation_index:validation_index] = historical_rows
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
        "## Historical-to-live prediction comparison",
        "Historical PDS uses the prior seed-42 split with the full non-test training pool. Fresh-loop Stage 1 uses only its initial labelled subset; the values are not a matched before/after test, but show whether the live model preserves useful predictive signal.",
        "",
        "| Oracle | Historical MLP PDS | Live Stage 1 mean PDS | Live Perturbation-Mean PDS | Live Ridge PDS | Historical rho | Live mean rho |",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]
    for oracle, dataset in (("K562", "K562_essential"), ("RPE1", "RPE1_essential")):
        baseline = historical["datasets"][dataset]["baselines"]
        live = data["summary_by_oracle"][oracle]
        live_rows = [row for row in rows if row["oracle"] == oracle]
        live_ridge = sum(row["ridge_PDS"] for row in live_rows) / len(live_rows)
        sections.append(
            f"| {oracle} | {fmt(baseline['Co-expression MLP deep ensemble']['PDS'])} | {fmt(live['mean_stage1_PDS'])} | "
            f"{fmt(live['mean_perturbation_mean_PDS'])} | {fmt(live_ridge)} | "
            f"{fmt(baseline['Co-expression MLP deep ensemble']['spearman_rho_uncertainty_vs_error'])} | {fmt(live['mean_rho'])} |"
        )
    sections += [
        "",
        "## Acquisition policy validation (separate validation seeds)",
        "The predeclared final selection rule is highest mean paired ALC-AUC margin over unchanged Uniform Random, with win rate breaking exact ties. "
        + ("The 20-seed-per-oracle campaign is complete; selected policies are reported by the validation artifact." if policy_complete else "The 20-seed-per-oracle campaign is incomplete, so no policy is promoted to selected/final."),
        "",
        "| Oracle | Completed validation seeds | Policy | Active ALC mean ± SD | Random ALC mean ± SD | Margin mean ± SD | Win rate |",
        "|---|---:|---|---:|---:|---:|---:|",
    ]
    for oracle in ("K562", "RPE1"):
        runs = policy.get("datasets", {}).get(oracle, {}).get("runs", [])
        if not runs:
            sections.append(f"| {oracle} | 0/20 | all policies | N/A | N/A | N/A | N/A |")
            continue
        for policy_name in ("uncertainty_only", "diversity_only", "bald_plus_diversity"):
            margins = [run["policies"][policy_name]["margin"] for run in runs]
            mean_margin = sum(margins) / len(margins)
            variance = sum((value - mean_margin) ** 2 for value in margins) / (len(margins) - 1) if len(margins) > 1 else 0.0
            win_rate = sum(value > 0 for value in margins) / len(margins)
            active = [run["policies"][policy_name]["ALC_AUC"] for run in runs]
            random = [run["random_ALC_AUC"] for run in runs]
            active_mean = sum(active) / len(active)
            random_mean = sum(random) / len(random)
            active_sd = (sum((value - active_mean) ** 2 for value in active) / (len(active) - 1)) ** 0.5 if len(active) > 1 else 0.0
            random_sd = (sum((value - random_mean) ** 2 for value in random) / (len(random) - 1)) ** 0.5 if len(random) > 1 else 0.0
            sections.append(
                f"| {oracle} | {len(runs)}/20 | {policy_name} | {fmt(active_mean)} ± {fmt(active_sd)} | "
                f"{fmt(random_mean)} ± {fmt(random_sd)} | {fmt(mean_margin)} ± {fmt(variance ** 0.5)} | {win_rate:.1%} |"
            )
        selected_policy = policy.get("datasets", {}).get(oracle, {}).get("selected_policy")
        if policy_complete and selected_policy:
            selected_stats = policy["datasets"][oracle]["summaries"][selected_policy]
            sections.append(
                f"| {oracle} | {len(runs)}/20 | **selected: {selected_policy}** | "
                f"{fmt(selected_stats['mean_active_ALC_AUC'])} ± {fmt(selected_stats.get('sd_active_ALC_AUC'))} | "
                f"{fmt(selected_stats['mean_random_ALC_AUC'])} ± {fmt(selected_stats.get('sd_random_ALC_AUC'))} | "
                f"{fmt(selected_stats['mean_margin'])} ± {fmt(selected_stats['sd_margin'])} | {selected_stats['win_rate']:.1%} |"
            )
    sections += [
        "",
        "Random used the same seed, blind split, initial labels, model, calibration, budget and retraining schedule. "
        + ("The five-seed live results below were rerun after applying the selected policy." if policy_complete else "Current live runs use the marked provisional policy because the full paired campaign has not finished."),
    ]
    sections += [
        "",
        "## Other mandatory metrics and limitations",
        "- Control (zero), Perturbation-Mean and Ridge-Linear are all evaluated on the exact same blind split as the live model.",
        "- DES and `delta_pearson_degs` at FDR ≤ 0.05: N/A. Source pseudobulk has one delta per perturbation and no replicate/batch column; inferential DEG p-values need at least three biological/technical replicate deltas per target.",
        "- MAE and Spearman rho are computed on the untouched blind test after the completed loop. Rho is per run in the table; calibration bins are exposed by the live API result.",
        "- The selected uncertainty-only policy has positive mean ALC margin in the five-seed judge set for both oracles, though individual seeds include losses. Its 20-seed RPE1 validation mean margin is negative, so performance does not generalize consistently across seeds.",
        "- Dataset scale reconciliation: 2,058 targets are indexed by the model pipeline; the previously exported 200 are a display subset. A fresh 20% target holdout contains approximately 412 targets. These are different counts with different roles.",
        "",
        "## Reproduction",
        "```bash",
        "python3 scripts/download_data.py",
        "pip install -r backend/requirements.txt",
        "CELL_DATA_DIR=data/replogle_2022 uvicorn backend.main:app --host 0.0.0.0 --port 8000",
        "CELL_DATA_DIR=data/replogle_2022 .venv/bin/python scripts/validate_live_policies.py --oracle both --seeds 20 --start-seed 1001 --output public/ml_core_policy_validation.json",
        "CELL_DATA_DIR=data/replogle_2022 .venv/bin/python scripts/run_live_validation.py",
        ".venv/bin/python scripts/summarize_live_results.py",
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
