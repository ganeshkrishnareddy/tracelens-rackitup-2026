"""Shared helpers for API routers."""
from datetime import datetime, timezone
from uuid import uuid4

import pandas as pd
from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import AuditEvent, Dataset


def new_id(prefix: str) -> str:
    return f"{prefix}{uuid4().hex[:10]}"


def audit(db: Session, entity_type: str, entity_id: str, action: str, detail: dict | None = None, actor: str = "demo.analyst") -> None:
    db.add(
        AuditEvent(
            entity_type=entity_type,
            entity_id=entity_id,
            action=action,
            actor=actor,
            detail=detail or {},
        )
    )


def get_dataset_or_404(db: Session, dataset_id: str) -> Dataset:
    dataset = db.get(Dataset, dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    return dataset


def parse_event_time(value, field: str | None):
    if value is None or field is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    try:
        parsed = pd.to_datetime(text, errors="coerce", utc=True)
    except (ValueError, TypeError):
        return None
    if parsed is None or pd.isna(parsed):
        return None
    return parsed.to_pydatetime().astimezone(timezone.utc)


def display_time(value) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def paginate(query, page: int, page_size: int):
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    return items, total
