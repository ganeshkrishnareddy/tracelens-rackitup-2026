"""Overview metrics. Every value is derived from persisted records."""
from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Dataset, DetectionRun, Finding, Investigation
from ..serializers import finding_summary, investigation_summary
from .common import display_time

router = APIRouter(prefix="/overview", tags=["overview"])

SEVERITIES = ["critical", "high", "medium", "low"]


@router.get("")
def overview(
    dataset_id: str | None = None,
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    since = now - timedelta(days=days)

    datasets = db.query(Dataset).order_by(Dataset.created_at.desc()).all()
    if dataset_id:
        datasets = [d for d in datasets if d.id == dataset_id]
    dataset_ids = [d.id for d in datasets]

    findings = []
    runs = []
    investigations = []
    latest_runs = []
    findings_all_time = 0
    if dataset_ids:
        runs = (
            db.query(DetectionRun)
            .filter(DetectionRun.dataset_id.in_(dataset_ids))
            .order_by(DetectionRun.created_at.desc())
            .limit(100)
            .all()
        )
        # The dashboard reflects the current state: the latest run of each dataset.
        # Older runs stay available in Detection and Reports without double-counting records.
        for dataset in datasets:
            latest = next((run for run in runs if run.dataset_id == dataset.id), None)
            if latest:
                latest_runs.append(latest)
        latest_run_ids = [run.id for run in latest_runs]
        if latest_run_ids:
            findings = (
                db.query(Finding)
                .filter(Finding.run_id.in_(latest_run_ids))
                .order_by(Finding.created_at.desc())
                .limit(20000)
                .all()
            )
        findings_all_time = (
            db.query(Finding).filter(Finding.dataset_id.in_(dataset_ids)).count()
        )
        investigations = (
            db.query(Investigation)
            .join(Finding, Investigation.finding_id == Finding.id)
            .filter(Finding.dataset_id.in_(dataset_ids))
            .order_by(Investigation.updated_at.desc())
            .limit(100)
            .all()
        )

    findings_in_window = [f for f in findings if (t := display_time(f.created_at)) and t >= since]
    severity_counts = Counter(f.severity for f in findings_in_window)
    status_counts = Counter(f.status for f in findings_in_window)
    total_records = sum(d.row_count for d in datasets)
    scored_records = sum(r.records_scored for r in latest_runs)
    baseline_flags = sum(int((r.summary or {}).get("statistical_baseline_flagged", 0)) for r in latest_runs)

    trend_counter: Counter = Counter()
    for finding in findings_in_window:
        stamp = display_time(finding.event_time or finding.created_at)
        if stamp:
            trend_counter[stamp.date().isoformat()] += 1
    trend = [{"date": day, "count": trend_counter[day]} for day in sorted(trend_counter)]

    dataset_names = {d.id: d.name for d in datasets}
    recent_runs = []
    for run in runs[:6]:
        recent_runs.append(
            {
                "id": run.id,
                "dataset_id": run.dataset_id,
                "dataset_name": dataset_names.get(run.dataset_id),
                "flagged_count": run.flagged_count,
                "records_scored": run.records_scored,
                "duration_ms": run.duration_ms,
                "created_at": run.created_at.isoformat() if run.created_at else None,
                "threshold": (run.config or {}).get("threshold"),
            }
        )

    return {
        "window_days": days,
        "dataset_id": dataset_id,
        "totals": {
            "datasets": len(datasets),
            "records_processed": total_records,
            "records_scored": scored_records,
            "runs": len(runs),
            "findings": len(findings_in_window),
            "findings_all_time": findings_all_time,
            "critical": severity_counts.get("critical", 0),
            "high": severity_counts.get("high", 0),
            "medium": severity_counts.get("medium", 0),
            "low": severity_counts.get("low", 0),
            "detection_rate": round(len(findings_in_window) / total_records * 100, 2) if total_records else 0.0,
            "open": status_counts.get("new", 0) + status_counts.get("investigating", 0),
            "escalated": status_counts.get("escalated", 0),
            "resolved": status_counts.get("resolved", 0),
            "investigations": len(investigations),
        },
        "severity_distribution": [{"severity": s, "count": severity_counts.get(s, 0)} for s in SEVERITIES],
        "status_distribution": [
            {"status": s, "count": status_counts.get(s, 0)}
            for s in ["new", "investigating", "escalated", "resolved"]
        ],
        "method_distribution": [
            {"method": "isolation_forest", "count": len(findings_in_window)},
            {"method": "statistical_baseline", "count": baseline_flags},
        ],
        "trend": trend,
        "recent_runs": recent_runs,
        "recent_findings": [finding_summary(f) for f in findings_in_window[:6]],
        "recent_investigations": [investigation_summary(i) for i in investigations[:6]],
        "datasets": [
            {
                "id": d.id,
                "name": d.name,
                "source": d.source,
                "row_count": d.row_count,
                "created_at": d.created_at.isoformat() if d.created_at else None,
            }
            for d in datasets[:8]
        ],
        "method_note": "Isolation Forest is the primary detector. The statistical baseline is an interpretable comparison.",
    }
