# TraceLens architecture

## 1. System context

```mermaid
flowchart TB
  subgraph Browser
    L[Landing page]
    SPA[React application]
  end
  subgraph Server
    API[FastAPI /api/v1]
    ING[CSV ingestion and quality]
    FEAT[Feature extraction]
    DET[Detection engine]
    EXP[Explanation]
    REP[Report builder]
    DB[(SQLite or Postgres)]
  end
  L --> SPA
  SPA -->|JSON over HTTPS| API
  API --> ING
  ING --> FEAT
  FEAT --> DET
  DET --> EXP
  EXP --> DB
  API --> DB
  API --> REP
  REP --> DB
```

The frontend is a static single-page application. It has no detection logic and no fabricated metrics. Every number shown in the application comes from an API response that was computed from persisted records.

## 2. Components

### Frontend (`frontend/src`)

| Area | Responsibility |
| --- | --- |
| `pages/Landing.tsx` | Public product page: problem, product, workflow, architecture, demo, stack |
| `pages/Overview.tsx` | Dashboard metrics, trend, severity, method comparison, recent activity |
| `pages/DataLab.tsx` | Upload, dataset list, schema, preview, quality, label mapping, deletion |
| `pages/Detection.tsx` | Run configuration, execution, run history, score distribution, agreement |
| `pages/Findings.tsx` | Filterable, paginated finding list |
| `pages/FindingDetail.tsx` | Evidence, source record, related findings, timeline, investigation, notes, escalation |
| `pages/Investigations.tsx` | Case queue |
| `pages/Escalations.tsx` | Escalation queue and state controls |
| `pages/Reports.tsx` | PDF and CSV downloads |
| `pages/Experiments.tsx` | Evaluation configuration, metrics, comparison |
| `pages/Settings.tsx` | Runtime, limits, models, limitations, audit |
| `context/AppContext.tsx` | Dataset list, selected dataset, health and system state |
| `components/ui.tsx` | Buttons, cards, badges, modals, tooltips, empty/error/loading states |
| `components/Charts.tsx` | Recharts wrappers with a consistent palette |
| `components/Layout.tsx` | Sidebar, mobile drawer, top bar, dataset selector |

### Backend (`backend/app`)

| Module | Responsibility |
| --- | --- |
| `main.py` | App factory, CORS, security headers, rate limit, SPA fallback, error handler |
| `config.py` | Environment configuration with safe defaults |
| `db.py` | Engine, session factory, schema initialisation |
| `models.py` | Dataset, DetectionRun, Finding, Investigation, Note, Escalation, AuditEvent, Experiment |
| `schemas.py` | Pydantic request and response schemas |
| `security.py` | Security headers and in-memory write rate limiter |
| `routers/datasets.py` | Upload, sample generation, inspection, rows, labels, deletion, export |
| `routers/detection.py` | Run execution, history, comparison |
| `routers/findings.py` | List, detail, related, timeline, status |
| `routers/investigations.py` | Case lifecycle, notes, escalation |
| `routers/escalations.py` | Queue and transitions |
| `routers/experiments.py` | Supervised evaluation |
| `routers/reports.py` | PDF and CSV responses |
| `routers/overview.py` | Dashboard aggregation |
| `routers/system.py` | Health, system info, audit |
| `services/csv_ingest.py` | Safe parsing, type detection, quality, formula sanitisation |
| `services/sample_data.py` | Reproducible synthetic telemetry |
| `services/detector.py` | Isolation Forest, robust baseline, severity, evidence, recommendations |
| `services/evaluator.py` | Precision, recall, F1, FPR, confusion matrix |
| `services/correlation.py` | Shared-field and time-window correlation |
| `services/reports.py` | ReportLab PDFs and CSV exports |

## 3. Data model

```mermaid
erDiagram
  DATASET ||--o{ DETECTION_RUN : has
  DATASET ||--o{ FINDING : contains
  DETECTION_RUN ||--o{ FINDING : produces
  FINDING ||--o| INVESTIGATION : may_have
  INVESTIGATION ||--o{ INVESTIGATION_NOTE : has
  INVESTIGATION ||--o{ ESCALATION : has
  DATASET ||--o{ EXPERIMENT : evaluated_by
  AUDIT_EVENT }o--|| DATASET : references
```

