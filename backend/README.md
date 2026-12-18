# CellScope Oracle API

Read-only FastAPI service backed by the evaluated exports in `public/`. It serves only exported target predictions and measured evaluation results; a target without an exported prediction returns `404`.

## Run locally

From the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive API docs are available at `http://localhost:8000/docs`.

## Endpoints

- `GET /health` — API liveness and export evaluation statuses.
- `GET /genes?oracle=K562` — exported target-gene symbols and prediction count. `oracle` accepts `K562` or `RPE1`.
- `POST /predict` — exported shifts and their per-gene uncertainty:

  ```json
  {"oracle":"K562","target_gene":"RPL37"}
  ```

- `GET /eval` — dataset statuses, measured baseline metrics, acquisition sweep means, Random summary, and DEG derivation status.

For Vercel deployments and previews, HTTPS origins on `*.vercel.app` are allowed. Set `CORS_ORIGINS` to a comma-separated list to allow custom production domains. Local Vite origins on port 5173 are also allowed.

The export locations default to `public/gene_predictions.json` and `public/ml_core_results.json`. `GENE_PREDICTIONS_PATH` and `ML_RESULTS_PATH` can override those paths. The service refreshes its cached JSON when either file changes.
