"""Findings, evidence, timeline and status controls."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import AuditEvent, Dataset, DetectionRun, Escalation, Finding, Investigation, InvestigationNote
from ..schemas import FindingStatusUpdate
from ..serializers import finding_detail, finding_summary
from ..services.correlation import related_findings
from ..services.detector import recommended_steps
from .common import audit

router = APIRouter(prefix="/findings", tags=["findings"])


def _get_finding(db: Session, finding_id: str) -> Finding:
    finding = db.get(Finding, finding_id)
    if finding is None:
        raise HTTPException(status_code=404, detail="Finding not found.")
    return finding


@router.get("")
def list_findings(
    dataset_id: str | None = None,
    run_id: str | None = None,
    severity: str | None = None,
    status: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    sort: str = Query("score", pattern="^(score|time|severity)$"),
    db: Session = Depends(get_db),
):
    query = db.query(Finding)
    if dataset_id:
        query = query.filter(Finding.dataset_id == dataset_id)
    if run_id:
        query = query.filter(Finding.run_id == run_id)
    if severity:
        query = query.filter(Finding.severity == severity)
    if status:
        query = query.filter(Finding.status == status)
    if sort == "time":
        query = query.order_by(Finding.event_time.desc().nullslast())
    elif sort == "severity":
        query = query.order_by(Finding.severity.asc(), Finding.score.desc())
    else:
        query = query.order_by(Finding.score.desc())
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    return {
        "items": [finding_summary(f) for f in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/{finding_id}")
def get_finding(finding_id: str, db: Session = Depends(get_db)):
    finding = _get_finding(db, finding_id)
    dataset = db.get(Dataset, finding.dataset_id)
    run = db.get(DetectionRun, finding.run_id)
    investigation = finding.investigation
    data = finding_detail(finding, investigation)
    data["dataset"] = {
        "id": dataset.id,
        "name": dataset.name,
        "source": dataset.source,
        "timestamp_field": dataset.timestamp_field,
        "row_count": dataset.row_count,
    } if dataset else None
    data["run"] = {
        "id": run.id,
        "created_at": run.created_at.isoformat() if run and run.created_at else None,
        "config": run.config if run else {},
        "summary": run.summary if run else {},
    } if run else None
    data["investigation"] = None
    if investigation:
        data["investigation"] = {
            "id": investigation.id,
            "title": investigation.title,
            "status": investigation.status,
            "priority": investigation.priority,
            "assigned_to": investigation.assigned_to,
            "summary": investigation.summary,
            "resolution": investigation.resolution,
            "created_at": investigation.created_at.isoformat() if investigation.created_at else None,
            "notes": [
                {"id": n.id, "author": n.author, "content": n.content, "created_at": n.created_at.isoformat() if n.created_at else None}
                for n in investigation.notes
            ],
            "escalations": [
                {
                    "id": e.id,
                    "priority": e.priority,
                    "status": e.status,
                    "summary": e.summary,
                    "resolution": e.resolution,
                    "created_at": e.created_at.isoformat() if e.created_at else None,
                }
                for e in investigation.escalations
            ],
        }
    data["recommended_steps"] = recommended_steps(finding.explanation or [], finding.record or {})
    return data


@router.get("/{finding_id}/related")
def get_related(
    finding_id: str,
    window_minutes: int = Query(15, ge=1, le=1440),
    db: Session = Depends(get_db),
):
    finding = _get_finding(db, finding_id)
    return related_findings(db, finding, window_minutes=window_minutes)


@router.get("/{finding_id}/timeline")
def get_timeline(finding_id: str, db: Session = Depends(get_db)):
    finding = _get_finding(db, finding_id)
    events = []
    if finding.event_time:
        events.append(
            {
                "time": finding.event_time.isoformat(),
                "kind": "detection",
                "title": f"Anomaly detected ({finding.severity})",
                "detail": f"Isolation Forest relative score {finding.score:.3f}; baseline score {finding.baseline_score:.3f}.",
            }
        )
    related = related_findings(db, finding, window_minutes=60)["related"]
    for item in related[:12]:
        if item["event_time"]:
            events.append(
                {
                    "time": item["event_time"],
                    "kind": "related",
                    "title": f"Related finding {item['id']} ({item['severity']})",
                    "detail": "Shared values: " + ", ".join(f"{s['field']}={s['value']}" for s in item["shared_values"]),
                }
            )
    investigation = finding.investigation
    if investigation:
        events.append(
            {
                "time": investigation.created_at.isoformat() if investigation.created_at else "",
                "kind": "investigation",
                "title": f"Investigation opened by {investigation.assigned_to or 'analyst'}",
                "detail": investigation.title,
            }
        )
        for note in investigation.notes:
            events.append(
                {
                    "time": note.created_at.isoformat() if note.created_at else "",
                    "kind": "note",
                    "title": f"Note added by {note.author}",
                    "detail": note.content,
                }
            )
        for esc in investigation.escalations:
            if esc.created_at:
                events.append(
                    {
                        "time": esc.created_at.isoformat(),
                        "kind": "escalation",
                        "title": f"Escalated with {esc.priority} priority",
                        "detail": esc.summary,
                    }
                )
            if esc.resolution:
                events.append(
                    {
                        "time": esc.updated_at.isoformat() if esc.updated_at else "",
                        "kind": "escalation",
                        "title": f"Escalation {esc.status}",
                        "detail": esc.resolution,
                    }
                )
    audit_events = (
        db.query(AuditEvent)
        .filter(AuditEvent.entity_id.in_([finding.id, investigation.id] if investigation else [finding.id]))
        .order_by(AuditEvent.created_at.desc())
        .limit(30)
        .all()
    )
    for event in audit_events:
        events.append(
            {
                "time": event.created_at.isoformat() if event.created_at else "",
                "kind": "audit",
                "title": f"{event.action.replace('_', ' ').capitalize()}",
                "detail": f"{event.entity_type} {event.entity_id} by {event.actor}",
            }
        )
    events = [e for e in events if e["time"]]
    events.sort(key=lambda e: e["time"])
    return {"events": events}


@router.patch("/{finding_id}/status")
def update_status(finding_id: str, payload: FindingStatusUpdate, db: Session = Depends(get_db)):
    finding = _get_finding(db, finding_id)
    investigation = finding.investigation
    new_status = payload.status
    if new_status == "escalated":
        has_open_escalation = investigation and any(e.status in ("open", "in_review") for e in investigation.escalations)
        if not has_open_escalation:
            raise HTTPException(status_code=409, detail="Create an escalation before marking a finding as escalated.")
    finding.status = new_status
    if investigation:
        if new_status == "resolved" and investigation.status != "resolved":
            if not (investigation.resolution or "").strip():
                raise HTTPException(status_code=409, detail="Add a resolution note before resolving the investigation.")
            investigation.status = "resolved"
        elif new_status == "investigating" and investigation.status in ("resolved", "escalated"):
            investigation.status = "investigating"
        elif new_status == "escalated":
            investigation.status = "escalated"
    audit(db, "finding", finding.id, "status_changed", {"status": new_status})
    db.commit()
    return finding_detail(finding, investigation)
