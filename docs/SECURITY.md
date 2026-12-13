# TraceLens security notes

## Controls implemented

| Control | Implementation |
| --- | --- |
| Upload size limit | `TRACELENS_MAX_UPLOAD_MB` (8 MB default); the API reads at most limit + 1 byte |
| File type restriction | `.csv` / `.txt` extension; binary content rejected; CSV parsed as text |
| Row and column limits | 20,000 rows and 64 columns by default |
| Header validation | Empty, duplicate (case-insensitive) and overlong headers rejected before pandas parsing |
| Safe parsing | `pandas.read_csv` with `dtype=str`, no code execution, no formula evaluation |
| Formula injection | CSV exports prefix cells that start with `=`, `+`, `-`, `@`, tab or carriage return with a single quote |
| Path traversal | The SPA fallback resolves the requested path and rejects anything outside the build directory |
| SQL injection | SQLAlchemy ORM and parameterized expressions; no string-built SQL |
| Request validation | Pydantic v2 schemas with length, range and enum constraints |
| Error handling | Generic 500 response; the exception is logged server-side without a stack trace to the client |
| Security headers | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` |
| CORS | Explicit origin list from `TRACELENS_CORS_ORIGINS`; credentials disabled |
| Rate limiting | In-memory per-IP limit on write methods (120/min default) |
| Secrets | No secret is required for the demo; `.env` is ignored; `.env.example` has placeholders only |
| Logging | Structured application logs; uploaded row content is not logged |
| Audit | Dataset, run, investigation, note, escalation and experiment actions are recorded with actor and time |

## Dependency review

Run locally:

```bash
cd backend && python -m pip check
cd frontend && npm audit --omit=dev
```

Results from the build session are recorded below. Re-run them before publishing.

- `pip check`: no broken requirements reported.
- `npm audit --omit=dev`: **0 vulnerabilities** after upgrading `react-router-dom` to 7.18.7. The earlier 6.x advisory (ReDoS in `matchPath`) was removed and the app was rebuilt and re-checked.

## Known limitations

1. **No authentication or authorisation.** The app runs in guided demonstration mode. Anyone with the URL can read and change data. Do not upload private production telemetry.
2. **In-memory rate limiting.** Counters are per process. A multi-instance deployment needs a shared limiter (for example Redis).
3. **No malware scanning.** Only CSV text is accepted, but uploaded content is not scanned by an antivirus engine.
4. **No encryption at rest** beyond what the hosting platform provides. Use a managed database with encryption for real data.
5. **No CSRF token.** The API is JSON-only and CORS is restricted, but a production multi-user build should add authentication and CSRF protection.
6. **No tenant isolation.** All datasets are visible to all users.
7. **SQLite concurrency.** A single writer is appropriate for the demo; use Postgres for concurrent production use.
8. **No formal penetration test.** The controls above were implemented and tested at the API level, but no external security audit was performed.

## Data handling

- The demo dataset is synthetic and generated with a fixed seed.
- Uploaded files are stored as parsed JSON rows in the database.
- Deleting a dataset removes its runs, findings, investigations, notes and escalations through ORM cascades.
- Reports are generated on demand and are not stored on disk.
- The application does not call external services, does not use threat intelligence and does not send telemetry anywhere.
