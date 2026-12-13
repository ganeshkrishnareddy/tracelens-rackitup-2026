"""PDF and CSV report generation from persisted TraceLens data."""
import io
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .csv_ingest import sanitize_csv_cell
from .detector import recommended_steps

INK = colors.HexColor("#0F172A")
MUTED = colors.HexColor("#475569")
TEAL = colors.HexColor("#0F766E")
LINE = colors.HexColor("#E2E8F0")
SEVERITY_COLORS = {
    "critical": colors.HexColor("#B91C1C"),
    "high": colors.HexColor("#C2410C"),
    "medium": colors.HexColor("#B45309"),
    "low": colors.HexColor("#0F766E"),
}

_styles = getSampleStyleSheet()
H1 = ParagraphStyle("TLH1", parent=_styles["Heading1"], fontName="Helvetica-Bold", fontSize=19, leading=23, textColor=INK, spaceAfter=4)
H2 = ParagraphStyle("TLH2", parent=_styles["Heading2"], fontName="Helvetica-Bold", fontSize=12, leading=15, textColor=TEAL, spaceBefore=12, spaceAfter=5)
BODY = ParagraphStyle("TLBody", parent=_styles["BodyText"], fontName="Helvetica", fontSize=9, leading=13, textColor=INK)
SMALL = ParagraphStyle("TLSMALL", parent=BODY, fontSize=7.5, leading=10, textColor=MUTED)
LABEL = ParagraphStyle("TLLabel", parent=SMALL, fontName="Helvetica-Bold", textColor=TEAL)


def fmt_dt(value) -> str:
    if not value:
        return "Not available"
    if isinstance(value, str):
        return value
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")


def _p(text, style=BODY) -> Paragraph:
    return Paragraph(escape(str(text)), style)


def _header_footer(canvas, doc):
    canvas.saveState()
    width, height = A4
    canvas.setStrokeColor(LINE)
    canvas.line(18 * mm, height - 14 * mm, width - 18 * mm, height - 14 * mm)
    canvas.setFont("Helvetica-Bold", 8)
    canvas.setFillColor(TEAL)
    canvas.drawString(18 * mm, height - 11.5 * mm, "TRACELENS")
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawRightString(width - 18 * mm, height - 11.5 * mm, "Explainable anomaly investigation report")
    canvas.line(18 * mm, 14 * mm, width - 18 * mm, 14 * mm)
    canvas.setFont("Helvetica", 7)
    canvas.drawString(18 * mm, 9 * mm, "Generated from persisted TraceLens records. Anomaly scores are relative scores, not probabilities.")
    canvas.drawRightString(width - 18 * mm, 9 * mm, f"Page {doc.page}")
    canvas.restoreState()


def _kv_table(rows: list[tuple[str, str]], widths=(45 * mm, 130 * mm)) -> Table:
    data = [[_p(k, LABEL), _p(v, BODY)] for k, v in rows]
    table = Table(data, colWidths=list(widths))
    table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("LINEBELOW", (0, 0), (-1, -2), 0.4, LINE),
            ]
        )
    )
    return table


def _data_table(header: list[str], rows: list[list], widths=None) -> Table:
    data = [[_p(h, LABEL) for h in header]]
    for row in rows:
        data.append([_p(cell, SMALL) for cell in row])
    table = Table(data, colWidths=widths, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("GRID", (0, 0), (-1, -1), 0.35, LINE),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return table


def _build(story: list, title: str) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        title=title,
        author="TraceLens",
        subject="Anomaly investigation",
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=20 * mm,
        bottomMargin=18 * mm,
    )
    doc.build(story, onFirstPage=_header_footer, onLaterPages=_header_footer)
    return buffer.getvalue()


def _title_block(title: str, subtitle: str) -> list:
    return [
        _p("TraceLens investigation report", SMALL),
        _p(title, H1),
        _p(subtitle, SMALL),
        Spacer(1, 5 * mm),
    ]


