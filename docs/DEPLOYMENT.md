# TraceLens deployment guide

## 1. Requirements

- A container host (Render, Railway, Fly.io, Azure Container Apps, AWS ECS, a VPS, or any Docker runtime).
- A **persistent disk** for SQLite, or a Postgres database.
- HTTPS at the edge (most hosts provide it).
- Environment variables from [`.env.example`](../.env.example).

The image builds the React SPA and serves it from FastAPI on one origin. No separate frontend host is required.

## 2. Build and run with Docker

```bash
docker build -t tracelens .
docker run --rm -p 8000:8000 \
  -v tracelens-data:/data \
  -e TRACELENS_ENV=production \
  -e TRACELENS_DATABASE_URL=sqlite:////data/tracelens.db \
  tracelens
```

Open <http://127.0.0.1:8000>. The health endpoint is `/api/health`.

The image sets `TRACELENS_FRONTEND_DIST=/app/frontend/dist` and creates `/data` for the database.

## 3. Postgres

Set:

```bash
TRACELENS_DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME
```

The application normalises `postgres://` and `postgresql://` to the `psycopg` driver. Tables are created on startup. No migration tool is required for the hackathon schema, but a production deployment should add Alembic before changing models.

## 4. Render blueprint

`render.yaml` defines a Docker web service with a 1 GB disk mounted at `/data` and a health check at `/api/health`.

Steps:

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository.
3. Set `TRACELENS_DATABASE_URL` to `sqlite:////data/tracelens.db` (with the disk) **or** to a Postgres URL.
4. Set `TRACELENS_CORS_ORIGINS` to the public HTTPS origin, for example `https://tracelens.onrender.com`.
5. Deploy and wait for the health check to pass.
6. Run the smoke test against the public URL:

```bash
python scripts/smoke_test.py https://YOUR-PUBLIC-URL
```

7. Refresh the browser after a restart and confirm that the dataset, run, finding and investigation still exist. This is the persistence check.

> Render free web services may not support persistent disks. If the disk is unavailable on your plan, use Postgres. Do not rely on the container filesystem.

## 5. Other hosts

| Host | Notes |
| --- | --- |
| Railway | Deploy the Dockerfile, attach a volume at `/data`, set the database URL. |
| Fly.io | `fly launch`, attach a volume at `/data`, set `TRACELENS_DATABASE_URL=sqlite:////data/tracelens.db`. |
| Azure Container Apps / ECS | Mount a volume or use Postgres. |
| VPS with Docker | Use a bind mount for `/data` and a reverse proxy with TLS. |

## 6. Why not Vercel for the backend

Vercel is excellent for the static frontend, but this backend uses pandas, NumPy, scikit-learn, SciPy and ReportLab. The unzipped Python bundle is likely to exceed the serverless function size limit, and Vercel's filesystem is ephemeral, so SQLite would lose data on cold starts. A Vercel deployment would need a separate container host or a managed Postgres plus a smaller runtime. The included Docker image avoids both problems.

If you host the frontend separately, set `VITE_API_BASE` at build time to the API origin and add that origin to `TRACELENS_CORS_ORIGINS`.

## 7. Production checklist

- [ ] `TRACELENS_ENV=production`
- [ ] `TRACELENS_DATABASE_URL` points to a persistent disk or Postgres
- [ ] `TRACELENS_CORS_ORIGINS` contains only the real public origin
- [ ] HTTPS is enabled
- [ ] `/api/health` returns `{"status":"ok","database":"ok"}`
- [ ] Demo dataset loads
- [ ] Detection run completes
- [ ] Finding PDF downloads
- [ ] Investigation and escalation persist
- [ ] Restart the service and confirm the data is still present
- [ ] `python scripts/smoke_test.py https://PUBLIC-URL` passes
- [ ] No `.env` or database file is committed

## 4.1 GitHub Actions deploy hook

`.github/workflows/backend-render.yml` triggers a Render deploy hook on pushes that change backend files, Dockerfile, or `render.yaml`. It also runs when started manually.

Set these in GitHub:

- Secret `RENDER_DEPLOY_HOOK_URL`: the deploy hook URL from the Render service.
- Variable `RENDER_API_URL`: the public API origin, for example `https://tracelens.onrender.com`.

The workflow calls the hook and then checks `/api/health` for up to five minutes. If the secret is missing, the workflow fails with a clear message.

## 8. Current status

The frontend is live on GitHub Pages. The backend still needs a container host. The Dockerfile, Render blueprint, GitHub Actions deploy hook, and smoke test are ready. Create the Render service, add the deploy hook secret and API URL variable, then set `VITE_API_BASE` and rebuild Pages.
