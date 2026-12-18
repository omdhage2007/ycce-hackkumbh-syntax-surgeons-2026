# MED-01 mentor feedback and current status

## Feedback received

The project needs to center on the real MED-01 task: predict CRISPRi gene
perturbation responses, rather than continue with drug-dose simulation. The
evaluation should include simple Control, Perturbation-Mean, and Ridge-Linear
baselines before judging a learned predictor. It should use a held-out target
gene split, compare an uncertainty-and-diversity oracle loop with uniform
random acquisition over repeated seeds, and report gene-level uncertainty.
The learned predictor must beat Perturbation-Mean PDS to pass the hard gate.

## Changes since that feedback

- Pivoted the ML work to Replogle et al. (2022) K562 and RPE1 CRISPRi
  normalized pseudobulk datasets. The files are downloaded and verified.
- Added the ML core with a fixed-seed held-out perturbation split, control-only
  HVG selection, Control/Perturbation-Mean/Ridge-Linear baselines, and a
  co-expression MLP deep ensemble.
- Added a 10-round, 20-target-per-round uncertainty-plus-diversity acquisition
  loop and five fixed-seed uniform-random comparisons.
- Fixed the loader for the actual pseudobulk schema: target identity is parsed
  from `obs_names` (`id_TARGETGENE_guide_ENSGID`), controls come from
  `core_control`, and guide rows are aggregated by target. The loader reports
  schema heads and control counts; it does not fabricate scores.
- Added the triage dashboard adapter for `public/ml_core_results.json` and an
  evaluation summary panel. Sample fixtures remain visibly marked as samples.

## Measured status

The dataset files and schema have been verified. The evaluation has not yet
been rerun after loader commit `1048ffa`; therefore no baseline, predictor,
active-learning, uncertainty, or PDS-gate scores are available. The checked-in
`EVAL_REPORT.md` and `public/ml_core_results.json` state that evaluation is
pending. They are rewritten and checkpointed by `scripts/run_ml_core.py` as
each dataset finishes. A gate verdict is reported as PASS or FAIL only when
both predictor and Perturbation-Mean PDS values are measured; otherwise it is
NOT_ASSESSED.

## Rerun command

From the repository root, after activating the environment and ensuring the
two H5AD files are in `data/replogle_2022/`:

```bash
source .venv/bin/activate
python3 scripts/run_ml_core.py
```

The command updates `EVAL_REPORT.md` and `public/ml_core_results.json` with
measured dataset summaries, metrics, and explicit gate verdicts. A successful
run exits with code 0; a blocked or failed run exits with code 2 and records
the error without filling in scores.
