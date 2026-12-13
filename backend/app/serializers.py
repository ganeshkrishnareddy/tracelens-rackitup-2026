"""Convert database rows into stable API dictionaries."""
from .models import (
    AuditEvent,
    Dataset,
    DetectionRun,
    Escalation,
    Experiment,
    Finding,
    Investigation,
    InvestigationNote,
)


def iso(value):
    if not value:
        return None
    if value.tzinfo is None:
        return value.isoformat() + "+00:00"
    return value.isoformat()


def dataset_summary(dataset: Dataset) -> dict:
    return {
        "id": dataset.id,
        "name": dataset.name,
        "source": dataset.source,
        "original_filename": dataset.original_filename,
        "row_count": dataset.row_count,
        "column_count": dataset.column_count,
        "numeric_features": dataset.numeric_features or [],
        "categorical_fields": dataset.categorical_fields or [],
        "timestamp_field": dataset.timestamp_field,
        "label_field": dataset.label_field,
        "anomaly_values": dataset.anomaly_values or [],
        "quality": dataset.quality or {},
        "created_at": iso(dataset.created_at),
    }


def dataset_detail(dataset: Dataset, preview: int = 40) -> dict:
    data = dataset_summary(dataset)
    data["columns"] = dataset.columns or []
    data["rows_preview"] = (dataset.rows or [])[:preview]
    return data


def run_dto(run: DetectionRun) -> dict:
    return {
        "id": run.id,
        "dataset_id": run.dataset_id,
        "status": run.status,
        "method": run.method,
        "config": run.config or {},
        "summary": run.summary or {},
        "records_scored": run.records_scored,
        "flagged_count": run.flagged_count,
        "duration_ms": run.duration_ms,
        "error": run.error,
        "created_at": iso(run.created_at),
    }


def finding_summary(finding: Finding) -> dict:
    top = (finding.explanation or [None])[0]
    return {
        "id": finding.id,
        "run_id": finding.run_id,
        "dataset_id": finding.dataset_id,
        "record_index": finding.record_index,
        "event_time": iso(finding.event_time),
        "severity": finding.severity,
        "score": finding.score,
        "baseline_score": finding.baseline_score,
        "method": finding.method,
        "status": finding.status,
        "top_evidence": top,
        "record": {
            key: finding.record.get(key)
            for key in ["timestamp", "host", "user", "source_ip", "event_type", "bytes_out", "cpu_pct", "login_attempts", "duration_ms"]
            if key in (finding.record or {})
        },
    }


def finding_detail(finding: Finding, investigation: Investigation | None = None) -> dict:
    data = finding_summary(finding)
    data["explanation"] = finding.explanation or []
    data["record"] = finding.record or {}
    data["investigation_id"] = investigation.id if investigation else None
    return data


def note_dto(note: InvestigationNote) -> dict:
    return {
        "id": note.id,
        "investigation_id": note.investigation_id,
        "author": note.author,
        "content": note.content,
        "created_at": iso(note.created_at),
    }


def escalation_dto(esc: Escalation) -> dict:
    return {
        "id": esc.id,
        "investigation_id": esc.investigation_id,
        "finding_id": esc.finding_id,
        "priority": esc.priority,
        "summary": esc.summary,
        "status": esc.status,
        "resolution": esc.resolution,
        "created_at": iso(esc.created_at),
        "updated_at": iso(esc.updated_at),
    }


def investigation_summary(inv: Investigation) -> dict:
    finding = inv.finding
    return {
        "id": inv.id,
        "finding_id": inv.finding_id,
        "title": inv.title,
        "summary": inv.summary,
        "assigned_to": inv.assigned_to,
        "priority": inv.priority,
        "status": inv.status,
        "resolution": inv.resolution,
        "created_at": iso(inv.created_at),
        "updated_at": iso(inv.updated_at),
        "note_count": len(inv.notes),
        "severity": finding.severity if finding else None,
        "score": finding.score if finding else None,
        "event_time": iso(finding.event_time) if finding else None,
        "host": (finding.record or {}).get("host") if finding else None,
        "dataset_id": finding.dataset_id if finding else None,
        "escalation_count": len(inv.escalations),
    }


def investigation_detail(inv: Investigation) -> dict:
    data = investigation_summary(inv)
    data["notes"] = [note_dto(n) for n in inv.notes]
    data["escalations"] = [escalation_dto(e) for e in inv.escalations]
    data["finding"] = finding_detail(inv.finding, inv) if inv.finding else None
    return data


def audit_dto(event: AuditEvent) -> dict:
    return {
        "id": event.id,
        "entity_type": event.entity_type,
        "entity_id": event.entity_id,
        "action": event.action,
        "actor": event.actor,
        "detail": event.detail or {},
        "created_at": iso(event.created_at),
    }


def experiment_dto(exp: Experiment, include_results: bool = True) -> dict:
    data = {
        "id": exp.id,
        "name": exp.name,
        "dataset_id": exp.dataset_id,
        "status": exp.status,
        "config": exp.config or {},
        "duration_ms": exp.duration_ms,
        "error": exp.error,
        "created_at": iso(exp.created_at),
    }
    if include_results:
        data["results"] = exp.results or {}
    return data
