"""Reproducible model experiments with honest supervised metrics."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Experiment
from ..schemas import ExperimentRequest
from ..serializers import experiment_dto
from ..services.evaluator import EvaluationError, evaluate
from .common import audit, get_dataset_or_404, new_id

router = APIRouter(prefix="/experiments", tags=["experiments"])


@router.get("")
def list_experiments(
    dataset_id: str | None = None,
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(Experiment)
    if dataset_id:
        query = query.filter(Experiment.dataset_id == dataset_id)
    items = query.order_by(Experiment.created_at.desc()).limit(limit).all()
    return {"items": [experiment_dto(e) for e in items], "total": len(items)}


@router.post("", status_code=201)
def create_experiment(payload: ExperimentRequest, db: Session = Depends(get_db)):
    dataset = get_dataset_or_404(db, payload.dataset_id)
    label_field = payload.label_field or dataset.label_field
    if not label_field:
        raise HTTPException(status_code=422, detail="No ground-truth label column was found. Choose a label field first.")
    if label_field not in {c["name"] for c in dataset.columns}:
        raise HTTPException(status_code=422, detail="The label field is not a column in this dataset.")
    try:
        results = evaluate(
            dataset.rows or [],
            dataset.numeric_features or [],
            label_field,
            payload.anomaly_values,
            payload.config,
        )
    except EvaluationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    dataset.label_field = label_field
    dataset.anomaly_values = [v.strip() for v in payload.anomaly_values if v.strip()]
    experiment = Experiment(
        id=new_id("EXP-"),
        name=payload.name.strip(),
        dataset_id=dataset.id,
        status="completed",
        config=payload.config.model_dump(),
        results=results,
        duration_ms=results.get("processing_ms", 0),
    )
    db.add(experiment)
    audit(db, "experiment", experiment.id, "completed", {"dataset_id": dataset.id, "label_field": label_field})
    db.commit()
    db.refresh(experiment)
    return experiment_dto(experiment)


@router.get("/{experiment_id}")
def get_experiment(experiment_id: str, db: Session = Depends(get_db)):
    experiment = db.get(Experiment, experiment_id)
    if experiment is None:
        raise HTTPException(status_code=404, detail="Experiment not found.")
    data = experiment_dto(experiment)
    dataset = experiment.dataset if hasattr(experiment, "dataset") else None
    data["dataset_name"] = dataset.name if dataset else None
    return data
