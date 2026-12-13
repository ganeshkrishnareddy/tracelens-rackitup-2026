# TraceLens

**Don't just detect an anomaly. Show the evidence, explain the risk and guide the investigation.**

TraceLens is an explainable anomaly detection and investigation platform built for **Rack It Up 2026 — Challenge 02: Find the Anomaly** by **Team Provision**.

It turns telemetry into evidence-backed findings: an Isolation Forest scores the records, a robust statistical baseline provides an interpretable comparison, and every flagged record carries the feature values that made it stand out. Analysts can then open an investigation, add notes, escalate, and download a report generated from the persisted records.

![TraceLens overview](docs/screenshots/02-overview.png)

---

## Why TraceLens is different

| Typical anomaly tool | TraceLens |
| --- | --- |
| A ranked list of scores | Every finding shows observed value, baseline median, robust z-score, percentile and direction |
| One opaque model | Isolation Forest **and** a robust z-score baseline, compared on the same records |
| Detection separated from response | Investigation, notes, escalation and audit history in the same workspace |
| "Accuracy" without labels | Supervised metrics appear only when a ground-truth label column exists, and are labelled as such |
| Results that cannot be reproduced | Seed, contamination, threshold, feature list and run time are stored with every run |
| Reports that invent context | PDF and CSV reports contain only persisted data, plus a methodology and limitations section |

Anomaly scores are **relative scores between 0 and 1**. They are not probabilities. A finding is a hypothesis supported by evidence, not proof of compromise.

---

## Product areas

1. **Overview** — records processed, findings, severity mix, detection rate, investigation status, trend, method comparison and recent activity. All values come from the database.
2. **Data Lab** — CSV upload, schema detection, timestamp recognition, numeric/categorical classification, missing values, duplicates, invalid records, quality score, preview, label mapping, deletion and CSV export.
3. **Detection** — configurable Isolation Forest run with contamination, score threshold, tree count, random seed, baseline z limit and feature selection. Stores the configuration and creates explainable findings.
4. **Findings** — filterable list with severity, score, top evidence, event time and status.
5. **Investigation workspace** — evidence table, source record, detection context, related findings, timeline, analyst notes, status controls, escalation and PDF reports.
6. **Investigations** — analyst case queue with status, priority, assignee, note count and escalation state.
7. **Escalations** — controlled queue with review, resolution, close, reopen and audit history.
8. **Reports** — detection summary PDF, finding PDF, investigation PDF, experiment PDF, findings CSV, records CSV and experiments CSV.
9. **Experiments** — reproducible evaluation with precision, recall, F1, false positive rate, confusion matrix, processing time and side-by-side comparison.
10. **Settings** — runtime limits, models, score meaning, access model, limitations and the audit trail.

The public landing page explains the problem, product, workflow, architecture and stack. It does not require registration.

---

## Demonstration data

The demo dataset is **synthetic and clearly labelled** in every view. It is generated with a fixed seed (`42`): 900 normal events and 60 injected anomalies over seven days.

- Download: [`sample_data/tracelens-demo-telemetry.csv`](sample_data/tracelens-demo-telemetry.csv)
- Or use **Data Lab → Load demo dataset** in the app.
- The `label` column is used **only** by Experiments. Detection never reads it. Correlation also excludes it.

Anomaly patterns: large outbound transfer, password-guessing burst, and sustained high CPU with a long-running process.

---

## Architecture

```mermaid
flowchart LR
  U[Analyst] --> R[React + TypeScript SPA]
  R -->|REST /api/v1| A[FastAPI]
  A --> V[CSV validation and quality checks]
  V --> F[Feature extraction]
  F --> D[Detection engine]
  D --> IF[Isolation Forest]
  D --> SB[Robust z-score baseline]
  IF --> E[Feature-level explanation]
  SB --> E
  E --> DB[(SQLite or Postgres)]
  DB --> I[Investigation workspace]
  I --> ES[Escalation queue]
  DB --> RP[PDF and CSV reports]
  DB --> EX[Experiments]
```

The browser renders results only. Parsing, feature extraction, scoring, explanation, persistence and report generation run in the FastAPI service. See [ARCHITECTURE.md](ARCHITECTURE.md) for the data model and request flows.

### Technology

