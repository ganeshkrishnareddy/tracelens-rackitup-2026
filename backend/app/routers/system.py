"""Health, configuration and audit endpoints."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..schemas import HealthResponse
from ..serializers import audit_dto
from ..models import AuditEvent

router = APIRouter(tags=["system"])


def health_payload(db: Session) -> HealthResponse:
    database = "ok"
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        database = "unavailable"
    return HealthResponse(
        status="ok" if database == "ok" else "degraded",
        database=database,
        version=settings.version,
        environment=settings.environment,
        time=datetime.now(timezone.utc),
    )


@router.get("/health", response_model=HealthResponse)
def health(db: Session = Depends(get_db)):
    return health_payload(db)


@router.get("/system")
def system_info():
    return {
        "name": "TraceLens",
        "version": settings.version,
        "environment": settings.environment,
        "limits": {
            "max_upload_mb": settings.max_upload_mb,
            "max_rows": settings.max_rows,
            "max_columns": settings.max_columns,
            "rate_limit_per_minute": settings.rate_limit_per_minute,
        },
        "detection_defaults": {
            "contamination": 0.05,
            "threshold": 0.65,
            "n_estimators": 200,
            "random_state": 42,
            "z_threshold": 3.5,
        },
        "models": [
            {"name": "Isolation Forest", "library": "scikit-learn", "role": "primary unsupervised detector"},
            {"name": "Robust z-score baseline", "library": "NumPy", "role": "interpretable statistical comparison"},
        ],
        "score_note": "Anomaly scores are relative scores between 0 and 1. They are not calibrated probabilities.",
        "access_note": "TraceLens runs in guided demonstration mode. No account is required and no personal data is collected.",
        "methods_note": "Findings are hypotheses supported by evidence. They are not proof of compromise.",
    }


@router.get("/audit")
def audit_feed(limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db)):
    events = db.query(AuditEvent).order_by(AuditEvent.created_at.desc()).limit(limit).all()
    return {"items": [audit_dto(e) for e in events], "total": len(events)}
