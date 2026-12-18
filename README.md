# CellScope — MED-01 Virtual Cell & Active-Learning Triage

**Team Syntax Surgeons** · Virtual perturbation flight simulator and active-learning biologist triage cockpit for CRISPRi Perturb-seq screens (**Replogle et al., 2022** `K562_essential` and `RPE1_essential`).

---

## Problem Statement

Exhaustively perturbing every gene across multiple human cell lines is experimentally intractable. **CellScope (MED-01)** treats computational perturbation modeling as a flight simulator and experimental-design assistant:

1. **Virtual Cell Simulator (Stage 1):** Biologists search any indexed target gene, click **Switch OFF gene**, and inspect predicted top up-regulated and down-regulated genes, ensemble epistemic uncertainty, and a plain-language response summary before running a wet-lab assay.
2. **Active-Learning Triage & Verification (Stage 2):** Compare 10-round active acquisition strategies (`20` perturbations/round) against deterministic `Control (zero)`, `Perturbation-Mean`, `Ridge-Linear`, and 5-seed `Uniform Random` baselines, while swapping live between **`K562`** and **`RPE1`** cell-line oracles.

---

## Demo Credentials & Live Flow

- **Demo Login:** `demo@cellscope.in` / `cell1234` (offline-safe; no backend or internet required)
- **Navigation:**
  - `/` **Landing** — MED-01 flight-simulator overview
  - `/login` — Demo credentials entry
  - **Biologist Triage UI (Primary)** — Stage 1 Virtual Cell Simulator (`Switch OFF gene`) + live `K562` / `RPE1` oracle swap + Stage 2 `EVAL_REPORT` table, 10-round learning curve, batch table, and uncertainty hotspots
  - **Explore Macrophage Lab (Secondary)** — Legacy 3D macrophage explorer (`simulation.ts` invariants preserved: Vaccine `55` → health `96`, Toxin `90` → health `36`) + offline-safe localStorage/API experiment saving

See [docs/demo-script-2min.md](docs/demo-script-2min.md) and [docs/ppt-content.md](docs/ppt-content.md) for the exact evaluation walkthrough and pitch deck.

---

## Architecture

- **Frontend (`src/`):** React 19, TypeScript, Vite, Tailwind CSS, Recharts, Lucide, Three.js / React Three Fiber.
  - [src/components/VirtualCellSimulator.tsx](src/components/VirtualCellSimulator.tsx) — Debounced, keyboard-accessible (`combobox` / `listbox`) target gene search, **Switch OFF gene** response panel, green/red directional shift bars, and uncertainty/confidence badge.
  - [src/components/Triage.tsx](src/components/Triage.tsx) — Live `K562` / `RPE1` oracle swapper, `EVAL_REPORT` baseline comparison table, 10-round active-learning curve, 20-gene batch selector, and uncertainty hotspots.
  - [src/lib/genePredictions.ts](src/lib/genePredictions.ts) & [src/lib/triageData.ts](src/lib/triageData.ts) — Strict static-JSON loaders reading `/gene_predictions.json` and `/ml_core_results.json`. Provenance badges (`Results JSON`, `<oracle> predictions ready`, `predictions generating`, `Sample fixture`) never mask pending or fixture data as evaluated model output.
- **ML Evaluation Pipeline (`scripts/`, merged from `codex/ml-core`):**
  - `scripts/download_data.py` — Downloads Replogle et al. (2022) Figshare normalized pseudobulk `.h5ad` datasets into `data/`.
  - `scripts/run_ml_core.py` — Leakage-free gene-holdout evaluation (`2,000` control-only HVGs, Co-expression MLP deep ensemble vs. `Control (zero)`, `Perturbation-Mean`, `Ridge-Linear`, and 5-seed acquisition sweep), emitting `EVAL_REPORT.md`, `public/ml_core_results.json`, and `public/gene_predictions.json`.

---

## How to Run

### 1. Frontend (Offline Demo Ready)

```bash
npm install
npm run dev       # Start local Vite dev server
npm run build     # Type-check (tsc -b) + production Vite bundle
npm run lint      # ESLint check
```

If `/gene_predictions.json` or `/ml_core_results.json` are absent or still evaluating, the frontend remains functional with honest `predictions generating` / `Sample fixture` badges and zero fabricated scores.

### 2. Optional ML Evaluation Pipeline

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r scripts/ml_core_requirements.txt
python3 scripts/download_data.py
python3 scripts/run_ml_core.py
```

The legacy seed-42 run can still write the original demo artifacts by explicitly setting `--json-out public/ml_core_results.json --gene-predictions-out public/gene_predictions.json --report-out EVAL_REPORT.md`.

### Fresh blind-seed stage run

The default outputs of the evaluation script are kept separate from the demo's seed-42 artifacts. Use a single oracle for the stage run; omitting `--oracle` evaluates both. The split/model seed is configurable, while the five acquisition seeds (`11, 22, 33, 44, 55`), 10 rounds, 20 queries per round, and control-only 2,000-HVG selection stay fixed. The stage fast profile uses a two-member, three-epoch predictor and a predeclared uncertainty-only strategy against five-seed Uniform Random; it does not choose among acquisition strategies after seeing their results. Each finished oracle reports the MLP PDS against Perturbation-Mean and Ridge, five-seed ALC-AUC against Uniform Random, uncertainty/error Spearman ρ, gate verdict, and elapsed runtime. The JSON contains the representative 10-round batch trace under `active_learning.batches`.

```bash
# Stage run: K562, fresh blind target split, two-member fast ensemble
python3 scripts/run_ml_core.py --fast --oracle K562 --seed 999

