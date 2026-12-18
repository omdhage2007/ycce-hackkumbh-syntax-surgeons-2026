# CellScope MED-01 Live Oracle Evaluation

Generated from `public/ml_core_live_validation.json` by `scripts/write_live_eval_report.py`.
All listed values come from completed live API runs; no values are manually supplied.

## Data and protocol
- Dataset: Replogle et al. 2022 normalized pseudobulk H5AD; `K562_essential` and `RPE1_essential`.
- Full dataset sizes: K562 2,285 rows × 8,563 genes, 2,058 target pseudobulks; RPE1 2,679 rows × 8,749 genes, 2,394 target pseudobulks.
- Exact fresh split counts: K562 has 1,646 non-test targets (165 initial + 1,481 acquisition pool) and 412 blind-test targets; RPE1 has 1,915 non-test targets (192 initial + 1,723 acquisition pool) and 479 blind-test targets.
- Programmatic assertions enforce disjoint initial/acquisition/blind sets; blind labels are not passed into model fitting, feature/scaler fitting, acquisition, or model selection.
- Control-only 2,000 HVG and seed-42 co-expression prior; two-member, 20-epoch MLP and bootstrap Ridge ensemble; five warm-update passes after each revealed batch.
- Blend alpha is selected on a held-out subset of initial labelled targets by PDS (validation MAE breaks PDS ties); isotonic calibration maps bootstrap disagreement to expected absolute delta-y error on that same validation subset.
- Active acquisition uses the policy recorded per run. BALD-style Gaussian information gain uses ensemble variance divided by validation residual variance; diversity is a cosine-novelty penalty. Exactly 10 rounds × 20 genes.
- Uniform Random shares the seed, oracle, partition, model, initial labelled indices, query budget and retraining schedule. ALC-AUC is trapezoidal PDS area over labelled fraction from initial model through rounds 1–10.

## Historical primary reference (seed 42, full 80% training pool)
These existing full-training metrics remain primary evidence. Live-loop Stage 1 starts with only the initial labelled subset and is a different budget point.

| Oracle | MLP PDS | Perturbation-Mean PDS | Ridge PDS | uncertainty/error rho |
|---|---:|---:|---:|---:|
| K562 | 0.524213 | 0.500585 | 0.515579 | 0.135286 |
| RPE1 | 0.521597 | 0.500354 | 0.519728 | 0.204495 |

Historical seed-42 full-training figures are the primary reference; the fresh-split live loop remains experimental until the strict gates pass.

## Five-seed summaries
Sample standard deviation (n−1); seeds are the exact live verification set 1, 7, 42, 123, 999. This is not the requested 20-seed policy-selection campaign.

| Oracle | Active ALC-AUC mean ± SD | Random ALC-AUC mean ± SD | Mean margin | Win rate | Mean rho |
|---|---:|---:|---:|---:|---:|
| K562 | 0.062821 ± 0.000534 | 0.062612 ± 0.000555 | 0.000209 | 80.0% | 0.099136 |
| RPE1 | 0.053835 ± 0.000478 | 0.053683 ± 0.000409 | 0.000152 | 60.0% | 0.167287 |

## Per-run measured scores
| Oracle | Seed | Runtime (s) | Control PDS | Stage 1 PDS | Perturbation-Mean PDS | Ridge PDS | Active ALC | Random ALC | Margin | Round 10 PDS | MAE | rho |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| K562 | 1 | 37.086 | 0.500508 | 0.501276 | 0.500626 | 0.508061 | 0.062134 | 0.061768 | 0.000366 | 0.522341 | 0.127339 | 0.104029 |
| K562 | 7 | 29.691 | 0.500496 | 0.513270 | 0.500573 | 0.514309 | 0.063306 | 0.062828 | 0.000478 | 0.520764 | 0.139031 | 0.100685 |
| K562 | 42 | 23.977 | 0.500437 | 0.508770 | 0.500661 | 0.509419 | 0.062404 | 0.062354 | 0.000050 | 0.509408 | 0.138730 | 0.101048 |
| K562 | 123 | 23.317 | 0.500490 | 0.514935 | 0.500514 | 0.513671 | 0.062946 | 0.062968 | -0.000023 | 0.516890 | 0.142954 | 0.091517 |
| K562 | 999 | 19.800 | 0.500402 | 0.527632 | 0.500585 | 0.521520 | 0.063315 | 0.063140 | 0.000175 | 0.516477 | 0.138553 | 0.098404 |
| RPE1 | 1 | 37.799 | 0.500179 | 0.507180 | 0.500297 | 0.513269 | 0.053135 | 0.053437 | -0.000301 | 0.513474 | 0.194576 | 0.160361 |
| RPE1 | 7 | 33.844 | 0.500179 | 0.505210 | 0.500345 | 0.513133 | 0.054240 | 0.054072 | 0.000167 | 0.531023 | 0.193283 | 0.186598 |
| RPE1 | 42 | 45.518 | 0.500210 | 0.523183 | 0.500297 | 0.517658 | 0.054301 | 0.053827 | 0.000474 | 0.511024 | 0.208531 | 0.168092 |
| RPE1 | 123 | 40.349 | 0.500258 | 0.510128 | 0.500371 | 0.508639 | 0.053628 | 0.053094 | 0.000533 | 0.517282 | 0.199532 | 0.164001 |
| RPE1 | 999 | 38.315 | 0.500218 | 0.519641 | 0.500480 | 0.514120 | 0.053871 | 0.053983 | -0.000113 | 0.514867 | 0.211551 | 0.157383 |

