"""Render PDF deck pages to PNG for visual inspection."""
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parent.parent
pdf = ROOT / "docs" / "deck" / "TraceLens-RackItUp2026.pdf"
out = ROOT / "docs" / "deck" / "preview"
out.mkdir(exist_ok=True)

document = fitz.open(pdf)
for index, page in enumerate(document):
    pixmap = page.get_pixmap(dpi=110)
    path = out / f"slide-{index + 1}.png"
    pixmap.save(path)
    print(path)
print(f"{len(document)} pages")
