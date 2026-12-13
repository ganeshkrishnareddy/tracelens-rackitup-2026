"""Render the seven-slide TraceLens deck to a landscape PDF.

This is a content-identical PDF version, not a LibreOffice conversion of the
PPTX (LibreOffice is not installed on the build machine).
"""
from pathlib import Path

from PIL import Image as PILImage
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.utils import ImageReader, simpleSplit
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parent.parent
DECK = ROOT / "docs" / "deck"
SHOTS = ROOT / "docs" / "screenshots"

INK = HexColor("#0B1220")
TEAL = HexColor("#0E7C6B")
TEAL_LIGHT = HexColor("#E7F4F1")
MUTED = HexColor("#5B6675")
LINE = HexColor("#E2E8F0")
CANVAS = HexColor("#F6F7F9")
AMBER = HexColor("#B45309")
INDIGO = HexColor("#4F46E5")
MINT = HexColor("#5EEAD4")
PALE = HexColor("#CBD5E1")
SLATE = HexColor("#94A3B8")

W, H = landscape(A4)  # 842 x 595
M = 46


def text(c, value, x, y, size=11, color=INK, bold=False, font=None):
    c.setFillColor(color)
    c.setFont(font or ("Helvetica-Bold" if bold else "Helvetica"), size)
    c.drawString(x, y, value)


def wrap(c, value, x, y, width, size=10, color=MUTED, bold=False, leading=None):
    c.setFillColor(color)
    c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
    leading = leading or size * 1.35
    lines = simpleSplit(value, "Helvetica-Bold" if bold else "Helvetica", size, width)
    for index, line in enumerate(lines):
        c.drawString(x, y - index * leading, line)
    return y - len(lines) * leading


def card(c, x, y, w, h, fill=white, stroke=LINE, radius=7, accent=None):
    c.setFillColor(fill)
    c.setStrokeColor(stroke)
    c.setLineWidth(0.8)
    c.roundRect(x, y, w, h, radius, stroke=1, fill=1)
    if accent:
        c.setFillColor(accent)
        c.rect(x, y + 6, 3.5, h - 12, stroke=0, fill=1)


def header(c, kicker, title, subtitle=None):
    c.setFillColor(CANVAS)
    c.rect(0, 0, W, H, stroke=0, fill=1)
    c.setFillColor(TEAL)
    c.rect(0, 0, 7, H, stroke=0, fill=1)
    text(c, "TRACELENS  ·  RACK IT UP 2026", M, H - 34, 8, TEAL, True)
    text(c, kicker.upper(), M, H - 50, 8, MUTED, True)
    text(c, title, M, H - 86, 25, INK, True)
    if subtitle:
        wrap(c, subtitle, M, H - 108, W - 2 * M, 9.5, MUTED)


def footer(c, page):
    text(c, "TraceLens · Team Provision · Challenge 02 — Find the Anomaly", M, 20, 7, SLATE)
    text(c, f"{page} / 7", W - M - 24, 20, 7, SLATE)


def bullets(c, items, x, y, width, size=10.5, gap=14):
    cursor = y
    for item in items:
        c.setFillColor(TEAL)
        c.circle(x + 2.5, cursor + 3, 2.2, stroke=0, fill=1)
        cursor = wrap(c, item, x + 14, cursor, width - 14, size, INK) - gap


def image_cover(c, path, x, y, w, h):
    image = PILImage.open(path)
    iw, ih = image.size
    target = w / h
    if iw / ih > target:
        new_w = int(ih * target)
        left = (iw - new_w) // 2
        image = image.crop((left, 0, left + new_w, ih))
    else:
        new_h = int(iw / target)
        top = (ih - new_h) // 2
        image = image.crop((0, top, iw, top + new_h))
    temp = DECK / ".pdf-image.png"
    image.save(temp)
    c.drawImage(ImageReader(str(temp)), x, y, width=w, height=h, preserveAspectRatio=False, mask="auto")