## Historical-to-live prediction comparison
Historical PDS uses the prior seed-42 split with the full non-test training pool. Fresh-loop Stage 1 uses only its initial labelled subset; the values are not a matched before/after test, but show whether the live model preserves useful predictive signal.

| Oracle | Historical MLP PDS | Live Stage 1 mean PDS | Live Perturbation-Mean PDS | Live Ridge PDS | Historical rho | Live mean rho |
|---|---:|---:|---:|---:|---:|---:|
| K562 | 0.524213 | 0.513176 | 0.500592 | 0.513396 | 0.135286 | 0.099136 |
| RPE1 | 0.521597 | 0.513069 | 0.500358 | 0.513364 | 0.204495 | 0.167287 |

## Acquisition policy validation (separate validation seeds)
The predeclared final selection rule is highest mean paired ALC-AUC margin over unchanged Uniform Random, with win rate breaking exact ties. The 20-seed-per-oracle campaign is complete; selected policies are reported by the validation artifact.

| Oracle | Completed validation seeds | Policy | Active ALC mean ± SD | Random ALC mean ± SD | Margin mean ± SD | Win rate |
|---|---:|---|---:|---:|---:|---:|
| K562 | 20/20 | uncertainty_only | 0.062645 ± 0.000622 | 0.062450 ± 0.000666 | 0.000195 ± 0.000582 | 55.0% |
| K562 | 20/20 | diversity_only | 0.062368 ± 0.000733 | 0.062450 ± 0.000666 | -0.000082 ± 0.000353 | 35.0% |
| K562 | 20/20 | bald_plus_diversity | 0.062161 ± 0.000687 | 0.062450 ± 0.000666 | -0.000290 ± 0.000349 | 15.0% |
| K562 | 20/20 | **selected: uncertainty_only** | 0.062645 ± 0.000622 | 0.062450 ± 0.000666 | 0.000195 ± 0.000582 | 55.0% |
| RPE1 | 20/20 | uncertainty_only | 0.053610 ± 0.000570 | 0.053743 ± 0.000475 | -0.000134 ± 0.000436 | 35.0% |
| RPE1 | 20/20 | diversity_only | 0.053604 ± 0.000604 | 0.053743 ± 0.000475 | -0.000139 ± 0.000376 | 40.0% |
| RPE1 | 20/20 | bald_plus_diversity | 0.053349 ± 0.000504 | 0.053743 ± 0.000475 | -0.000395 ± 0.000348 | 20.0% |
| RPE1 | 20/20 | **selected: uncertainty_only** | 0.053610 ± 0.000570 | 0.053743 ± 0.000475 | -0.000134 ± 0.000436 | 35.0% |

Random used the same seed, blind split, initial labels, model, calibration, budget and retraining schedule. The five-seed live results below were rerun after applying the selected policy.

## Other mandatory metrics and limitations
- Control (zero), Perturbation-Mean and Ridge-Linear are all evaluated on the exact same blind split as the live model.
- DES and `delta_pearson_degs` at FDR ≤ 0.05: N/A. Source pseudobulk has one delta per perturbation and no replicate/batch column; inferential DEG p-values need at least three biological/technical replicate deltas per target.
- MAE and Spearman rho are computed on the untouched blind test after the completed loop. Rho is per run in the table; calibration bins are exposed by the live API result.
- The selected uncertainty-only policy has positive mean ALC margin in the five-seed judge set for both oracles, though individual seeds include losses. Its 20-seed RPE1 validation mean margin is negative, so performance does not generalize consistently across seeds.
- Dataset scale reconciliation: 2,058 targets are indexed by the model pipeline; the previously exported 200 are a display subset. A fresh 20% target holdout contains approximately 412 targets. These are different counts with different roles.

## Reproduction
```bash
python3 scripts/download_data.py
pip install -r backend/requirements.txt
CELL_DATA_DIR=data/replogle_2022 uvicorn backend.main:app --host 0.0.0.0 --port 8000
CELL_DATA_DIR=data/replogle_2022 .venv/bin/python scripts/validate_live_policies.py --oracle both --seeds 20 --start-seed 1001 --output public/ml_core_policy_validation.json
CELL_DATA_DIR=data/replogle_2022 .venv/bin/python scripts/run_live_validation.py
.venv/bin/python scripts/summarize_live_results.py
python3 scripts/write_live_eval_report.py --results public/ml_core_live_validation.json --output EVAL_REPORT.md
```
