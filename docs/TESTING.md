# TraceLens testing report

Date: 13 December 2026  
Environment: Windows 11, Python 3.12.10, Node 24.18.0, Chromium (Freebuff preview)

## 1. Automated backend tests

Command:

```bash
cd backend
python -m pytest -q
```

Result: **39 passed, 0 failed** (about 17–32 s depending on the run).

Coverage areas:

| Area | Tests |
| --- | --- |
| Health and versioned health | `test_health`, `test_versioned_health` |
| System configuration and secret exposure | `test_system_config_exposes_no_secrets` |
| Sample dataset schema and quality | `test_sample_dataset_schema_and_quality` |
| Valid CSV upload | `test_upload_valid_csv` |
| Wrong extension, empty file, header-only file, binary file | `test_reject_*` |
| Duplicate headers | `test_reject_duplicate_headers`, `test_csv_requires_unique_headers` |
| Missing values, duplicates, invalid numeric cells | `test_missing_values_and_duplicates_are_reported` |
| Dataset deletion and 404 handling | `test_delete_dataset`, `test_missing_dataset_returns_404` |
| Detection run and explainable findings | `test_detection_run_creates_explainable_findings` |
| Finding detail and evidence shape | `test_finding_detail_contains_evidence` |
| Threshold changes | `test_threshold_changes_result` |
| Detection without numeric features | `test_detection_requires_numeric_features` |
| Pagination and filters | `test_findings_pagination_and_filters` |
| Overview metric consistency | `test_overview_metrics_match_records` |
| Correlation criteria and label exclusion | `test_related_findings_explains_criteria` |
| Timeline ordering | `test_timeline_is_ordered` |
| PDF and CSV reports | `test_report_pdf_and_csv` |
| Formula injection neutralisation | `test_formula_injection_is_neutralised`, `test_formula_sanitizer` |
| Experiment metrics and label requirement | `test_experiment_metrics_are_computed`, `test_experiment_requires_labels` |
| Investigation lifecycle | `test_investigation_lifecycle` |
| Escalation resolution requirement | `test_escalation_requires_resolution` |
| Investigation PDF | `test_investigation_report_pdf` |
| Audit feed | `test_audit_feed_records_actions` |
| OpenAPI route coverage | `test_openapi_documents_key_routes` |
| Detector maths and reproducibility | `test_robust_stats_uses_median_and_mad`, `test_severity_increases_with_score`, `test_detection_is_reproducible` |
| Small/empty feature sets and imputation | `test_detection_rejects_small_and_empty_feature_sets`, `test_missing_values_are_imputed` |
| CSV size and row limits | `test_csv_row_limit`, `test_csv_size_limit` |

## 2. API smoke test

Command:

```bash
python scripts/smoke_test.py http://127.0.0.1:8000
```

Result: **17/17 checks passed** against the running application and its SQLite database.

Checks: health, demo dataset, detection, finding list, evidence, recommended steps, correlation criteria, investigation creation, note, escalation, escalation resolution, finding PDF, run PDF, findings CSV, experiment, experiment PDF, overview totals.

## 3. Frontend build

Command:

```bash
cd frontend
npm run build
```

Result: **pass**. TypeScript project build and Vite production build complete. Output:

- `dist/index.html` — 1.08 kB
- `dist/assets/index-*.css` — 37.96 kB (7.04 kB gzip)
- `dist/assets/index-*.js` — 793.71 kB (215.47 kB gzip)

Vite warns that the main chunk is larger than 500 kB. This is a warning, not a failure. Recharts and the icon set dominate the bundle.

## 4. Browser workflows exercised

The real application was opened in Chromium at `http://127.0.0.1:8000` and these flows were completed:

| # | Workflow | Result |
| --- | --- | --- |
| 1 | Landing page loads with product, problem, workflow, architecture and demo sections | Pass |
| 2 | Overview renders persisted metrics, charts and recent activity | Pass |
| 3 | Data Lab shows schema, mapping, preview and quality | Pass |
| 4 | Detection run starts from the UI and returns real findings | Pass |
| 5 | Finding detail shows evidence, source record, related findings and timeline | Pass |
| 6 | Investigation is created from the finding workspace | Pass |
| 7 | Analyst note is added and appears in the case | Pass |
| 8 | Finding is escalated; escalation appears in the queue | Pass |
| 9 | Escalation is resolved with a resolution note; finding becomes resolved | Pass |
| 10 | Experiment runs and a second experiment is compared side by side | Pass |
| 11 | Reports page lists runs and experiments with PDF/CSV links | Pass |
| 12 | Settings shows health, limits, models, limitations and audit trail | Pass |
| 13 | PDF downloads return valid `%PDF` files | Pass (API smoke) |
| 14 | Browser console has no errors during the exercised flows | Pass |

## 5. Performance observations

Measured on the development machine, not a production benchmark:

| Operation | Observation |
| --- | --- |
| Demo dataset generation and parse | 960 rows, 10 columns, completes in well under a second |
| Detection run | 960 records × 4 features, 200 trees: **294 ms** total in the UI (Isolation Forest 266 ms, baseline under 1 ms) |
| Finding PDF | about **7.5 kB** for a finding with evidence and investigation history |
| API health | immediate response |
| Frontend production bundle | 215 kB gzip JavaScript, 7 kB gzip CSS |

No large-dataset benchmark (for example 20,000 rows) was run. The configured limit is 20,000 rows and 8 MB per upload.

## 6. Security checks performed

- Upload extension, size, row, column and duplicate-header checks (automated).
- Binary and empty file rejection (automated).
- Formula injection neutralisation in CSV exports (automated).
- Parameterized SQLAlchemy queries throughout.
- No secrets in the repository; `.env` is ignored and `.env.example` contains placeholders only.
- Generic 500 response with server-side logging; no stack trace in the response.
- Security headers and CORS configuration are applied by middleware.

`npm audit --omit=dev` reports **0 vulnerabilities** after `react-router-dom` was upgraded to 7.18.7. `pip check` reports no broken requirements. Full notes are in [SECURITY.md](SECURITY.md).

## 7. Not tested / known gaps

- **No Playwright test suite.** Browser workflows were exercised manually through the preview browser and the API smoke script. The repository does not contain automated browser tests.
- **Mobile layout not visually verified.** The preview browser could not be set below a 1280 px CSS viewport in this session. Responsive classes are implemented (sidebar drawer below `lg`, stacked grids, scrollable tables), but a real phone or a Playwright viewport test should confirm them.
- **No load test.** Concurrency, cold starts and multi-instance behaviour were not measured.
- **No public deployment test.** The application was verified locally only. See [DEPLOYMENT.md](DEPLOYMENT.md) and the submission checklist.
- **No malware scan** of uploaded files. Only CSV text parsing is allowed.
- **No authentication tests**, because authentication is not implemented in this build.

These gaps are stated so the submission does not claim more than was verified.
