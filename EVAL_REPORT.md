# MED-01 CRISPRi perturbation prediction evaluation

**Status: blocked before data loading.** The sandbox could not resolve
`ndownloader.figshare.com` (`curl` exit 6 / HTTP status 000) for either requested
file. No H5AD data were received, inspected, or scored. This report deliberately
contains no inferred dataset shapes or fabricated metrics.

Run the data download and evaluation outside this sandbox:

```bash
python3 scripts/download_data.py
python3 -m pip install -r scripts/ml_core_requirements.txt
python3 scripts/run_ml_core.py
```

The last command rewrites this report and `public/ml_core_results.json` with
measured exploration and held-out scores.

## Required dataset exploration

| Dataset | H5AD shape | genes | perturbations | control rows | status |
|---|---:|---:|---:|---:|---|
| K562 essential | N/A | N/A | N/A | N/A | Download blocked |
| RPE1 essential | N/A | N/A | N/A | N/A | Download blocked |

## Baselines and predictor

| Model | PDS | DES | delta_pearson_degs (FDR ≤ 0.05) | MAE | Spearman ρ uncertainty vs error |
|---|---:|---:|---:|---:|---:|
| Control (zero) | N/A | N/A | N/A | N/A | N/A |
| Perturbation-Mean | N/A | N/A | N/A | N/A | N/A |
| Ridge-Linear (control co-expression) | N/A | N/A | N/A | N/A | N/A |
| Co-expression MLP deep ensemble | N/A | N/A | N/A | N/A | N/A |

The hard gate **Co-expression MLP deep ensemble PDS > Perturbation-Mean PDS** is unassessed.
Until that comparison passes on held-out perturbation targets, the proposed
predictor is disqualified.

## Active learning

Active learning and Uniform Random (five seeds) were not run because the data
were unavailable. ALC-AUC, final PDS, and the linear reference are therefore
N/A. The pipeline is configured for 10 rounds with 20 newly labeled targets
per round and an acquisition score combining ensemble epistemic uncertainty
with diversity in control-only co-expression features.

## Method and leakage controls

The source files are normalized pseudobulk H5AD files. The pipeline aggregates
the provided replicate/GEM-group observations into perturbation pseudobulks;
it does not recreate single-cell pseudobulk from the separate raw single-cell
files. It selects up to 2,000 HVGs using control pseudobulk variance only,
then splits target genes with seed 42 so no perturbation target overlaps train
and test. Frozen prior features are PCA embeddings of gene co-expression
correlations computed only from control pseudobulk profiles.

All metrics are N/A until the Figshare download and evaluation complete.