def finding_report(finding, run, dataset, investigation=None, notes=None, escalations=None) -> bytes:
    notes = notes or []
    escalations = escalations or []
    summary = run.summary or {}
    config = run.config or {}
    story = _title_block(
        f"Finding {finding.id}",
        f"Severity {finding.severity.upper()} · Status {finding.status} · Event {fmt_dt(finding.event_time)}",
    )
    c = SEVERITY_COLORS.get(finding.severity, TEAL)
    badge = Table([[Paragraph(f"<b>{escape(finding.severity.upper())}</b>", ParagraphStyle("b", parent=BODY, textColor=colors.white))]], colWidths=[30 * mm])
    badge.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), c), ("ALIGN", (0, 0), (-1, -1), "CENTER"), ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5)]))
    story.append(badge)
    story.append(Spacer(1, 4 * mm))

    story.append(_p("Finding summary", H2))
    story.append(
        _kv_table(
            [
                ("Finding ID", finding.id),
                ("Detection run", finding.run_id),
                ("Detection method", "Isolation Forest (primary) with statistical baseline comparison"),
                ("Anomaly score", f"{finding.score:.4f} (relative score, 0 to 1, not a probability)"),
                ("Statistical baseline score", f"{finding.baseline_score:.4f}"),
                ("Severity", finding.severity),
                ("Investigation status", finding.status),
                ("Source record", f"Row {finding.record_index + 1} of the dataset"),
            ]
        )
    )

    story.append(_p("Dataset and detection configuration", H2))
    story.append(
        _kv_table(
            [
                ("Dataset", f"{dataset.name} ({'synthetic demonstration data' if dataset.source == 'sample' else 'uploaded data'})"),
                ("Records", f"{dataset.row_count:,}"),
                ("Timestamp field", dataset.timestamp_field or "Not recognised"),
                ("Features used", ", ".join(summary.get("features", [])) or "Not recorded"),
                ("Contamination", str(config.get("contamination", "Not recorded"))),
                ("Score threshold", str(config.get("threshold", "Not recorded"))),
                ("Baseline z threshold", str(config.get("z_threshold", "Not recorded"))),
                ("Random seed", str(config.get("random_state", "Not recorded"))),
                ("Run time", fmt_dt(run.created_at)),
            ]
        )
    )

    story.append(_p("Feature-level evidence", H2))
    evidence = finding.explanation or []
    if evidence:
        rows = [
            [
                item["feature"],
                item["value"],
                item["baseline_median"],
                f"{item['robust_z']:+.2f}",
                f"{item['percentile']:.0f}",
                item["direction"],
            ]
            for item in evidence
        ]
        story.append(_data_table(["Feature", "Observed", "Baseline median", "Robust z", "Percentile", "Direction"], rows, [35 * mm, 30 * mm, 32 * mm, 22 * mm, 22 * mm, 25 * mm]))
        story.append(Spacer(1, 2 * mm))
        top = evidence[0]
        story.append(
            _p(
                f"Explanation: {top['feature']} is {top['direction']} than the dataset baseline "
                f"({top['value']} versus median {top['baseline_median']}, robust z {top['robust_z']:+.2f}). "
                "The robust z-score measures deviation from the median in median-absolute-deviation units. "
                "It is evidence of deviation, not proof of malicious activity.",
                BODY,
            )
        )
    else:
        story.append(_p("No feature evidence was stored for this finding.", BODY))

    story.append(_p("Source record", H2))
    record_rows = [[key, value] for key, value in list(finding.record.items())[:30]]
    story.append(_data_table(["Field", "Value"], record_rows, [50 * mm, 125 * mm]))

    story.append(_p("Investigation history", H2))
    if investigation:
        story.append(
            _kv_table(
                [
                    ("Investigation", investigation.id),
                    ("Title", investigation.title),
                    ("Analyst", investigation.assigned_to or "Unassigned"),
                    ("Status", investigation.status),
                    ("Priority", investigation.priority),
                    ("Opened", fmt_dt(investigation.created_at)),
                    ("Resolution", investigation.resolution or "Not resolved"),
                ]
            )
        )
        for note in notes:
            story.append(Spacer(1, 2 * mm))
            story.append(_p(f"{fmt_dt(note.created_at)} · {note.author}", LABEL))
            story.append(_p(note.content, BODY))
        if escalations:
            story.append(_p("Escalations", H2))
            for esc in escalations:
                story.append(
                    _kv_table(
                        [
                            ("Escalation", esc.id),
                            ("Priority", esc.priority),
                            ("Status", esc.status),
                            ("Summary", esc.summary),
                            ("Resolution", esc.resolution or "Not resolved"),
                        ]
                    )
                )
    else:
        story.append(_p("No investigation has been opened for this finding.", BODY))

    story.append(_p("Recommended next steps", H2))
    for step in recommended_steps(evidence, finding.record):
        story.append(_p(f"• {step}", BODY))
    story.append(Spacer(1, 1.5 * mm))
    story.append(_p("These steps are recommendations. They are not established facts about the record.", SMALL))

    story.append(_p("Methodology and limitations", H2))
    story.append(
        _p(
            "TraceLens extracts numeric features, standardises them, and fits an Isolation Forest. "
            "The relative anomaly score is the min-max scaled negative path length score from the model. "
            "A robust statistical baseline uses the median and median absolute deviation for comparison. "
            "Both methods are unsupervised: labels are not used to flag records. "
            "Thresholds are analyst-configurable and change which records are flagged. "
            "Anomalies are not proof of compromise. The data may contain unrecorded context, and "
            "correlation with other findings does not establish a common cause.",
            SMALL,
        )
    )
    return _build(story, f"TraceLens finding {finding.id}")


