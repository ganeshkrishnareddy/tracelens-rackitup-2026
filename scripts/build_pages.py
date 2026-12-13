"""Assemble the static site that GitHub Pages serves.

The app talks to the backend over a separate origin, so VITE_API_BASE must be
set when the site is built. If it is not set, the app calls relative /api paths,
which will not work from Pages.
"""

import os
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "frontend" / "dist"
SITE = ROOT / "public-site"
API_BASE = os.environ.get("VITE_API_BASE", "").rstrip("/")


def main() -> None:
    if not (DIST / "index.html").exists():
        raise SystemExit("Run `npm run build` in frontend/ first.")
    if SITE.exists():
        shutil.rmtree(SITE)
    shutil.copytree(DIST, SITE)
    pdf = ROOT / "docs" / "deck" / "TraceLens-RackItUp2026.pdf"
    if pdf.exists():
        shutil.copy2(pdf, SITE / "TraceLens-RackItUp2026.pdf")
    if (SITE / "index.html").exists():
        shutil.copy2(SITE / "index.html", SITE / "404.html")
    if API_BASE:
        print("VITE_API_BASE:", API_BASE)
    else:
        print("VITE_API_BASE is empty. Pages will serve static files only.")


if __name__ == "__main__":
    main()
