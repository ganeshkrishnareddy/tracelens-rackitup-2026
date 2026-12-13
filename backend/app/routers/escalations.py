"""Escalation queue and audit history."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import AuditEvent, Escalation, Finding, Investigation
from ..schemas import EscalationUpdate
from ..serializers import audit_dto, escalation_dto
from .common import audit

router = APIRouter(prefix="/escalations", tags=["escalations"])

ALLOWED_TRANSITIONS = {
    "open": {"in_review", "resolved", "closed"},
    "in_review": {"resolved", "closed"},
    "resolved": {"closed", "open"},
    "closed": {"open"},
}


def _get(db: Session, escalation_id: str) -> Escalation:
    esc = db.get(Escalation, escalation_id)
    if esc is None:
        raise HTTPException(status_code=404, detail="Escalation not found.")
    return esc


def _detail(db: Session, esc: Escalation) -> dict:
    data = escalation_dto(esc)
    investigation = db.get(Investigation, esc.investigation_id)
    finding = db.get(Finding, esc.finding_id)
    data["investigation_title"] = investigation.title if investigation else None
    data["assigned_to"] = investigation.assigned_to if investigation else None
    data["finding"] = {
        "id": finding.id,
        "severity": finding.severity,
        "score": finding.score,
        "status": finding.status,
        "event_time": finding.event_time.isoformat() if finding and finding.event_time else None,
        "host": (finding.record or {}).get("host") if finding else None,
        "top_evidence": (finding.explanation or [None])[0] if finding else None,
    } if finding else None
    events = (
        db.query(AuditEvent)
        .filter(AuditEvent.entity_id.in_([esc.id, esc.investigation_id]))
        .order_by(AuditEvent.created_at.desc())
        .limit(40)
        .all()
    )
    data["audit"] = [audit_dto(e) for e in events]
    return data


@router.get("")
def list_escalations(
    status: str | None = None,
    priority: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(Escalation)
    if status:
        query = query.filter(Escalation.status == status)
    if priority:
        query = query.filter(Escalation.priority == priority)
    total = query.count()
    items = query.order_by(Escalation.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [_detail(db, e) for e in items], "total": total, "page": page, "page_size": page_size}


@router.get("/{escalation_id}")
def get_escalation(escalation_id: str, db: Session = Depends(get_db)):
    return _detail(db, _get(db, escalation_id))


@router.patch("/{escalation_id}")
def update_escalation(escalation_id: str, payload: EscalationUpdate, db: Session = Depends(get_db)):
    esc = _get(db, escalation_id)
    if payload.priority is not None:
        esc.priority = payload.priority
    if payload.status is not None and payload.status != esc.status:
        if payload.status not in ALLOWED_TRANSITIONS.get(esc.status, set()):
            raise HTTPException(status_code=409, detail=f"Cannot move an escalation from {esc.status} to {payload.status}.")
        if payload.status in ("resolved", "closed"):
            resolution = payload.resolution or esc.resolution
            if not resolution or not resolution.strip():
                raise HTTPException(status_code=422, detail="A resolution note is required to resolve or close an escalation.")
            esc.resolution = resolution.strip()
            inv = db.get(Investigation, esc.investigation_id)
            finding = db.get(Finding, esc.finding_id)
            if inv:
                inv.status = "resolved"
            if finding:
                finding.status = "resolved"
        if payload.status == "open":
            inv = db.get(Investigation, esc.investigation_id)
            finding = db.get(Finding, esc.finding_id)
            if inv:
                inv.status = "escalated"
            if finding:
                finding.status = "escalated"
        esc.status = payload.status
        audit(db, "escalation", esc.id, "status_changed", {"status": esc.status})
    if payload.resolution is not None:
        esc.resolution = payload.resolution.strip()
    audit(db, "escalation", esc.id, "updated")
    db.commit()
    db.refresh(esc)
    return _detail(db, esc)
