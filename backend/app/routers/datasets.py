"""Dataset upload, inspection, selection and deletion."""
import io

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import Dataset
from ..schemas import LabelConfig
from ..serializers import dataset_detail, dataset_summary
from ..services.csv_ingest import IngestError, parse_csv_bytes
from ..services.reports import records_csv
from ..services.sample_data import generate_sample_payload, sample_csv_bytes
from .common import audit, get_dataset_or_404, new_id

router = APIRouter(prefix="/datasets", tags=["datasets"])
MAX_BYTES = settings.max_upload_mb * 1024 * 1024


def _persist(db: Session, payload: dict, source: str, actor: str = "demo.analyst") -> Dataset:
    dataset = Dataset(
        id=new_id("ds_"),
        name=payload["name"][:160],
        source=source,
        original_filename=payload.get("original_filename"),
        row_count=len(payload["rows"]),
        column_count=len(payload["columns"]),
        columns=payload["columns"],
        quality=payload["quality"],
        numeric_features=payload["numeric_features"],
        categorical_fields=payload["categorical_fields"],
        timestamp_field=payload["timestamp_field"],
        label_field=payload.get("label_field"),
        anomaly_values=payload.get("anomaly_values", []),
        rows=payload["rows"],
    )
    db.add(dataset)
    audit(
        db,
        "dataset",
        dataset.id,
        "created",
        {"source": source, "rows": dataset.row_count, "columns": dataset.column_count},
        actor=actor,
    )
    db.commit()
    db.refresh(dataset)
    return dataset


@router.get("")
def list_datasets(db: Session = Depends(get_db)):
    datasets = db.query(Dataset).order_by(Dataset.created_at.desc()).all()
    return {"items": [dataset_summary(d) for d in datasets], "total": len(datasets)}


@router.post("/upload", status_code=201)
async def upload_dataset(file: UploadFile = File(...), db: Session = Depends(get_db)):
    filename = file.filename or "upload.csv"
    if not filename.lower().endswith((".csv", ".txt")):
        raise HTTPException(status_code=415, detail="Upload a CSV file with a .csv extension.")
    content = await file.read(MAX_BYTES + 1)
    if len(content) > MAX_BYTES:
        raise HTTPException(status_code=413, detail=f"File is larger than the {settings.max_upload_mb} MB limit.")
    try:
        payload = parse_csv_bytes(
            content,
            filename=filename,
            max_bytes=MAX_BYTES,
            max_rows=settings.max_rows,
            max_columns=settings.max_columns,
        )
    except IngestError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    dataset = _persist(db, payload, source="upload")
    return dataset_detail(dataset)


@router.post("/sample", status_code=201)
def load_sample(db: Session = Depends(get_db)):
    payload = generate_sample_payload(
        seed=42,
        max_bytes=MAX_BYTES,
        max_rows=settings.max_rows,
        max_columns=settings.max_columns,
    )
    dataset = _persist(db, payload, source="sample")
    return dataset_detail(dataset)


@router.get("/{dataset_id}")
def get_dataset(dataset_id: str, db: Session = Depends(get_db)):
    dataset = get_dataset_or_404(db, dataset_id)
    return dataset_detail(dataset)


@router.get("/{dataset_id}/rows")
def get_rows(
    dataset_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    q: str = Query("", max_length=120),
    db: Session = Depends(get_db),
):
    dataset = get_dataset_or_404(db, dataset_id)
    rows = dataset.rows or []
    if q:
        needle = q.lower()
        rows = [r for r in rows if any(needle in str(v).lower() for v in r.values())]
    start = (page - 1) * page_size
    return {
        "items": rows[start : start + page_size],
        "total": len(rows),
        "page": page,
        "page_size": page_size,
        "columns": [c["name"] for c in dataset.columns],
    }


@router.patch("/{dataset_id}/labels")
def set_labels(dataset_id: str, payload: LabelConfig, db: Session = Depends(get_db)):
    dataset = get_dataset_or_404(db, dataset_id)
    names = {c["name"] for c in dataset.columns}
    if payload.label_field not in names:
        raise HTTPException(status_code=422, detail="The label field is not a column in this dataset.")
    dataset.label_field = payload.label_field
    dataset.anomaly_values = [v.strip() for v in payload.anomaly_values if v.strip()]
    audit(db, "dataset", dataset.id, "labels_mapped", {"label_field": dataset.label_field, "anomaly_values": dataset.anomaly_values})
    db.commit()
    return dataset_summary(dataset)


@router.delete("/{dataset_id}", status_code=204)
def delete_dataset(dataset_id: str, db: Session = Depends(get_db)):
    dataset = get_dataset_or_404(db, dataset_id)
    audit(db, "dataset", dataset.id, "deleted", {"name": dataset.name})
    db.delete(dataset)
    db.commit()
    return Response(status_code=204)


@router.get("/{dataset_id}/export.csv")
def export_dataset(dataset_id: str, db: Session = Depends(get_db)):
    dataset = get_dataset_or_404(db, dataset_id)
    payload = records_csv(dataset)
    return Response(
        content=payload,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{dataset.id}-records.csv"'},
    )


@router.get("/sample/download.csv", include_in_schema=True)
def download_sample():
    payload = sample_csv_bytes(seed=42)
    return Response(
        content=payload,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="tracelens-demo-telemetry.csv"'},
    )
