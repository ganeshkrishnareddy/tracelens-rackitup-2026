"""Build the TraceLens submission deck (PPTX) and a matching PDF.

The official Rack It Up template was not present in the workspace, so this
script creates a clean seven-slide deck from the required content. Replace it
with the official template if the file becomes available.
"""
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "docs" / "screenshots"
DECK = ROOT / "docs" / "deck"
DECK.mkdir(parents=True, exist_ok=True)

INK = RGBColor(0x0B, 0x12, 0x20)
TEAL = RGBColor(0x0E, 0x7C, 0x6B)
TEAL_LIGHT = RGBColor(0xE7, 0xF4, 0xF1)
MUTED = RGBColor(0x5B, 0x66, 0x75)
LINE = RGBColor(0xE2, 0xE8, 0xF0)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
CANVAS = RGBColor(0xF6, 0xF7, 0xF9)
AMBER = RGBColor(0xB4, 0x53, 0x09)
ROSE = RGBColor(0xBE, 0x12, 0x3C)
FONT = "Segoe UI"
FONT_DISPLAY = "Segoe UI Semibold"

W, H = 13.333, 7.5


def crop(name: str, box: tuple[int, int, int, int] | None = None) -> Path:
    source = SHOTS / name
    image = Image.open(source)
    if box:
        image = image.crop(box)
    target = DECK / f"crop-{name}"
    image.save(target)
    return target


def rect(slide, x, y, w, h, fill, line=None, radius=True, line_width=1):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE,
        Inches(x), Inches(y), Inches(w), Inches(h),
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    if line is None:
        shape.line.fill.background()
    else:
        shape.line.color.rgb = line
        shape.line.width = Pt(line_width)
    shape.shadow.inherit = False
    if radius:
        try:
            shape.adjustments[0] = 0.08
        except Exception:
            pass
    return shape


def text(slide, value, x, y, w, h, size=14, bold=False, color=INK, font=FONT,
         align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=1.0, italic=False):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    frame = box.text_frame
    frame.word_wrap = True
    frame.vertical_anchor = anchor
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0
    paragraph = frame.paragraphs[0]
    paragraph.alignment = align
    paragraph.line_spacing = spacing
    run = paragraph.add_run()
    run.text = value
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    run.font.name = font
    return box


def bullets(slide, items, x, y, w, h, size=14, color=INK, gap=9, bullet_color=TEAL):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    frame = box.text_frame
    frame.word_wrap = True
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0
    for index, item in enumerate(items):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.space_after = Pt(gap)
        paragraph.line_spacing = 1.08
        dot = paragraph.add_run()
        dot.text = "•  "
        dot.font.size = Pt(size)
        dot.font.color.rgb = bullet_color
        dot.font.name = FONT
        run = paragraph.add_run()
        run.text = item
        run.font.size = Pt(size)
        run.font.color.rgb = color
        run.font.name = FONT
    return box


def image_cover(slide, path: Path, x, y, w, h, border=True):
    iw, ih = Image.open(path).size
    target = w / h
    source = iw / ih
    pic = slide.shapes.add_picture(str(path), Inches(x), Inches(y), Inches(w), Inches(h))
    if source > target:
        visible = target / source
        pic.crop_left = (1 - visible) / 2
        pic.crop_right = (1 - visible) / 2
    else:
        visible = source / target
        pic.crop_top = (1 - visible) / 2
        pic.crop_bottom = (1 - visible) / 2
    if border:
        pic.line.color.rgb = LINE
        pic.line.width = Pt(1)
    return pic


def header(slide, kicker, title, subtitle=None):
    rect(slide, 0, 0, W, H, CANVAS, radius=False)
    rect(slide, 0, 0, 0.12, H, TEAL, radius=False)
    text(slide, "TRACELENS  ·  RACK IT UP 2026", 0.75, 0.42, 8, 0.25, 9, True, TEAL)
    text(slide, kicker.upper(), 0.75, 0.78, 8, 0.25, 9, True, MUTED)
    text(slide, title, 0.75, 1.12, 11.8, 0.75, 30, True, INK, FONT_DISPLAY)
    if subtitle:
        text(slide, subtitle, 0.75, 1.9, 11.4, 0.55, 13, False, MUTED, spacing=1.1)


def footer(slide, page):
    text(slide, "TraceLens · Team Provision · Challenge 02 — Find the Anomaly", 0.75, 7.08, 9, 0.2, 8, False, MUTED)
    text(slide, f"{page} / 7", 12.0, 7.08, 0.6, 0.2, 8, False, MUTED, align=PP_ALIGN.RIGHT)