def run_report(run, dataset, findings) -> bytes:
    summary = run.summary or {}
    severity = summary.get("severity_counts", {})
    story = _title_block(
        f"Detection summary {run.id}",
        f"{dataset.name} · {fmt_dt(run.created_at)} · {run.records_scored:,} records scored",
    )
    story.append(_p("Detection result", H2))
    story.append(
        _kv_table(
            [
                ("Dataset", dataset.name),
                ("Data source", "Synthetic demonstration data" if dataset.source == "sample" else "Uploaded CSV"),
                ("Records scored", f"{run.records_scored:,}"),
                ("Flagged findings", f"{run.flagged_count:,}"),
                ("Isolation Forest flags", str(summary.get("isolation_forest_flagged", "Not recorded"))),
                ("Statistical baseline flags", str(summary.get("statistical_baseline_flagged", "Not recorded"))),
                ("Agreement, both methods", str(summary.get("agreement", {}).get("both", "Not recorded"))),
                ("Processing time", f"{run.duration_ms} ms"),
                ("Run status", run.status),
            ]
        )
    )
    story.append(_p("Severity distribution", H2))
    story.append(
        _data_table(
            ["Critical", "High", "Medium", "Low"],
            [[severity.get("critical", 0), severity.get("high", 0), severity.get("medium", 0), severity.get("low", 0)]],
            [42 * mm, 42 * mm, 42 * mm, 42 * mm],
        )
    )
    story.append(_p("Configuration", H2))
    config = run.config or {}
    story.append(
        _kv_table(
            [
                ("Model", "Isolation Forest plus robust statistical baseline"),
                ("Contamination", str(config.get("contamination", ""))),
                ("Score threshold", str(config.get("threshold", ""))),
                ("Trees", str(config.get("n_estimators", ""))),
                ("Random seed", str(config.get("random_state", ""))),
                ("Baseline z threshold", str(config.get("z_threshold", ""))),
                ("Features", ", ".join(summary.get("features", []))),
                ("Score meaning", "Relative anomaly score in [0, 1]. Not a probability."),
            ]
        )
    )
    story.append(_p("Findings", H2))
    if findings:
        rows = [
            [
                f.id,
                f.severity,
                f"{f.score:.3f}",
                fmt_dt(f.event_time),
                f.status,
                str(f.record.get("host", ""))[:24] or "Not recorded",
            ]
            for f in findings[:60]
        ]
        story.append(_data_table(["ID", "Severity", "Score", "Event time", "Status", "Host"], rows, [30 * mm, 18 * mm, 15 * mm, 38 * mm, 22 * mm, 36 * mm]))
        if len(findings) > 60:
            story.append(Spacer(1, 2 * mm))
            story.append(_p(f"Showing 60 of {len(findings)} findings. Use the CSV export for the full list.", SMALL))
    else:
        story.append(_p("No records were flagged with this configuration.", BODY))

    story.append(_p("Methodology and limitations", H2))
    story.append(
        _p(
            "Isolation Forest is an unsupervised method: it isolates records that are easy to separate from the majority. "
            "The statistical baseline measures feature deviation with median absolute deviation. "
            "Changing contamination or the score threshold changes the result. "
            "A flagged record is suspicious relative to this dataset, not necessarily malicious. "
            "Investigators must confirm each finding with additional evidence.",
            SMALL,
        )
    )
    return _build(story, f"TraceLens detection summary {run.id}")


