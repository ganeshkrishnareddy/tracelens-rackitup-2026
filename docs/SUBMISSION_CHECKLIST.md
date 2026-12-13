# TraceLens submission checklist

Updated: 13 December 2026

## Mandatory Unstop deliverables

| # | Deliverable | Status | Notes |
| --- | --- | --- | --- |
| 1 | Public live application URL | **Planned on GitHub Pages (static) + Vercel (API)** | GitHub Pages hosts the built front end. The API runs on Vercel. A Vercel deployment was not possible: this account hit a fair-use block, and the API needs a database. See the notes below. |
| 2 | Public GitHub repository | **Done** | https://github.com/ganeshkrishnareddy/tracelens-rackitup-2026 (public, `main`, three commits). |
| 3 | Demo video, maximum 3 minutes | **Recorded, pending upload** | `docs/demo/tracelens-demo.webm` (1:48, 1280×800, silent). Upload to YouTube (unlisted) or Google Drive with link access and add the link to the submission. |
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
- [ ] Git repository initialised and committed
- [ ] Public repository created and pushed

## Deployment verification (after hosting)

- [ ] Public HTTPS URL opens
- [ ] `/api/health` returns `ok`
- [ ] Demo dataset loads
- [ ] Detection run completes
- [ ] Finding evidence is visible
- [ ] Investigation and note persist
- [ ] Escalation resolves
- [ ] PDF downloads
- [ ] Data survives a service restart
- [ ] `python scripts/smoke_test.py https://PUBLIC-URL` passes
- [ ] CORS origin matches the public URL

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
- [ ] Demo video is viewable with the link
- [ ] PPTX and PDF open
- [ ] All Unstop fields are complete

## Hosting note (updated 13 December 2026)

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
3. Upload the demo video and set link access.
4. If available, provide `rackitup-2026-ppt-template.pptx`; otherwise review the generated deck and replace it.
5. Run the public smoke test and the restart persistence check.
