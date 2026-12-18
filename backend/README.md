# CellScope Oracle API

FastAPI service backed by evaluated exports and the local Replogle pseudobulk H5AD files. The live endpoints run a fresh, seed-controlled blind split in-process. Oracle labels remain server-side; only selected genes and aggregate blind-test scores are returned.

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

The live API endpoints are `POST /live-runs` with `{"oracle":"K562","seed":999}`, `GET /live-runs/{run_id}`, `POST /live-runs/{run_id}/cancel`, and `DELETE /live-runs/{run_id}`. The process permits one live run at a time. It caches each loaded screen and frozen control-derived features in memory. Set `CELL_DATA_DIR` to the directory containing `K562_essential_normalized_bulk_01.h5ad` and `rpe1_normalized_bulk_01.h5ad`; without them the endpoint reports a clear error.

Exact K562 seed-999 stage request and progress poll:

```bash
curl -X POST http://localhost:8000/live-runs -H 'Content-Type: application/json' -d '{"oracle":"K562","seed":999}'
curl http://localhost:8000/live-runs/<run_id>
```

For a deployed frontend, configure `VITE_ORACLE_API_URL` to the public API base URL at build time, and set `CORS_ORIGINS` on the API to the frontend origin. Run the API on a persistent Python service with enough memory for the H5AD files:

```bash
pip install -r backend/requirements.txt
CELL_DATA_DIR=/srv/cellscope-data uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}
```

The export locations default to `public/gene_predictions.json` and `public/ml_core_results.json`. `GENE_PREDICTIONS_PATH` and `ML_RESULTS_PATH` can override those paths.
