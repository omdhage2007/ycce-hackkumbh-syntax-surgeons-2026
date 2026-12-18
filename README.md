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

Running `scripts/run_ml_core.py` updates `EVAL_REPORT.md`, `public/ml_core_results.json`, and `public/gene_predictions.json` as each oracle completes.

### 3. Oracle API

The optional FastAPI service exposes the evaluated gene predictions and evaluation summary directly from those two public JSON exports:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

See [backend/README.md](backend/README.md) for endpoint details and CORS configuration.

---

## Datasets, Baselines & Measured Status

- **Datasets:** Replogle et al. (2022) normalized pseudobulk `.h5ad` (`K562_essential`: `2,285 × 8,563`, `2,058` perturbations split `1,646` train / `412` test; `RPE1_essential`).
- **Metrics:** Perturbation Discrimination Score (**PDS**, excluding the perturbed target gene's own coordinate), **MAE**, **Spearman ρ** (ensemble uncertainty vs. absolute error), **DES** / **delta_pearson_degs** (BH FDR ≤ 0.05), and **ALC-AUC** across 10 × 20 active-learning rounds over 5 fixed seeds.
- **Reported Numbers:** All measured scores and gate verdicts are sourced directly from `EVAL_REPORT.md` (no invented numbers in frontend code or documentation). Current `K562_essential` fast-mode evaluation passes the hard PDS gate (`MLP PDS 0.5242 > Perturbation-Mean 0.5006`; see `EVAL_REPORT.md` for full baseline and 5-seed `ALC-AUC` details).

---

## Model Limitations

1. **No DEG significance without replicates:** The Figshare normalized pseudobulk files provide `n=1` delta vector per perturbation without replicate/batch labels, so `FDR ≤ 0.05` DEGs (`DES`, `delta_pearson_degs`) cannot be statistically estimated and are reported honestly as `N/A`.
2. **Modest active-learning separation in fast ensemble mode:** On the 5-seed fast-mode `K562_essential` sweep (2 ensemble members, 10 × 20 rounds), `uncertainty_only` (`ALC-AUC = 0.0613 ± 0.0001`) only marginally exceeds `Uniform Random` (`0.0612 ± 0.0001`). Larger ensembles and external gene-representation priors remain future work.
3. **Matrix sanitization:** Extreme finite values in pseudobulk matrices are clipped at the `99.9th` absolute percentile (documented in `EVAL_REPORT.md` per dataset).
4. **Secondary Macrophage Lab explorer:** Uses illustrative cellular response parameters (`src/lib/simulation.ts`) for high-dose endotoxin stress rather than clinical pharmacology.
