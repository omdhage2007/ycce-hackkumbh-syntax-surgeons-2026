# CellScope MED-01 Live Oracle Evaluation

Generated from `public/ml_core_live_validation.json` by `scripts/write_live_eval_report.py`.
All listed values come from completed live API runs; no values are manually supplied.

## Data and protocol
- Dataset: Replogle et al. 2022 normalized pseudobulk H5AD; `K562_essential` and `RPE1_essential`.
- Full dataset sizes: K562 2,285 rows × 8,563 genes, 2,058 target pseudobulks; RPE1 2,679 rows × 8,749 genes, 2,394 target pseudobulks.
- Exact fresh split counts: K562 has 1,646 non-test targets (165 initial + 1,481 acquisition pool) and 412 blind-test targets; RPE1 has 1,915 non-test targets (192 initial + 1,723 acquisition pool) and 479 blind-test targets.
- Programmatic assertions enforce disjoint initial/acquisition/blind sets; blind labels are not passed into model fitting, feature/scaler fitting, acquisition, or model selection.
- Control-only HVG and co-expression prior; two-member fast MLP ensemble; ensemble standard deviation estimates epistemic uncertainty in delta-y units.
- Active acquisition greedily combines 0.70 uncertainty-rank with 0.30 cosine-novelty rank. Exactly 10 rounds × 20 genes; retraining follows every revealed batch.
- Uniform Random shares the seed, oracle, partition, model, initial labelled indices, query budget and retraining schedule. ALC-AUC is trapezoidal PDS area over labelled fraction from initial model through rounds 1–10.

## Five-seed summaries
Sample standard deviation (n−1); seeds are the exact live verification set 1, 7, 42, 123, 999. This is not the requested 20-seed policy-selection campaign.

| Oracle | Active ALC-AUC mean ± SD | Random ALC-AUC mean ± SD | Mean margin | Win rate | Mean rho |
|---|---:|---:|---:|---:|---:|
| K562 | 0.060875 ± 0.000014 | 0.060879 ± 0.000016 | -0.000004 | 20.0% | 0.035058 |
| RPE1 | 0.052269 ± 0.000015 | 0.052271 ± 0.000019 | -0.000002 | 40.0% | 0.081394 |

## Per-run measured scores
| Oracle | Seed | Runtime (s) | Control PDS | Stage 1 PDS | Perturbation-Mean PDS | Ridge PDS | Active ALC | Random ALC | Margin | Round 10 PDS | MAE | rho |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| K562 | 1 | 28.472 | 0.500508 | 0.500691 | 0.500626 | 0.508032 | 0.060887 | 0.060891 | -0.000004 | 0.500803 | 0.125404 | 0.039899 |
| K562 | 7 | 17.014 | 0.500496 | 0.501783 | 0.500573 | 0.514315 | 0.060883 | 0.060888 | -0.000005 | 0.501069 | 0.126995 | 0.033394 |
| K562 | 42 | 13.236 | 0.500437 | 0.501152 | 0.500661 | 0.509455 | 0.060860 | 0.060857 | 0.000004 | 0.500596 | 0.126712 | 0.030695 |
| K562 | 123 | 12.089 | 0.500490 | 0.500596 | 0.500514 | 0.513630 | 0.060860 | 0.060869 | -0.000009 | 0.501364 | 0.125385 | 0.030522 |
| K562 | 999 | 9.923 | 0.500402 | 0.501270 | 0.500585 | 0.521567 | 0.060885 | 0.060892 | -0.000007 | 0.501719 | 0.127606 | 0.040778 |
| RPE1 | 1 | 27.059 | 0.500179 | 0.500804 | 0.500297 | 0.513347 | 0.052271 | 0.052268 | 0.000003 | 0.500542 | 0.198517 | 0.071053 |
| RPE1 | 7 | 21.556 | 0.500179 | 0.500218 | 0.500345 | 0.512980 | 0.052289 | 0.052296 | -0.000008 | 0.501122 | 0.199136 | 0.091910 |
| RPE1 | 42 | 19.438 | 0.500210 | 0.500079 | 0.500297 | 0.517837 | 0.052251 | 0.052246 | 0.000005 | 0.501297 | 0.194284 | 0.080708 |
| RPE1 | 123 | 16.029 | 0.500258 | 0.500236 | 0.500371 | 0.508473 | 0.052258 | 0.052263 | -0.000004 | 0.500860 | 0.198726 | 0.065915 |
| RPE1 | 999 | 15.797 | 0.500218 | 0.500371 | 0.500480 | 0.514409 | 0.052278 | 0.052281 | -0.000004 | 0.501223 | 0.199096 | 0.097386 |

## Other mandatory metrics and limitations
- Control (zero), Perturbation-Mean and Ridge-Linear are all evaluated on the exact same blind split as the live model.
- DES and `delta_pearson_degs` at FDR ≤ 0.05: N/A. Source pseudobulk has one delta per perturbation and no replicate/batch column; inferential DEG p-values need at least three biological/technical replicate deltas per target.
- MAE and Spearman rho are computed on the untouched blind test after the completed loop. Rho is per run in the table; calibration bins are exposed by the live API result.
- Active ALC does not reliably beat Uniform Random in this five-seed verification set. The uncertainty+diversity policy is not selected/validated across 20 seeds; uncertainty-only and diversity-only ablations remain unrun.
- Dataset scale reconciliation: 2,058 targets are indexed by the model pipeline; the previously exported 200 are a display subset. A fresh 20% target holdout contains approximately 412 targets. These are different counts with different roles.

## Reproduction
```bash
python3 scripts/download_data.py
pip install -r backend/requirements.txt
CELL_DATA_DIR=data/replogle_2022 uvicorn backend.main:app --host 0.0.0.0 --port 8000
# In Triage, POST /live-runs with each oracle and seed in [1, 7, 42, 123, 999]
python3 scripts/write_live_eval_report.py --results public/ml_core_live_validation.json --output EVAL_REPORT.md
```