| Layer | Choice |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Recharts, lucide-react |
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 |
| Detection | scikit-learn Isolation Forest, NumPy robust statistics |
| Data | pandas, NumPy |
| Database | SQLite by default; Postgres-ready via `TRACELENS_DATABASE_URL` |
| Reports | ReportLab (PDF), CSV exports |
| Tests | pytest, httpx/TestClient, API smoke script |
| Deployment | Docker, Render blueprint, any container host with a persistent disk or Postgres |

---

## Quick start

### 1. Backend

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r backend/requirements-dev.txt
cd backend
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

API docs: <http://127.0.0.1:8000/api/docs>  
Health: <http://127.0.0.1:8000/api/health>

### 2. Frontend (development)

```bash
cd frontend
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. Vite proxies `/api` to port 8000.

### 3. Single-service production build

```bash
cd frontend && npm run build
cd ../backend && uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open <http://127.0.0.1:8000>. FastAPI serves the built SPA and the API from one origin.

### 4. Docker

```bash
docker build -t tracelens .
docker run --rm -p 8000:8000 -v tracelens-data:/data tracelens
```

---

## Environment variables

Copy [`.env.example`](.env.example) and adjust. No secret is required for the demo.

| Variable | Default | Purpose |
| --- | --- | --- |
| `TRACELENS_DATABASE_URL` | `sqlite:///backend/tracelens.db` | SQLAlchemy URL. Use `postgresql://...` for a managed database. |
| `TRACELENS_CORS_ORIGINS` | localhost origins | Comma-separated allowed browser origins. |
| `TRACELENS_ENV` | `development` | Environment label shown in Settings. |
| `TRACELENS_MAX_UPLOAD_MB` | `8` | Upload size limit. |
| `TRACELENS_MAX_ROWS` | `20000` | Row limit per dataset. |
| `TRACELENS_MAX_COLUMNS` | `64` | Column limit per dataset. |
| `TRACELENS_RATE_LIMIT_PER_MINUTE` | `120` | Write requests per IP per minute (per instance). |
| `TRACELENS_FRONTEND_DIST` | `frontend/dist` | Built SPA directory. |
| `VITE_API_BASE` | empty | Optional API origin for a separately hosted frontend. |

---

## API overview

Base path: `/api/v1`. OpenAPI: `/api/openapi.json`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Service and database health |
| GET | `/system` | Limits, models and transparency notes |
| GET | `/datasets` | List datasets |
| POST | `/datasets/upload` | Upload and validate a CSV |
| POST | `/datasets/sample` | Create the reproducible demo dataset |
| GET | `/datasets/{id}` | Schema, quality and preview |
| GET | `/datasets/{id}/rows` | Paginated records with search |
| PATCH | `/datasets/{id}/labels` | Map the ground-truth label column |
| DELETE | `/datasets/{id}` | Delete a dataset and its dependants |
| GET | `/datasets/{id}/export.csv` | Formula-safe record export |
| GET | `/datasets/sample/download.csv` | Download the demo CSV |
| POST | `/detection/runs` | Run detection and persist findings |
| GET | `/detection/runs` | Run history |
| GET | `/detection/runs/{id}` | Run detail and method comparison |
| GET | `/findings` | Filter and paginate findings |
| GET | `/findings/{id}` | Evidence, record, run and investigation context |
| GET | `/findings/{id}/related` | Defensible correlation with criteria |
| GET | `/findings/{id}/timeline` | Event, case and audit timeline |
| PATCH | `/findings/{id}/status` | Status control with consistency checks |
| GET/POST | `/investigations` | List or create investigations |
| GET/PATCH | `/investigations/{id}` | Case detail and state transitions |
| POST | `/investigations/{id}/notes` | Add an analyst note |
| POST | `/investigations/{id}/escalate` | Create an escalation |
| GET | `/escalations` | Escalation queue |
| PATCH | `/escalations/{id}` | Review, resolve, close or reopen |
| POST | `/experiments` | Run a reproducible evaluation |
| GET | `/experiments` | Experiment history |
| GET | `/reports/...` | PDF and CSV downloads |
| GET | `/overview` | Dashboard metrics |
| GET | `/audit` | Audit feed |

---

## Detection methodology