- **Dataset** stores parsed rows, column metadata, quality summary, numeric features, timestamp field, label field and source (`upload` or `sample`).
- **DetectionRun** stores the full configuration, summary, timing and status.
- **Finding** stores the record index, event time, severity, relative score, baseline score, evidence list and source record.
- **Investigation** is one-to-one with a finding. It stores title, summary, assignee, priority, status and resolution.
- **InvestigationNote** stores author, content and time.
- **Escalation** stores priority, summary, status and resolution.
- **AuditEvent** records entity, action, actor, detail and time.
- **Experiment** stores the label mapping, configuration and supervised metrics.

JSON columns keep the schema portable between SQLite and Postgres. All queries use SQLAlchemy parameters.

## 4. Request flows

### Upload and inspect

1. `POST /api/v1/datasets/upload` reads at most `MAX_UPLOAD_MB + 1` bytes.
2. The parser validates the raw header before pandas can rename duplicates.
3. Types are inferred from values: numeric (≥80% parse), timestamp (≥90% parse) or categorical.
4. Rows are converted, invalid numeric cells become empty and are counted.
5. Quality metrics and warnings are computed.
6. The dataset is persisted and returned with a preview.

### Detect

1. `POST /api/v1/detection/runs` loads the dataset and validates the configuration.
2. Numeric features are median-imputed and standardized.
3. Isolation Forest is fitted with the configured seed and contamination.
4. Scores are min-max scaled to `[0, 1]`.
5. Robust z-scores are computed for every feature.
6. Records at or above the threshold become findings with severity and evidence.
7. The run and findings are committed in one transaction. At most 2,000 findings are stored per run; the summary records any truncation.

### Investigate and escalate

1. `POST /investigations` creates a case and sets the finding to `investigating`.
2. Notes are appended and audited.
3. `POST /investigations/{id}/escalate` creates an escalation and sets both records to `escalated`.
4. `PATCH /escalations/{id}` enforces allowed transitions. Resolving or closing requires a resolution note and sets the case and finding to `resolved`.
5. Reopening an escalation returns the case and finding to `escalated`.

### Report

Reports are built on demand from the database. They include dataset source, configuration, evidence, investigation history, methodology and limitations. No report value is generated by the frontend.

## 5. Detection design decisions

- **Two methods, one view.** Isolation Forest captures multivariate isolation; the robust baseline captures single-feature deviation. Agreement is shown explicitly.
- **Relative scores.** Min-max scaling makes the score easy to compare inside a run. It is not calibrated and is never called a probability.
- **Evidence from robust statistics.** Median and MAD are resistant to the very outliers being detected, so the explanation is not dominated by the anomaly itself.
- **Configurable threshold.** The threshold controls which scores become findings. Contamination controls the model's assumed outlier fraction. Both are stored.
- **Deterministic.** The random seed is stored and reused. Repeating a run with the same data and configuration gives the same scores.
- **Label isolation.** Detection and correlation never read the label column. Labels are used only by Experiments, after detection.

## 6. Deployment topology

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| H[Container: FastAPI + static SPA]
  H -->|SQLAlchemy| D[(Persistent disk SQLite or Postgres)]
  H -->|ReportLab| P[PDF stream]
```

One container serves both the SPA and the API. This avoids CORS and keeps deployment simple. SQLite is the default for a single instance with a persistent disk. For multiple instances or ephemeral hosting, set `TRACELENS_DATABASE_URL` to Postgres.

## 7. Trade-offs and limits

- SQLite is simple and reliable for a single instance, but it is not a multi-writer database.
- The rate limiter is in memory, so each instance has its own counter.
- Detection runs synchronously. A production version would use a job queue for very large datasets.
- The dataset is stored as JSON rows. This keeps the demo portable but is not a columnar store for millions of records.
- There is no authentication in the hackathon build. The app is a guided demonstration, not a multi-tenant service.
- Correlation is deliberately conservative. It reports shared values and time distance, not causality.
