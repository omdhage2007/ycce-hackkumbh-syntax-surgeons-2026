# MED-01 CRISPRi perturbation prediction evaluation

**Status: evaluation pending.** The Replogle et al. (2022) normalized
pseudobulk datasets are downloaded and verified. Loader fix `1048ffa` is in
`codex/ml-core`; no evaluation has been run after that fix, so no scores or
PDS verdict are available yet.

Run from the repository root after activating the environment:

```bash
source .venv/bin/activate
python3 scripts/run_ml_core.py
```

The run rewrites this report and `public/ml_core_results.json`, checkpointing
each dataset as it completes. Failed or incomplete evaluation is reported
without inserting scores.

## Dataset exploration

| Dataset | Confirmed details | Evaluation status |
|---|---|---|
| K562 essential | Shape `(2285, 8563)`; target in `obs_names`; controls flagged by `core_control` | Pending rerun |
| RPE1 essential | `core_control`: 113 true / 2,566 false; target in `obs_names` | Pending rerun |

The loader parses target symbols from `id_TARGETGENE_guide_ENSGID`, aggregates
guide rows by target, and uses `var.gene_name` for expression feature symbols
when present. Control pseudobulk profiles are kept individually for
control-only variance estimates.

## Metrics

| Model / comparison | PDS | DES | delta_pearson_degs (FDR ≤ 0.05) | MAE | Uncertainty ρ |
|---|---:|---:|---:|---:|---:|
| Control (zero) | N/A | N/A | N/A | N/A | N/A |
| Perturbation-Mean | N/A | N/A | N/A | N/A | N/A |
| Ridge-Linear | N/A | N/A | N/A | N/A | N/A |
| Co-expression MLP deep ensemble | N/A | N/A | N/A | N/A | N/A |
| Uniform Random (5 seeds) | N/A | N/A | N/A | N/A | N/A |

**Hard PDS gate (MLP PDS > Perturbation-Mean PDS): NOT ASSESSED.** The gate
will be reported as PASS or FAIL only after both values are measured on the
held-out perturbation targets.

Active learning is configured for 10 rounds of 20 acquisitions. Its PDS
ALC-AUC and final metrics, and the five-seed Uniform Random comparison, remain
N/A until the run completes.

## Method and leakage controls

The fixed-seed split holds out entire target genes. The top 2,000 HVGs and
co-expression prior features are computed from control pseudobulk profiles
only. Baselines are Control (zero), Perturbation-Mean, and Ridge-Linear; the
proposed predictor is a deep ensemble with per-gene ensemble spread as its
epistemic uncertainty estimate. The oracle score combines uncertainty and
feature-space diversity. No evaluation metrics have been inferred from the
dataset metadata.
