# TraceLens submission checklist

Updated: 13 December 2026

## Mandatory Unstop deliverables

| # | Deliverable | Status | Notes |
| --- | --- | --- | --- |
| 1 | Public live application URL | **Front end live on GitHub Pages** | https://ganeshkrishnareddy.github.io/tracelens-rackitup-2026/ hosts the built React app. The FastAPI engine needs a separate API host; see the hosting notes below. |
| 2 | Public GitHub repository | **Done** | https://github.com/ganeshkrishnareddy/tracelens-rackitup-2026 (public, `main`, three commits). |
| 3 | Demo video, maximum 3 minutes | **Included in repository, website, and Google Drive** | `docs/demo/TraceLens-Demo.mp4` (1:48, 1280×800). Embedded on the public landing page at `/demo/TraceLens-Demo.mp4`. Google Drive link: https://drive.google.com/file/d/1AEC2Og5d0KnvHWz_0si4wF9KW1jXhRfu/view?usp=sharing |
| 4 | Official PPTX + PDF | **Generated, template pending** | `docs/deck/TraceLens-RackItUp2026.pptx` and `.pdf` contain the seven required slides. The official `rackitup-2026-ppt-template.pptx` was not present, so the deck uses a custom design. Replace it with the official template before upload if the template is available. |

## Product verification

- [x] Landing page with problem, product, workflow, architecture, demo and stack
- [x] Overview metrics from persisted data
- [x] CSV upload, schema detection, quality checks and preview
- [x] Reproducible demo dataset
- [x] Isolation Forest detection with configurable threshold, contamination, trees and seed
- [x] Robust statistical baseline and comparison
- [x] Feature-level evidence on every finding
- [x] Finding detail with source record, related findings and timeline
- [x] Investigation creation, notes, status and resolution
- [x] Escalation queue with audit history
- [x] PDF reports and CSV exports
- [x] Experiments with precision, recall, F1, FPR, confusion matrix and comparison
- [x] Settings with limits, models, limitations and audit
- [x] Health endpoint
- [x] 39 backend tests pass
- [x] 17/17 API smoke checks pass
- [x] Frontend production build passes
- [x] No browser console errors in the exercised flows

## Repository hygiene

- [x] `.gitignore` excludes databases, `.env`, `node_modules` and build output
- [x] `.env.example` contains placeholders only
- [x] No credentials in source
- [x] README with setup, API, testing and deployment
- [x] Architecture document and diagram
- [x] Testing report
- [x] Security notes
- [x] License
- [x] CI workflow
- [x] Dockerfile and Render blueprint
- [x] Sample dataset
- [x] Git repository initialised and committed
- [x] Public repository created and pushed

## Deployment verification (after hosting)

- [x] Public HTTPS URL opens
- [x] `/api/health` returns `ok` (https://tracelens-rackitup-api.onrender.com/api/health)
- [ ] Demo dataset loads
- [ ] Detection run completes
- [ ] Finding evidence is visible
- [ ] Investigation and note persist
- [ ] Escalation resolves
- [ ] PDF downloads
- [ ] Data survives a service restart
- [ ] `python scripts/smoke_test.py https://PUBLIC-URL` passes
- [x] CORS origin matches the public URL

## Presentation

- [x] Seven main slides filled
- [x] Real screenshots included
- [x] Export PPTX and PDF
- [x] Inspect the exported PDF visually
- [x] Keep the deck at 10 slides or fewer
- [ ] Use the official Rack It Up template (file not provided)
- [x] Add the GitHub URL to slide 4
- [ ] Add the live URL and uploaded video link to slide 4
- [ ] Remove any template instruction slide (no template used)

## Final link check

- [ ] Live URL opens in a fresh incognito window
- [x] GitHub repository is public
- [x] Demo video is viewable with the link (embedded + Google Drive)
- [ ] PPTX and PDF open
- [ ] All Unstop fields are complete

## Hosting status (updated 13 December 2026)

GitHub Pages is enabled for this repository. The workflow
`.github/workflows/pages.yml` builds the front end and deploys it. The site is:

`https://ganeshkrishnareddy.github.io/tracelens-rackitup-2026/`

The FastAPI backend is live at:

`https://tracelens-rackitup-api.onrender.com`

It uses a free Render Postgres database. `VITE_API_BASE` is set to the backend origin, so the Pages build calls the live API.

What Pages can and cannot do:

- Pages serves the built React app as static files. That part works.
- Pages cannot run the FastAPI detection engine. It only serves files.
- So the app needs an API host that keeps data. Vercel was blocked for this
  account. Railway, Render or Fly also work.
- Until an API host is ready, the front end will show a "cannot reach the
  API" message and the demo will not run. The page itself loads.

To connect the API later:

1. Deploy the FastAPI app on a host that keeps data.
2. Build the site with `VITE_API_BASE=https://API-ORIGIN` (the script
   `scripts/build_pages.py` reads this value).
3. Add `https://ganeshkrishnareddy.github.io` to `TRACELENS_CORS_ORIGINS`.
4. Run `python scripts/smoke_test.py https://API-ORIGIN`.

## Exact next actions for the participant

You asked for GitHub Pages. GitHub Pages only serves static files. It cannot
run the FastAPI detection engine. The built React app needs that API for
uploads, detection and reports.

So the plan is two services:

- GitHub Pages serves the built app (static files).
- A small API host runs the FastAPI app and keeps the data.

Two blockers, both checked today:

1. The API host must keep data. Vercel is one option, but this account's team
   is blocked on fair use limits, so no Vercel deploy was created. Railway,
   Render or Fly also work. Their free plans are not shown here, so check the
   current plan before you start.
2. Pages and the API are two origins. Add the API URL to
   `VITE_API_BASE` at build time, and put the Pages URL in
   `TRACELENS_CORS_ORIGINS`. A single host (one container running both) is
   simpler if a plan allows it.

## Exact next actions for the participant

1. Provide a container host (Render/Railway/Fly) with a persistent disk or Postgres, or connect a Supabase/Neon database.
2. ~~Create the public GitHub repository and push this folder.~~ Done: https://github.com/ganeshkrishnareddy/tracelens-rackitup-2026
3. Demo video is included in the repository, embedded on the public site, and available on Google Drive: https://drive.google.com/file/d/1AEC2Og5d0KnvHWz_0si4wF9KW1jXhRfu/view?usp=sharing
4. If available, provide `rackitup-2026-ppt-template.pptx`; otherwise review the generated deck and replace it.
5. Run the public smoke test and the restart persistence check.