def experiment_report(experiment, dataset) -> bytes:
    results = experiment.results or {}
    config = experiment.config or {}
    story = _title_block(f"Experiment {experiment.id}", f"{experiment.name} · {dataset.name} · {fmt_dt(experiment.created_at)}")
    story.append(_p("Dataset and labels", H2))
    story.append(
        _kv_table(
            [
                ("Dataset", dataset.name),
                ("Labelled records used", str(results.get("labelled_records", ""))),
                ("Records excluded, no label", str(results.get("skipped_unlabelled", ""))),
                ("Anomaly labels", str(results.get("anomaly_records", ""))),
                ("Normal labels", str(results.get("normal_records", ""))),
                ("Label field", str(results.get("label_field", ""))),
                ("Anomaly values", ", ".join(results.get("anomaly_values", []))),
            ]
        )
    )
    story.append(_p("Configuration", H2))
    story.append(
        _kv_table(
            [
                ("Contamination", str(config.get("contamination", ""))),
                ("Score threshold", str(config.get("threshold", ""))),
                ("Trees", str(config.get("n_estimators", ""))),
                ("Random seed", str(config.get("random_state", ""))),
                ("Baseline z threshold", str(config.get("z_threshold", ""))),
            ]
        )
    )
    story.append(_p("Model comparison", H2))
    rows = []
    for label, key in (("Isolation Forest", "isolation_forest"), ("Statistical baseline", "statistical_baseline")):
        m = results.get(key, {})
        cm = m.get("confusion_matrix", {})
        rows.append(
            [
                label,
                m.get("precision", 0),
                m.get("recall", 0),
                m.get("f1", 0),
                f"{float(m.get('false_positive_rate', 0)) * 100:.2f}%",
                f"TP {cm.get('tp', 0)} / FP {cm.get('fp', 0)} / TN {cm.get('tn', 0)} / FN {cm.get('fn', 0)}",
                f"{m.get('processing_ms', 0)} ms",
            ]
        )
    story.append(_data_table(["Method", "Precision", "Recall", "F1", "FPR", "Confusion matrix", "Time"], rows, [30 * mm, 19 * mm, 16 * mm, 14 * mm, 16 * mm, 55 * mm, 20 * mm]))
    story.append(Spacer(1, 3 * mm))
    story.append(_p("Interpretation", H2))
    story.append(_p(results.get("method_note", "Unsupervised metrics only."), BODY))
    story.append(_p("Methodology and limitations", H2))
    story.append(
        _p(
            "Both detectors run without labels. Supervised metrics are calculated after detection by comparing "
            "flags with the supplied label column. Results depend on label quality, class balance, contamination, "
            "threshold and random seed. A high score on synthetic data does not establish production accuracy.",
            SMALL,
        )
    )
    return _build(story, f"TraceLens experiment {experiment.id}")


def findings_csv(findings) -> bytes:
    headers = ["id", "run_id", "dataset_id", "record_index", "event_time", "severity", "score", "baseline_score", "status", "method", "top_feature", "top_feature_value", "top_feature_z"]
    lines = [",".join(headers)]
    for f in findings:
        top = (f.explanation or [{}])[0]
        row = [
            f.id, f.run_id, f.dataset_id, f.record_index,
            f.event_time.isoformat() if f.event_time else "",
            f.severity, f.score, f.baseline_score, f.status, f.method,
            top.get("feature", ""), top.get("value", ""), top.get("robust_z", ""),
        ]
        lines.append(",".join('"' + sanitize_csv_cell(v).replace('"', '""') + '"' for v in row))
    return ("\n".join(lines) + "\n").encode("utf-8")


def records_csv(dataset) -> bytes:
    names = [c["name"] for c in dataset.columns]
    lines = [",".join('"' + sanitize_csv_cell(n).replace('"', '""') + '"' for n in names)]
    for row in dataset.rows:
        line = []
        for name in names:
            value = sanitize_csv_cell(row.get(name))
            line.append('"' + value.replace('"', '""') + '"')
        lines.append(",".join(line))
    return ("\n".join(lines) + "\n").encode("utf-8")


def experiments_csv(experiments) -> bytes:
    lines = ["experiment_id,name,dataset_id,created_at,method,precision,recall,f1,false_positive_rate,tp,fp,tn,fn,processing_ms"]
    for exp in experiments:
        res = exp.results or {}
        for label, key in (("isolation_forest", "isolation_forest"), ("statistical_baseline", "statistical_baseline")):
            m = res.get(key, {})
            cm = m.get("confusion_matrix", {})
            row = [
                exp.id, exp.name, exp.dataset_id,
                exp.created_at.isoformat() if exp.created_at else "",
                label, m.get("precision", ""), m.get("recall", ""), m.get("f1", ""),
                m.get("false_positive_rate", ""), cm.get("tp", ""), cm.get("fp", ""),
                cm.get("tn", ""), cm.get("fn", ""), m.get("processing_ms", ""),
            ]
            lines.append(",".join('"' + sanitize_csv_cell(v).replace('"', '""') + '"' for v in row))
    return ("\n".join(lines) + "\n").encode("utf-8")
