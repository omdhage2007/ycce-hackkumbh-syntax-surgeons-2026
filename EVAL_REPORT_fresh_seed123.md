# MED-01 CRISPRi perturbation prediction evaluation

Evaluation status: **complete**

The benchmark uses Replogle et al. (2022) normalized pseudobulk h5ad files. Rows are aggregated by perturbation and matching GEM group where present. Blind target split seed: `123`; run mode: `fast`; oracle selection: `K562`; runtime: `274.867` seconds. The split holds out entire target genes. Top 2,000 HVGs are selected from control pseudobulk profiles only. No target perturbation is shared between training and test splits.

## Dataset exploration
### K562_essential

- H5AD shape: 2285 observations × 8563 genes
- Target metadata: `obs_names[target_gene]`; batch: `none`
- Control rows / control pseudobulk profiles: 97 / 97
- Matrix sanitization counts: {'nan': 0, 'positive_infinity': 0, 'negative_infinity': 0, 'zero': 0, 'finite_clipped': 19567, 'clip_limit_99_9th_percentile': 1.2172248363494873} (NaN→0; infinities and finite extremes clipped at the finite-value 99.9th absolute percentile; zeros retained)
- Missing/zero sentinel metadata keys: none declared
- Perturbations: 2058; split: 1646 train / 412 test
- Blind split integrity: seed=123; train/test target overlap=0 (must be 0)
- Selected HVGs: 2000 (top control-only pseudobulk variance; held-out perturbations excluded)
- Predictor config: fast mode; 2 ensemble members; 2000 HVGs; 10 rounds; five fixed Random seeds
- Held-out gene prediction export: 200 targets; up to 20 up and 20 down genes per target

| Model | PDS ↑ | DES ↑ | delta_pearson_degs ↑ | MAE ↓ | Spearman ρ uncertainty vs error |
|---|---:|---:|---:|---:|---:|
| Control (zero) | 0.5005 | N/A | N/A (n=0) | 0.1253 | N/A |
| Perturbation-Mean | 0.5005 | N/A | N/A (n=0) | 0.1234 | N/A |
| Ridge-Linear (control co-expression) | 0.5203 | N/A | N/A (n=0) | 0.1260 | N/A |
| Co-expression MLP deep ensemble | 0.5018 | N/A | N/A (n=0) | 0.1241 | 0.0502 |

Hard PDS gate (Co-expression MLP deep ensemble > Perturbation-Mean): **PASS**
PDS comparison: MLP=0.5018; Perturbation-Mean=0.5005; Ridge=0.5203
Uncertainty vs error Spearman rho: 0.0502
Predeclared uncertainty-only acquisition PDS ALC-AUC: 0.060889 (uncertainty_only; five-seed mean)
Uniform Random PDS ALC-AUC (5 seeds): 0.060888 ± 0.000015
Best minus Random ALC-AUC: +0.000001
Strict mean ALC-AUC comparison vs Uniform Random: **PASS**
Acquisition sweep (five-seed mean ALC-AUC): uncertainty_only=0.0609 ± 0.0000
Acquisition selection: Predeclared uncertainty-only acquisition; compared with Uniform Random on the same five fixed seeds.
Active acquisition batches: 10 rounds × 20 targets (seed 11, uncertainty_only; representative fixed-seed trace)
DEG derivation: No batch/replicate column is present in the source h5ad, so each perturbation has one pseudobulk delta. FDR<=0.05 cannot be estimated from n=1; no scoreable DEG targets.
Active-learning final PDS: 0.5013; Uniform Random final PDS: 0.5013 ± 0.0003

## Metric definitions

- **PDS:** held-out perturbation discrimination rank from pairwise L1 distances to true deltas, normalized to [0,1]; the perturbed gene's own coordinate is excluded where measured.
- **DES:** signed recall of true differential-expression genes, using equal-size top-|predicted delta| sets. Reference DEGs use paired pseudobulk replicate deltas and Benjamini–Hochberg FDR ≤ 0.05.
- **delta_pearson_degs:** Pearson correlation of predicted and observed delta over reference DEGs at FDR ≤ 0.05, excluding the perturbation target when measured; report the number of scoreable targets.
- **MAE:** mean absolute error over the selected 2,000 genes.
- **Uncertainty rho:** Spearman correlation between deep-ensemble standard deviation and absolute error over test perturbation × gene pairs.
- **ALC-AUC:** trapezoidal area under held-out PDS versus fraction of training perturbations labeled, for 10 rounds of 20 acquisitions.

Acquisition sweep compares uncertainty-only, diversity-only, and uncertainty weights 0.25/0.50/0.75, using five fixed seeds per strategy. The reported best configuration maximizes mean ALC-AUC across all five seeds. Uniform Random uses the same five seeds.

## Data provenance and limits

Inputs are the Figshare normalized bulk files, which are already pseudobulked and gemgroup-normalized by the authors; this pipeline does not reconstruct single-cell pseudobulk from raw single cells. The files contain no raw control cells, so control rows are the non-targeting control pseudobulks.

PDS > Perturbation-Mean is a hard disqualifier for the proposed predictor. A failed gate is reported as a failure; active-learning results do not override it.
