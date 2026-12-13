"""Investigation workspace: creation, notes, status and escalation."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Escalation, Finding, Investigation, InvestigationNote
from ..schemas import EscalationCreate, InvestigationCreate, InvestigationUpdate, NoteCreate
from ..serializers import investigation_detail, investigation_summary
from .common import audit, new_id

router = APIRouter(prefix="/investigations", tags=["investigations"])

ALLOWED_TRANSITIONS = {
    "open": {"investigating", "escalated", "resolved"},
    "investigating": {"escalated", "resolved"},
    "escalated": {"investigating", "resolved"},
    "resolved": {"open", "investigating"},
}


def _get(db: Session, investigation_id: str) -> Investigation:
    inv = db.get(Investigation, investigation_id)
    if inv is None:
        raise HTTPException(status_code=404, detail="Investigation not found.")
    return inv


@router.get("")
def list_investigations(
    status: str | None = None,
    dataset_id: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(Investigation)
    if status:
        query = query.filter(Investigation.status == status)
    if dataset_id:
        query = query.join(Finding, Investigation.finding_id == Finding.id).filter(Finding.dataset_id == dataset_id)
    total = query.count()
    items = (
        query.order_by(Investigation.updated_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return {"items": [investigation_summary(i) for i in items], "total": total, "page": page, "page_size": page_size}


@router.post("", status_code=201)
def create_investigation(payload: InvestigationCreate, db: Session = Depends(get_db)):
    finding = db.get(Finding, payload.finding_id)
    if finding is None:
        raise HTTPException(status_code=404, detail="Finding not found.")
    if finding.investigation is not None:
        raise HTTPException(status_code=409, detail="This finding already has an investigation.")
    inv = Investigation(
        id=new_id("INV-"),
        finding_id=finding.id,
        title=payload.title.strip(),
        summary=payload.summary.strip(),
        assigned_to=payload.assigned_to,
        priority=payload.priority,
        status="open",
    )
    finding.status = "investigating"
    db.add(inv)
    audit(db, "investigation", inv.id, "created", {"finding_id": finding.id, "title": inv.title})
    audit(db, "finding", finding.id, "investigation_opened", {"investigation_id": inv.id})
    db.commit()
    db.refresh(inv)
    return investigation_detail(inv)


@router.get("/{investigation_id}")
def get_investigation(investigation_id: str, db: Session = Depends(get_db)):
    return investigation_detail(_get(db, investigation_id))


@router.patch("/{investigation_id}")
def update_investigation(investigation_id: str, payload: InvestigationUpdate, db: Session = Depends(get_db)):
    inv = _get(db, investigation_id)
    data = payload.model_dump(exclude_unset=True)
    if "title" in data and data["title"] is not None:
        inv.title = data["title"].strip()
    if "summary" in data and data["summary"] is not None:
        inv.summary = data["summary"].strip()
    if "assigned_to" in data:
        inv.assigned_to = data["assigned_to"]
    if "priority" in data and data["priority"] is not None:
        inv.priority = data["priority"]
    if "status" in data and data["status"] is not None and data["status"] != inv.status:
        new_status = data["status"]
        if new_status not in ALLOWED_TRANSITIONS.get(inv.status, set()):
            raise HTTPException(status_code=409, detail=f"Cannot move an investigation from {inv.status} to {new_status}.")
        if new_status == "resolved":
            resolution = data.get("resolution") or inv.resolution
            if not resolution or not resolution.strip():
                raise HTTPException(status_code=422, detail="A resolution note is required to resolve an investigation.")
            inv.resolution = resolution.strip()
        if new_status == "escalated" and not inv.escalations:
            raise HTTPException(status_code=409, detail="Create an escalation before marking the investigation escalated.")
        inv.status = new_status
        inv.finding.status = {
            "open": "investigating",
            "investigating": "investigating",
            "escalated": "escalated",
            "resolved": "resolved",
        }[new_status]
        audit(db, "investigation", inv.id, "status_changed", {"status": new_status})
    if "resolution" in data and data["resolution"] is not None:
        inv.resolution = data["resolution"].strip()
    audit(db, "investigation", inv.id, "updated", {"fields": sorted(data.keys())})
    db.commit()
    db.refresh(inv)
    return investigation_detail(inv)


@router.post("/{investigation_id}/notes", status_code=201)
def add_note(investigation_id: str, payload: NoteCreate, db: Session = Depends(get_db)):
    inv = _get(db, investigation_id)
    note = InvestigationNote(
        id=new_id("NOTE-"),
        investigation_id=inv.id,
        author=payload.author.strip()[:120] or "demo.analyst",
        content=payload.content.strip(),
    )
    db.add(note)
    audit(db, "investigation", inv.id, "note_added", {"author": note.author})
    db.commit()
    db.refresh(note)
    return {
        "id": note.id,
        "author": note.author,
        "content": note.content,
        "created_at": note.created_at.isoformat() if note.created_at else None,
    }


@router.post("/{investigation_id}/escalate", status_code=201)
def escalate(investigation_id: str, payload: EscalationCreate, db: Session = Depends(get_db)):
    inv = _get(db, investigation_id)
    open_existing = [e for e in inv.escalations if e.status in ("open", "in_review")]
    if open_existing:
        raise HTTPException(status_code=409, detail="This investigation already has an open escalation.")
    esc = Escalation(
        id=new_id("ESC-"),
        investigation_id=inv.id,
        finding_id=inv.finding_id,
        priority=payload.priority,
        summary=payload.summary.strip(),
        status="open",
    )
    inv.status = "escalated"
    inv.finding.status = "escalated"
    db.add(esc)
    audit(db, "escalation", esc.id, "created", {"investigation_id": inv.id, "priority": esc.priority})
    db.commit()
    db.refresh(esc)
    return {
        "id": esc.id,
        "investigation_id": esc.investigation_id,
        "finding_id": esc.finding_id,
        "priority": esc.priority,
        "status": esc.status,
        "summary": esc.summary,
        "created_at": esc.created_at.isoformat() if esc.created_at else None,
    }