def card(slide, x, y, w, h, title, body, accent=TEAL):
    rect(slide, x, y, w, h, WHITE, LINE)
    rect(slide, x, y, 0.06, h, accent, radius=False)
    text(slide, title, x + 0.22, y + 0.2, w - 0.4, 0.3, 12, True, INK, FONT_DISPLAY)
    text(slide, body, x + 0.22, y + 0.58, w - 0.4, h - 0.7, 9.5, False, MUTED, spacing=1.12)


def build_pptx() -> Path:
    overview = crop("02-overview.png", (0, 0, 2136, 1200))
    finding = crop("05-finding.png")
    experiments = crop("06-experiments.png")

    prs = Presentation()
    prs.slide_width = Inches(W)
    prs.slide_height = Inches(H)
    blank = prs.slide_layouts[6]

    # ---------------- Slide 1: title ----------------
    slide = prs.slides.add_slide(blank)
    rect(slide, 0, 0, W, H, INK, radius=False)
    for radius, alpha in ((2.9, TEAL), (2.1, RGBColor(0x5E, 0xEA, 0xD4)), (1.3, TEAL)):
        ring = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(9.4 - radius), Inches(2.4 - radius), Inches(radius * 2), Inches(radius * 2))
        ring.fill.background()
        ring.line.color.rgb = alpha
        ring.line.width = Pt(1.5)
    text(slide, "RACK IT UP 2026  ·  48-HOUR ONLINE HACKATHON", 0.85, 0.7, 8, 0.3, 10, True, RGBColor(0x5E, 0xEA, 0xD4))
    text(slide, "TraceLens", 0.85, 2.0, 8, 1.0, 54, True, WHITE, FONT_DISPLAY)
    text(slide, "Don't just detect an anomaly. Understand it.", 0.85, 3.05, 8.2, 0.6, 22, False, RGBColor(0xCB, 0xD5, 0xE1))
    text(slide, "Explainable anomaly detection and evidence-backed investigation.", 0.85, 3.72, 8, 0.4, 13, False, RGBColor(0x94, 0xA3, 0xB8))
    rect(slide, 0.85, 4.55, 5.4, 0.02, RGBColor(0x33, 0x41, 0x55), radius=False)
    text(slide, "Team Provision", 0.85, 4.85, 4, 0.3, 14, True, WHITE)
    text(slide, "Team lead: pganeshkrishnareddy", 0.85, 5.2, 5, 0.3, 11, False, RGBColor(0xCB, 0xD5, 0xE1))
    text(slide, "Challenge 02 — Find the Anomaly", 0.85, 5.55, 5, 0.3, 11, False, RGBColor(0xCB, 0xD5, 0xE1))
    text(slide, "Solo participant", 0.85, 5.9, 5, 0.3, 11, False, RGBColor(0x94, 0xA3, 0xB8))

    # ---------------- Slide 2: problem ----------------
    slide = prs.slides.add_slide(blank)
    header(slide, "01 · The problem", "A score is not an investigation.",
           "Detection tools rank unusual records. Analysts still have to rebuild the context before they can act.")
    bullets(slide, [
        "A flag rarely shows the values, the baseline or the size of the deviation.",
        "Evidence is rebuilt across spreadsheets, scripts and dashboards before a case can start.",
        "Thresholds and random seeds are often hidden, so a result cannot be reproduced.",
        "Unsupervised detection is described with supervised language it did not earn.",
    ], 0.75, 2.55, 6.4, 2.4, 13)
    rect(slide, 7.55, 2.45, 5.0, 2.55, WHITE, LINE)
    text(slide, "241 days", 7.85, 2.7, 4.4, 0.7, 40, True, TEAL, FONT_DISPLAY)
    text(slide, "mean time to identify and contain a data breach — a nine-year low", 7.85, 3.45, 4.3, 0.6, 11, False, INK, spacing=1.1)
    text(slide, "Global average breach cost: USD 4.44 million.", 7.85, 4.05, 4.3, 0.3, 10, False, MUTED)
    text(slide, "Source: IBM Cost of a Data Breach Report 2025 (Ponemon Institute, 600 organisations).", 7.85, 4.45, 4.4, 0.4, 7.5, False, MUTED, italic=True)
    text(slide, "Who is affected", 0.75, 5.25, 4, 0.3, 10, True, MUTED)
    for index, label in enumerate(["SOC analysts", "Incident responders", "Small security teams", "Compliance reviewers"]):
        rect(slide, 0.75 + index * 2.95, 5.6, 2.75, 0.55, WHITE, LINE)
        text(slide, label, 0.9 + index * 2.95, 5.74, 2.5, 0.3, 10, True, INK)
    rect(slide, 0.75, 6.35, 11.8, 0.5, TEAL_LIGHT)
    text(slide, "A record scores 0.94. Which feature moved? By how much? Compared with what? TraceLens answers all three.",
         0.95, 6.47, 11.4, 0.3, 10, True, TEAL)
    footer(slide, 2)

    # ---------------- Slide 3: solution ----------------
    slide = prs.slides.add_slide(blank)
    header(slide, "02 · The solution", "Evidence stays attached from record to report.",
           "Eight focused areas: overview, data quality, detection, findings, investigations, escalations, reports and experiments.")
    features = [
        ("Explainable findings", "Observed value, baseline median, robust z-score, percentile and direction for every flag."),
        ("Two detectors, one view", "Isolation Forest for multivariate isolation; a robust z-score baseline for interpretable comparison."),
        ("Investigation workspace", "Case, notes, timeline, related findings and status controls in one place."),
        ("Escalation with audit", "Controlled hand-off with consistent transitions and a full audit trail."),
        ("Reports from real records", "PDF and CSV generated from persisted data, with methodology and limitations."),
        ("Reproducible experiments", "Stored seed and configuration; supervised metrics only when labels exist."),
    ]
    for index, (title, body) in enumerate(features):
        col = index % 3
        row = index // 3
        card(slide, 0.75 + col * 4.0, 2.55 + row * 1.55, 3.8, 1.38, title, body)
    steps = ["Ingest", "Detect", "Explain", "Investigate", "Report"]
    for index, step in enumerate(steps):
        x = 0.75 + index * 2.42
        rect(slide, x, 5.85, 2.05, 0.62, INK if index == 0 else WHITE, None if index == 0 else LINE)
        text(slide, f"{index + 1:02d}  {step}", x + 0.18, 6.02, 1.8, 0.3, 11, True, WHITE if index == 0 else INK)
        if index < 4:
            text(slide, "→", x + 2.1, 6.02, 0.3, 0.3, 14, True, TEAL)
    footer(slide, 3)

    # ---------------- Slide 4: demo ----------------
    slide = prs.slides.add_slide(blank)
    header(slide, "03 · Live demo", "A real workflow, not a mock-up.",
           "The screenshots below are from the running application with persisted records.")
    shots = [
        (overview, "Overview: 58 findings, 6.04% flag rate, 7-day trend"),
        (finding, "Finding: feature evidence and investigation panel"),
        (experiments, "Experiments: threshold 0.9 vs 0.65 comparison"),
    ]
    for index, (path, caption) in enumerate(shots):
        x = 0.75 + index * 4.0
        rect(slide, x, 2.5, 3.8, 2.55, WHITE, LINE)
        image_cover(slide, path, x + 0.08, 2.58, 3.64, 2.05)
        text(slide, caption, x + 0.12, 4.7, 3.55, 0.3, 8, False, MUTED)
    bullets(slide, [
        "Load the synthetic demo: 960 events, 60 injected anomalies.",
        "Run Isolation Forest with a chosen threshold and seed.",
        "Open a finding and read the feature-level evidence.",
        "Investigate, note, escalate, resolve, download the PDF.",
    ], 0.75, 5.35, 7.4, 1.4, 10.5, gap=5)
    rect(slide, 8.55, 5.3, 4.0, 1.45, WHITE, LINE)
    text(slide, "Submission links", 8.75, 5.42, 3.6, 0.25, 9, True, TEAL)
    text(slide, "Live app: add public URL", 8.75, 5.72, 3.6, 0.22, 8.5, False, AMBER)
    text(slide, "GitHub: /ganeshkrishnareddy/tracelens-rackitup-2026", 8.75, 5.98, 3.7, 0.22, 7.5, False, AMBER)
    text(slide, "Video: add demo link", 8.75, 6.24, 3.6, 0.22, 8.5, False, AMBER)
    footer(slide, 4)

    # ---------------- Slide 5: technology ----------------
    slide = prs.slides.add_slide(blank)
    header(slide, "04 · Technology", "A small, inspectable stack.",
           "The browser renders results. Parsing, scoring, explanation and persistence run on the server.")
    stack = [
        ("Frontend", "React 18 · TypeScript · Vite · Tailwind CSS · Recharts"),
        ("Backend", "Python 3.12 · FastAPI · Pydantic v2 · SQLAlchemy 2"),
        ("Detection", "scikit-learn Isolation Forest · NumPy robust statistics"),
        ("Data", "pandas · NumPy · CSV validation and quality checks"),
        ("Database", "SQLite by default · Postgres-ready URL"),
        ("Reports", "ReportLab PDF · formula-safe CSV exports"),
        ("Deployment", "Docker · single service · persistent disk or Postgres"),
    ]
    for index, (label, value) in enumerate(stack):
        y = 2.5 + index * 0.58
        text(slide, label, 0.75, y, 1.45, 0.25, 9, True, TEAL)
        text(slide, value, 2.2, y, 4.6, 0.25, 9, False, INK)
        rect(slide, 0.75, y + 0.42, 6.0, 0.01, LINE, radius=False)
    flow = [
        ("React SPA", "Overview · Data Lab · Detection · Cases"),
        ("FastAPI /api/v1", "Typed schemas · validation · pagination"),
        ("CSV validation", "Types · timestamps · missing · duplicates"),
        ("Feature extraction", "Median imputation · standardisation"),
        ("Isolation Forest + baseline", "Relative score · robust z evidence"),
        ("SQLite / Postgres", "Runs · findings · cases · audit"),
        ("Reports", "PDF · CSV · methodology · limitations"),
    ]
    for index, (label, detail) in enumerate(flow):
        y = 2.45 + index * 0.6
        rect(slide, 7.55, y, 5.0, 0.5, WHITE, LINE)
        text(slide, label, 7.7, y + 0.07, 2.3, 0.22, 9, True, INK)
        text(slide, detail, 9.95, y + 0.08, 2.45, 0.22, 7.5, False, MUTED)
        if index < len(flow) - 1:
            text(slide, "↓", 9.95, y + 0.47, 0.3, 0.18, 8, True, TEAL)
    text(slide, "Partner tools used: none beyond open-source libraries. No sponsor track is claimed.", 0.75, 6.7, 11.8, 0.25, 8, False, MUTED, italic=True)
    footer(slide, 5)

    # ---------------- Slide 6: feasibility ----------------
    slide = prs.slides.add_slide(blank)
    header(slide, "05 · Feasibility, impact and conclusion", "Built to be used, measured honestly.",
           "A complete workflow today, with a clear path to production.")
    card(slide, 0.75, 2.5, 3.8, 2.15, "Technical feasibility",
         "One container serves the SPA and API. SQLite with a persistent disk, or Postgres. Limits: 8 MB, 20,000 rows, 64 columns. Detection is synchronous and reproducible.", TEAL)
    card(slide, 4.75, 2.5, 3.8, 2.15, "Intended users",
         "SOC analysts, incident responders and small security teams who need to explain why a record was flagged and record what they checked.", RGBColor(0x4F, 0x46, 0xE5))
    card(slide, 8.75, 2.5, 3.8, 2.15, "Evaluation evidence",
         "39 backend tests and 17/17 API smoke checks pass. Demo: 960 records, 58 findings, 294 ms. Synthetic-label F1 0.983 at threshold 0.65; 0.571 at 0.9. Not a production accuracy claim.", AMBER)
    text(slide, "Roadmap", 0.75, 4.95, 2, 0.25, 10, True, TEAL)
    text(slide, "Authentication and tenant isolation · background jobs for large datasets · streaming ingestion · shared rate limiter · more detectors and calibration.",
         0.75, 5.25, 11.8, 0.5, 10, False, MUTED)
    rect(slide, 0.75, 5.95, 11.8, 0.75, INK)
    text(slide, "Don't just detect an anomaly. Show the evidence, explain the risk and guide the investigation.",
         0.95, 6.15, 11.4, 0.35, 14, True, WHITE, FONT_DISPLAY)
    footer(slide, 6)

    # ---------------- Slide 7: thank you ----------------
    slide = prs.slides.add_slide(blank)
    rect(slide, 0, 0, W, H, INK, radius=False)
    for radius in (2.4, 1.7, 1.0):
        ring = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(10.6 - radius), Inches(3.4 - radius), Inches(radius * 2), Inches(radius * 2))
        ring.fill.background()
        ring.line.color.rgb = TEAL if radius != 1.7 else RGBColor(0x5E, 0xEA, 0xD4)
        ring.line.width = Pt(1.5)
    text(slide, "Thank you", 0.85, 2.2, 8, 0.9, 46, True, WHITE, FONT_DISPLAY)
    text(slide, "TraceLens · Team Provision", 0.85, 3.3, 8, 0.4, 18, False, RGBColor(0x5E, 0xEA, 0xD4))
    text(slide, "Team lead: pganeshkrishnareddy", 0.85, 3.85, 8, 0.3, 12, False, RGBColor(0xCB, 0xD5, 0xE1))
    text(slide, "Challenge 02 — Find the Anomaly · Rack It Up 2026", 0.85, 4.2, 8, 0.3, 12, False, RGBColor(0xCB, 0xD5, 0xE1))
    text(slide, "Live application, source repository and demo video are listed in the submission.", 0.85, 4.85, 8, 0.3, 10, False, RGBColor(0x94, 0xA3, 0xB8))
    text(slide, "Evidence first. Recommendations labelled. Limitations stated.", 0.85, 6.4, 9, 0.3, 10, True, RGBColor(0x5E, 0xEA, 0xD4))

    output = DECK / "TraceLens-RackItUp2026.pptx"
    prs.save(output)
    return output


if __name__ == "__main__":
    path = build_pptx()
    print(f"Wrote {path}")