1. **Validation** — the CSV is parsed with size, row, column and header checks. Numeric cells that cannot be parsed become empty and are counted as invalid.
2. **Features** — numeric columns are selected (or chosen by the analyst), median-imputed and standardized.
3. **Isolation Forest** — `n_estimators`, `contamination` and `random_state` are configurable. The negative path-length score is min-max scaled to `[0, 1]`.
4. **Statistical baseline** — for each feature, `z = (x - median) / (1.4826 × MAD)`. A record is flagged when the largest absolute z exceeds the configured limit.
5. **Threshold** — a record becomes a finding when its relative score is at or above the configured threshold. Severity comes from score bands above the threshold.
6. **Explanation** — the top deviating features are stored with observed value, baseline median, robust z-score, percentile and direction.
7. **Persistence** — the run configuration, summary, findings and evidence are written to the database.

**Score meaning:** relative anomaly score, not a probability. **Correlation:** two findings are related only when they share an exact categorical value (excluding the label) and fall inside the chosen time window. Shared timing alone is not enough, and correlation does not prove a common cause.

---

## Testing

```bash
cd backend && python -m pytest -q
python scripts/smoke_test.py http://127.0.0.1:8000
cd frontend && npm run build
```

Current results are recorded in [docs/TESTING.md](docs/TESTING.md): **39 backend tests pass**, **17/17 API smoke checks pass**, and the production frontend build succeeds. The browser workflows were exercised manually against the running app. A Playwright suite is not included.

---

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). The included `Dockerfile` builds the SPA and serves it from FastAPI. Use a persistent disk for SQLite or set `TRACELENS_DATABASE_URL` to Postgres. `render.yaml` is a starting blueprint.

> **Important:** SQLite needs a persistent disk. Do not deploy this app to a platform with an ephemeral filesystem and expect data to survive a restart. The Settings page states this limitation.

---

## Security

See [docs/SECURITY.md](docs/SECURITY.md). Controls include upload limits, CSV-only parsing, unique-header checks, parameterized SQL, formula-safe CSV exports, security headers, CORS restrictions, a per-instance write rate limit and generic production error responses.

**Known limitations:** no authentication (guided demo), in-memory rate limiting, no malware scanning, and no encryption at rest beyond the hosting platform. Do not upload private production telemetry.

---

## Repository layout

```
backend/
  app/
    routers/        API endpoints
    services/       ingestion, detection, evaluation, correlation, reports
    models.py       SQLAlchemy models
    schemas.py      Pydantic request/response schemas
    main.py         FastAPI app and SPA serving
  tests/            pytest suite
frontend/
  src/
    pages/          Landing and eight application areas
    components/     UI kit, charts, layout, toasts
    context/        dataset selection and system state
scripts/
  smoke_test.py     end-to-end API smoke test
docs/               architecture, testing, deployment, security, demo, screenshots
sample_data/        reproducible demo telemetry
```

---

## Submission materials

- **Presentation:** [TraceLens-RackItUp2026.pptx](docs/deck/TraceLens-RackItUp2026.pptx) · [PDF version](docs/deck/TraceLens-RackItUp2026.pdf) (seven slides; the official template was not provided)
- **Demo video:** [docs/demo/TraceLens-Demo.mp4](docs/demo/TraceLens-Demo.mp4) (1:48, 1280×800). The same file is embedded on the public landing page at `/demo/TraceLens-Demo.mp4`.
- **Screenshots:** [docs/screenshots/](docs/screenshots/)
- **Demo script:** [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)
- **Submission checklist:** [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md)
- **Public repository:** https://github.com/ganeshkrishnareddy/tracelens-rackitup-2026
- **Live front end:** https://ganeshkrishnareddy.github.io/tracelens-rackitup-2026/ (GitHub Pages, static build)
- **Backend:** deploy the FastAPI service from `render.yaml`, `Dockerfile`, or the GitHub Actions deploy hook in `.github/workflows/backend-render.yml`; set `VITE_API_BASE` to that URL and rebuild Pages for full data features. Pages is static only, so the FastAPI backend cannot run there.
- **Uploaded video:** included in the repository and embedded on the public site.

---

## Team and challenge

- **Product:** TraceLens
- **Team:** Provision
- **Team lead:** pganeshkrishnareddy
- **Competition:** Rack It Up 2026 — 48-hour online hackathon
- **Challenge:** 02 — Find the Anomaly

## License

[MIT](LICENSE)