def build() -> Path:
    output = DECK / "TraceLens-RackItUp2026.pdf"
    c = canvas.Canvas(str(output), pagesize=(W, H), pageCompression=1)

    # ---- Page 1 ----
    c.setFillColor(INK)
    c.rect(0, 0, W, H, stroke=0, fill=1)
    for radius, colour in ((175, TEAL), (125, MINT), (75, TEAL)):
        c.setStrokeColor(colour)
        c.setLineWidth(1.2)
        c.circle(W - 175, H / 2 + 25, radius, stroke=1, fill=0)
    text(c, "RACK IT UP 2026  ·  48-HOUR ONLINE HACKATHON", M, H - 60, 9, MINT, True)
    text(c, "TraceLens", M, H - 180, 46, white, True)
    text(c, "Don't just detect an anomaly. Understand it.", M, H - 225, 19, PALE)
    text(c, "Explainable anomaly detection and evidence-backed investigation.", M, H - 250, 11, SLATE)
    c.setStrokeColor(HexColor("#334155"))
    c.setLineWidth(0.8)
    c.line(M, H - 285, M + 340, H - 285)
    text(c, "Team Provision", M, H - 315, 13, white, True)
    text(c, "Team lead: pganeshkrishnareddy", M, H - 336, 9.5, PALE)
    text(c, "Challenge 02 — Find the Anomaly", M, H - 354, 9.5, PALE)
    text(c, "Solo participant", M, H - 372, 9.5, SLATE)

    # ---- Page 2 ----
    c.showPage()
    header(c, "01 · The problem", "A score is not an investigation.",
           "Detection tools rank unusual records. Analysts still have to rebuild the context before they can act.")
    bullets(c, [
        "A flag rarely shows the values, the baseline or the size of the deviation.",
        "Evidence is rebuilt across spreadsheets, scripts and dashboards before a case can start.",
        "Thresholds and random seeds are often hidden, so a result cannot be reproduced.",
        "Unsupervised detection is described with supervised language it did not earn.",
    ], M, H - 170, 430, 10.2, 14)
    card(c, 505, H - 330, 292, 160)
    text(c, "241 days", 527, H - 230, 32, TEAL, True)
    wrap(c, "mean time to identify and contain a data breach — a nine-year low", 527, H - 255, 250, 9, INK, leading=12)
    text(c, "Global average breach cost: USD 4.44 million.", 527, H - 292, 8.5, MUTED)
    wrap(c, "Source: IBM Cost of a Data Breach Report 2025 (Ponemon Institute, 600 organisations).", 527, H - 306, 250, 6.8, MUTED)
    text(c, "Who is affected", M, H - 365, 9, MUTED, True)
    for index, label in enumerate(["SOC analysts", "Incident responders", "Small security teams", "Compliance reviewers"]):
        x = M + index * 185
        card(c, x, H - 395, 172, 30)
        text(c, label, x + 10, H - 386, 8.5, INK, True)
    c.setFillColor(TEAL_LIGHT)
    c.roundRect(M, 44, W - 2 * M, 34, 6, stroke=0, fill=1)
    text(c, "A record scores 0.94. Which feature moved? By how much? Compared with what? TraceLens answers all three.",
         M + 12, 56, 9, TEAL, True)
    footer(c, 2)

    # ---- Page 3 ----
    c.showPage()
    header(c, "02 · The solution", "Evidence stays attached from record to report.",
           "Eight focused areas: overview, data quality, detection, findings, investigations, escalations, reports and experiments.")
    features = [
        ("Explainable findings", "Observed value, baseline median, robust z-score, percentile and direction for every flag."),
        ("Two detectors, one view", "Isolation Forest for multivariate isolation; a robust z-score baseline for comparison."),
        ("Investigation workspace", "Case, notes, timeline, related findings and status controls in one place."),
        ("Escalation with audit", "Controlled hand-off with consistent transitions and a full audit trail."),
        ("Reports from real records", "PDF and CSV from persisted data, with methodology and limitations."),
        ("Reproducible experiments", "Stored seed and configuration; supervised metrics only when labels exist."),
    ]
    for index, (title, body) in enumerate(features):
        col, row = index % 3, index // 3
        x = M + col * 255
        y = H - 285 - row * 100
        card(c, x, y, 238, 85, accent=TEAL)
        text(c, title, x + 14, y + 64, 9.5, INK, True)
        wrap(c, body, x + 14, y + 50, 210, 8, MUTED, leading=10.5)
    steps = ["Ingest", "Detect", "Explain", "Investigate", "Report"]
    for index, step in enumerate(steps):
        x = M + index * 149
        c.setFillColor(INK if index == 0 else white)
        c.setStrokeColor(LINE)
        c.roundRect(x, 55, 126, 32, 6, stroke=1, fill=1)
        text(c, f"{index + 1:02d}  {step}", x + 10, 66, 9.5, white if index == 0 else INK, True)
        if index < 4:
            text(c, ">", x + 129, 65, 12, TEAL, True)
    footer(c, 3)

    # ---- Page 4 ----
    c.showPage()
    header(c, "03 · Live demo", "A real workflow, not a mock-up.",
           "The screenshots are from the running application with persisted records.")
    shots = [
        ("crop-02-overview.png", "Overview: 58 findings, 6.04% flag rate, 7-day trend"),
        ("crop-05-finding.png", "Finding: feature evidence and investigation panel"),
        ("crop-06-experiments.png", "Experiments: threshold 0.9 vs 0.65 comparison"),
    ]
    for index, (name, caption) in enumerate(shots):
        x = M + index * 255
        card(c, x, 250, 238, 180)
        image_cover(c, DECK / name, x + 7, 285, 224, 125)
        wrap(c, caption, x + 8, 265, 218, 7.4, MUTED, leading=9)
    bullets(c, [
        "Load the synthetic demo: 960 events, 60 injected anomalies.",
        "Run Isolation Forest with a chosen threshold and seed.",
        "Open a finding and read the feature-level evidence.",
        "Investigate, note, escalate, resolve, download the PDF.",
    ], M, 225, 480, 8.8, 9)
    card(c, 560, 160, 236, 95)
    text(c, "Submission links", 574, 232, 8, TEAL, True)
    text(c, "Live app: add public URL", 574, 213, 7.5, AMBER)
    text(c, "GitHub: /ganeshkrishnareddy/tracelens-rackitup-2026", 574, 196, 6.5, AMBER)
    text(c, "Video: add demo link", 574, 179, 7.5, AMBER)
    footer(c, 4)

    # ---- Page 5 ----
    c.showPage()
    header(c, "04 · Technology", "A small, inspectable stack.",
           "The browser renders results. Parsing, scoring, explanation and persistence run on the server.")
    stack = [
        ("Frontend", "React 18 · TypeScript · Vite · Tailwind CSS · Recharts"),
        ("Backend", "Python 3.12 · FastAPI · Pydantic v2 · SQLAlchemy 2"),
        ("Detection", "scikit-learn Isolation Forest · NumPy robust statistics"),
        ("Data", "pandas · NumPy · CSV validation and quality checks"),
        ("Database", "SQLite by default · Postgres-ready URL"),
        ("Reports", "ReportLab PDF · formula-safe CSV exports"),
        ("Deployment", "Docker · one service · persistent disk or Postgres"),
    ]
    for index, (label, value) in enumerate(stack):
        y = H - 160 - index * 42
        text(c, label, M, y, 7.5, TEAL, True)
        wrap(c, value, M + 78, y, 320, 7.5, INK, leading=9)
        c.setStrokeColor(LINE)
        c.line(M, y - 8, M + 400, y - 8)
    flow = [
        "React SPA — overview, Data Lab, detection, cases",
        "FastAPI /api/v1 — typed schemas, validation",
        "CSV validation — types, timestamps, duplicates",
        "Feature extraction — imputation, standardisation",
        "Isolation Forest + robust baseline — scores and z",
        "SQLite / Postgres — runs, findings, cases, audit",
        "Reports — PDF, CSV, methodology, limitations",
    ]
    for index, label in enumerate(flow):
        y = H - 160 - index * 42
        card(c, 510, y - 4, 286, 32)
        text(c, label, 522, y + 7, 7.2, INK, index < 2)
    text(c, "Partner tools used: none beyond open-source libraries. No sponsor track is claimed.", M, 40, 7, MUTED)
    footer(c, 5)

    # ---- Page 6 ----
    c.showPage()
    header(c, "05 · Feasibility, impact and conclusion", "Built to be used, measured honestly.",
           "A complete workflow today, with a clear path to production.")
    cards = [
        ("Technical feasibility", "One container serves the SPA and API. SQLite with a persistent disk, or Postgres. Limits: 8 MB, 20,000 rows, 64 columns. Detection is reproducible.", TEAL),
        ("Intended users", "SOC analysts, incident responders and small security teams who need to explain why a record was flagged and record what they checked.", INDIGO),
        ("Evaluation evidence", "39 backend tests and 17/17 API smoke checks pass. Demo: 960 records, 58 findings, 294 ms. Synthetic-label F1 0.983 at 0.65; 0.571 at 0.9. Not a production accuracy claim.", AMBER),
    ]
    for index, (title, body, accent) in enumerate(cards):
        x = M + index * 255
        card(c, x, H - 330, 238, 150, accent=accent)
        text(c, title, x + 14, H - 210, 9.5, INK, True)
        wrap(c, body, x + 14, H - 228, 210, 7.8, MUTED, leading=10.5)
    text(c, "Roadmap", M, H - 380, 8.5, TEAL, True)
    wrap(c, "Authentication and tenant isolation · background jobs for large datasets · streaming ingestion · shared rate limiter · more detectors and calibration.",
         M, H - 398, W - 2 * M, 8, MUTED)
    c.setFillColor(INK)
    c.roundRect(M, 42, W - 2 * M, 38, 6, stroke=0, fill=1)
    text(c, "Don't just detect an anomaly. Show the evidence, explain the risk and guide the investigation.",
         M + 12, 57, 11, white, True)
    footer(c, 6)

    # ---- Page 7 ----
    c.showPage()
    c.setFillColor(INK)
    c.rect(0, 0, W, H, stroke=0, fill=1)
    for radius, colour in ((150, TEAL), (105, MINT), (60, TEAL)):
        c.setStrokeColor(colour)
        c.setLineWidth(1.2)
        c.circle(W - 150, H / 2, radius, stroke=1, fill=0)
    text(c, "Thank you", M, H - 210, 38, white, True)
    text(c, "TraceLens · Team Provision", M, H - 245, 15, MINT)
    text(c, "Team lead: pganeshkrishnareddy", M, H - 272, 10, PALE)
    text(c, "Challenge 02 — Find the Anomaly · Rack It Up 2026", M, H - 292, 10, PALE)
    text(c, "Live application, source repository and demo video are listed in the submission.", M, H - 325, 8.5, SLATE)
    text(c, "Evidence first. Recommendations labelled. Limitations stated.", M, 70, 9, MINT, True)

    c.save()
    return output


if __name__ == "__main__":
    path = build()
    print(f"Wrote {path}")
