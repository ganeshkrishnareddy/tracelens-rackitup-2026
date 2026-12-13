"""Downloadable PDF and CSV reports built from persisted results."""
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Dataset, DetectionRun, Experiment, Finding, Investigation
from ..services.reports import experiment_report, findings_csv, finding_report, experiments_csv, records_csv, run_report

router = APIRouter(prefix="/reports", tags=["reports"])


def _pdf(payload: bytes, filename: str) -> Response:
    return Response(
        content=payload,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/finding/{finding_id}.pdf")
def finding_pdf(finding_id: str, db: Session = Depends(get_db)):
    finding = db.get(Finding, finding_id)
    if finding is None:
        raise HTTPException(status_code=404, detail="Finding not found.")
    run = db.get(DetectionRun, finding.run_id)
    dataset = db.get(Dataset, finding.dataset_id)
    if run is None or dataset is None:
        raise HTTPException(status_code=409, detail="The finding has no dataset or run context.")
    investigation = finding.investigation
    notes = investigation.notes if investigation else []
    escalations = investigation.escalations if investigation else []
    payload = finding_report(finding, run, dataset, investigation, notes, escalations)
    return _pdf(payload, f"tracelens-finding-{finding.id}.pdf")


@router.get("/run/{run_id}.pdf")
def run_pdf(run_id: str, db: Session = Depends(get_db)):
    run = db.get(DetectionRun, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Detection run not found.")
    dataset = db.get(Dataset, run.dataset_id)
    if dataset is None:
        raise HTTPException(status_code=409, detail="The run has no dataset.")
    findings = db.query(Finding).filter(Finding.run_id == run.id).order_by(Finding.score.desc()).all()
    return _pdf(run_report(run, dataset, findings), f"tracelens-detection-{run.id}.pdf")


@router.get("/investigation/{investigation_id}.pdf")
def investigation_pdf(investigation_id: str, db: Session = Depends(get_db)):
    investigation = db.get(Investigation, investigation_id)
    if investigation is None:
        raise HTTPException(status_code=404, detail="Investigation not found.")
    finding = investigation.finding
    run = db.get(DetectionRun, finding.run_id) if finding else None
    dataset = db.get(Dataset, finding.dataset_id) if finding else None
    if finding is None or run is None or dataset is None:
        raise HTTPException(status_code=409, detail="The investigation has no dataset or run context.")
    payload = finding_report(finding, run, dataset, investigation, investigation.notes, investigation.escalations)
    return _pdf(payload, f"tracelens-investigation-{investigation.id}.pdf")


@router.get("/experiment/{experiment_id}.pdf")
def experiment_pdf(experiment_id: str, db: Session = Depends(get_db)):
    experiment = db.get(Experiment, experiment_id)
    if experiment is None:
        raise HTTPException(status_code=404, detail="Experiment not found.")
    dataset = db.get(Dataset, experiment.dataset_id)
    if dataset is None:
        raise HTTPException(status_code=409, detail="The experiment has no dataset.")
    return _pdf(experiment_report(experiment, dataset), f"tracelens-experiment-{experiment.id}.pdf")


@router.get("/findings.csv")
def findings_export(
    run_id: str | None = None,
    dataset_id: str | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(Finding)
    if run_id:
        query = query.filter(Finding.run_id == run_id)
    if dataset_id:
        query = query.filter(Finding.dataset_id == dataset_id)
    findings = query.order_by(Finding.score.desc()).limit(20000).all()
    return Response(
        content=findings_csv(findings),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="tracelens-findings.csv"'},
    )


@router.get("/records.csv")
def records_export(dataset_id: str = Query(...), db: Session = Depends(get_db)):
    dataset = db.get(Dataset, dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    return Response(
        content=records_csv(dataset),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="tracelens-{dataset.id}-records.csv"'},
    )


@router.get("/experiments.csv")
def experiments_export(db: Session = Depends(get_db)):
    experiments = db.query(Experiment).order_by(Experiment.created_at.desc()).limit(200).all()
    return Response(
        content=experiments_csv(experiments),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="tracelens-experiments.csv"'},
    )
