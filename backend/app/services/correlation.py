"""Defensible correlation between findings.

Two findings are related only when they share an exact categorical value
(for example the same host) AND fall inside the configured time window.
Time proximity alone is never enough.
"""
from datetime import timezone

from sqlalchemy.orm import Session

from ..models import Dataset, Finding

MAX_CANDIDATES = 3000
KEY_LIMIT = 6


def key_fields(dataset: Dataset) -> list[str]:
    keys = []
    for column in dataset.columns or []:
        name = column.get("name")
        if name == dataset.label_field:
            continue  # ground truth must never drive correlation
        if column.get("type") == "categorical" and 2 <= int(column.get("unique", 0)) <= 200:
            keys.append(name)
    return keys[:KEY_LIMIT]


def related_findings(db: Session, finding: Finding, window_minutes: int = 15) -> dict:
    dataset = db.get(Dataset, finding.dataset_id)
    if dataset is None:
        return {"criteria": "No dataset is available.", "fields": [], "window_minutes": window_minutes, "related": []}

    fields = key_fields(dataset)
    candidates = (
        db.query(Finding)
        .filter(Finding.dataset_id == finding.dataset_id, Finding.id != finding.id)
        .limit(MAX_CANDIDATES)
        .all()
    )

    def as_utc(value):
        if value is None:
            return None
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)

    related = []
    anchor = as_utc(finding.event_time)
    for other in candidates:
        if other.record_index == finding.record_index:
            continue  # the same source record flagged by another run is not a second event
        shared = []
        for field in fields:
            left = str(finding.record.get(field, "") or "").strip()
            right = str(other.record.get(field, "") or "").strip()
            if left and left.lower() == right.lower():
                shared.append({"field": field, "value": left})
        if not shared:
            continue
        other_time = as_utc(other.event_time)
        delta_minutes = None
        if anchor and other_time:
            delta_minutes = round(abs((other_time - anchor).total_seconds()) / 60.0, 1)
            if delta_minutes > window_minutes:
                continue
        related.append(
            {
                "id": other.id,
                "severity": other.severity,
                "score": other.score,
                "status": other.status,
                "event_time": other.event_time.isoformat() if other.event_time else None,
                "delta_minutes": delta_minutes,
                "shared_values": shared,
                "record": {
                    key: other.record.get(key)
                    for key in ["host", "user", "source_ip", "event_type", "timestamp"]
                    if key in other.record
                },
            }
        )

    related.sort(key=lambda item: (item["delta_minutes"] is None, item["delta_minutes"] or 0))
    criteria = (
        "Findings are related only when they share at least one exact categorical value "
        f"({', '.join(fields) if fields else 'no categorical fields available'}) and occur within "
        f"{window_minutes} minutes of this event. Shared timing alone does not create a relation, and "
        "a relation does not prove a common cause."
    )
    return {
        "criteria": criteria,
        "fields": fields,
        "window_minutes": window_minutes,
        "related": related[:20],
    }