# Independent verification seed; separate output paths preserve both results
python3 scripts/run_ml_core.py --fast --oracle K562 --seed 123 \
  --json-out public/ml_core_results_fresh_seed123.json \
  --gene-predictions-out public/gene_predictions_fresh_seed123.json \
  --report-out EVAL_REPORT_fresh_seed123.md

# RPE1 stage run, if required
python3 scripts/run_ml_core.py --fast --oracle RPE1 --seed 999 \
  --json-out public/ml_core_results_fresh_rpe1.json \
  --gene-predictions-out public/gene_predictions_fresh_rpe1.json \
  --report-out EVAL_REPORT_fresh_rpe1.md
```

Every run asserts that the train and held-out target sets are disjoint and exports the overlap count (which must be zero). A fresh seed can pass or fail the PDS gate; report the measured verdict as-is. The existing evaluation artifacts remain seed 42 and are not evidence for a fresh-seed result. The source H5AD files must be present under `data/replogle_2022` (see `python3 scripts/download_data.py`).

### 3. Oracle API

The optional FastAPI service exposes the evaluated gene predictions and evaluation summary directly from those two public JSON exports:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

See [backend/README.md](backend/README.md) for endpoint details and CORS configuration.

The Triage page also includes **Live Oracle Test**, which invokes `POST /live-runs`, polls the returned run ID, and displays only selected acquisition batches plus blind-test aggregate metrics. To enable it locally, start the API above and set `VITE_ORACLE_API_URL=http://localhost:8000` before `npm run dev`. A standalone Vercel static deployment cannot execute the model: deploy the FastAPI service with both source H5AD files, configure `VITE_ORACLE_API_URL` at frontend build time, and configure API `CORS_ORIGINS`. The live button reports API/data failures rather than substituting replay values.

Exact live command (after downloading data and installing `backend/requirements.txt`):

```bash
CELL_DATA_DIR=data/replogle_2022 uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

Then open Triage → **Live Oracle Test**, choose K562 or RPE1, enter a seed, and select **Run 10-Round Live Loop**. `POST /live-runs` returns a run ID; `GET /live-runs/{run_id}` is the progress/result route. The current live backend uses a two-member fast ensemble and blend acquisition; the 20-seed ablation/selection validation and multi-seed summary remain pending and are not represented as completed evidence.

---

## Datasets, Baselines & Measured Status

- **Datasets:** Replogle et al. (2022) normalized pseudobulk `.h5ad` (`K562_essential`: `2,285 × 8,563`, `2,058` perturbations split `1,646` train / `412` test; `RPE1_essential`).
- **Metrics:** Perturbation Discrimination Score (**PDS**, excluding the perturbed target gene's own coordinate), **MAE**, **Spearman ρ** (ensemble uncertainty vs. absolute error), **DES** / **delta_pearson_degs** (BH FDR ≤ 0.05), and **ALC-AUC** across 10 × 20 active-learning rounds over 5 fixed seeds.
- **Reported Numbers:** All measured scores and gate verdicts are sourced from evaluation reports (no invented numbers in frontend code or documentation). `EVAL_REPORT.md` preserves the historical seed-42 benchmark; fresh stage fast runs and their split-specific verdicts are recorded in `EVAL_REPORT_fresh.md` and `EVAL_REPORT_fresh_seed123.md`.

---

## Model Limitations

1. **No DEG significance without replicates:** The Figshare normalized pseudobulk files provide `n=1` delta vector per perturbation without replicate/batch labels, so `FDR ≤ 0.05` DEGs (`DES`, `delta_pearson_degs`) cannot be statistically estimated and are reported honestly as `N/A`.
2. **Modest active-learning separation:** The historical five-strategy seed-42 sweep showed only a tiny mean gain over random. The fresh three-epoch stage profile also showed near-tied uncertainty-only and Uniform Random ALC-AUC across seeds 999 and 123; see the fresh reports for exact values. Larger ensembles and external gene-representation priors remain future work.
3. **Matrix sanitization:** Extreme finite values in pseudobulk matrices are clipped at the `99.9th` absolute percentile (documented in `EVAL_REPORT.md` per dataset).
4. **Secondary Macrophage Lab explorer:** Uses illustrative cellular response parameters (`src/lib/simulation.ts`) for high-dose endotoxin stress rather than clinical pharmacology.
