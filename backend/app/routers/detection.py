"""Detection run execution and comparison."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import DetectionRun, Finding
from ..schemas import DetectionRunRequest
from ..serializers import run_dto
from ..services.detector import DetectionError, run_detection
from .common import audit, get_dataset_or_404, new_id, parse_event_time

router = APIRouter(prefix="/detection", tags=["detection"])


@router.post("/runs", status_code=201)
def create_run(payload: DetectionRunRequest, db: Session = Depends(get_db)):
    dataset = get_dataset_or_404(db, payload.dataset_id)
    try:
        outcome = run_detection(dataset.rows or [], dataset.numeric_features or [], payload.config)
    except DetectionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    summary = outcome["summary"]
    run_id = new_id("run_")
    run = DetectionRun(
        id=run_id,
        dataset_id=dataset.id,
        status="completed",
        method="isolation_forest",
        config=payload.config.model_dump(),
        summary=summary,
        records_scored=len(dataset.rows or []),
        flagged_count=summary["isolation_forest_flagged"],
        duration_ms=outcome["duration_ms"],
    )
    db.add(run)

    flagged = [r for r in outcome["results"] if r["flagged"]]
    flagged.sort(key=lambda item: item["score"], reverse=True)
    truncated = max(0, len(flagged) - 2000)
    if truncated:
        summary["findings_truncated"] = truncated
        run.summary = summary
    for result in flagged[:2000]:
        record = dataset.rows[result["record_index"]]
        db.add(
            Finding(
                id=new_id("FND-"),
                run_id=run_id,
                dataset_id=dataset.id,
                record_index=result["record_index"],
                event_time=parse_event_time(record.get(dataset.timestamp_field), dataset.timestamp_field),
                severity=result["severity"],
                score=result["score"],
                baseline_score=result["baseline_score"],
                method="isolation_forest",
                status="new",
                explanation=result["evidence"],
                record=record,
            )
        )
    audit(
        db,
        "detection_run",
        run_id,
        "completed",
        {
            "dataset_id": dataset.id,
            "records": run.records_scored,
            "flagged": run.flagged_count,
            "threshold": payload.config.threshold,
            "contamination": payload.config.contamination,
        },
    )
    db.commit()
    db.refresh(run)
    data = run_dto(run)
    data["findings_created"] = len(flagged[:2000])
    return data


@router.get("/runs")
def list_runs(
    dataset_id: str | None = Query(None),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(DetectionRun)
    if dataset_id:
        query = query.filter(DetectionRun.dataset_id == dataset_id)
    runs = query.order_by(DetectionRun.created_at.desc()).limit(limit).all()
    return {"items": [run_dto(r) for r in runs], "total": len(runs)}


@router.get("/runs/{run_id}")
def get_run(run_id: str, db: Session = Depends(get_db)):
    run = db.get(DetectionRun, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Detection run not found.")
    data = run_dto(run)
    comparison = {
        "agreement": run.summary.get("agreement", {}),
        "isolation_forest_flagged": run.summary.get("isolation_forest_flagged", 0),
        "statistical_baseline_flagged": run.summary.get("statistical_baseline_flagged", 0),
        "timings_ms": run.summary.get("timings_ms", {}),
        "note": (
            "Isolation Forest scores multivariate isolation. The statistical baseline flags any record "
            "with a robust z-score above its threshold. Agreement shows where both methods agree."
        ),
    }
    data["comparison"] = comparison
    data["dataset_name"] = run.dataset.name if run.dataset else None
    return data


@router.delete("/runs/{run_id}", status_code=204)
def delete_run(run_id: str, db: Session = Depends(get_db)):
    from fastapi import Response
    run = db.get(DetectionRun, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Detection run not found.")
    audit(db, "detection_run", run.id, "deleted")
    db.delete(run)
    db.commit()
    return Response(status_code=204)
