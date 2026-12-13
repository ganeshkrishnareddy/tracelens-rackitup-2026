"""Safe CSV parsing, schema detection and quality checks.

The parser never trusts a file name or a fixed column order. It reads the
header row, detects types from the values, and reports row-level problems.
"""
import csv
import io
import os
import re

import numpy as np
import pandas as pd

LABEL_RE = re.compile(r"(^|_)(label|target|is_anomaly|anomaly|ground_truth|class|outcome)($|_)", re.I)
TIME_RE = re.compile(r"(timestamp|event_time|datetime|time|date|^ts$|created)", re.I)


class IngestError(ValueError):
    """Raised when an uploaded file cannot be used safely."""


def _decode(content: bytes) -> str:
    if not content:
        raise IngestError("The file is empty.")
    if b"\x00" in content[:4096]:
        raise IngestError("Binary files are not supported. Upload a CSV text file.")
    for encoding in ("utf-8-sig", "utf-8", "cp1252"):
        try:
            return content.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise IngestError("The file must be UTF-8 or Windows-1252 text.")


def _numeric_series(series: pd.Series) -> pd.Series:
    cleaned = series.astype(str).str.strip().str.replace(",", "", regex=False)
    return pd.to_numeric(cleaned, errors="coerce")


def _parse_timestamp(value: str):
    if not value:
        return None
    try:
        parsed = pd.to_datetime(value, errors="coerce", utc=True)
    except (ValueError, TypeError):
        return None
    if parsed is None or pd.isna(parsed):
        return None
    return parsed.to_pydatetime()


def parse_csv_bytes(
    content: bytes,
    filename: str,
    max_bytes: int,
    max_rows: int,
    max_columns: int,
) -> dict:
    if len(content) > max_bytes:
        raise IngestError(
            f"File is {len(content) / (1024 * 1024):.1f} MB. The limit is "
            f"{max_bytes / (1024 * 1024):.0f} MB."
        )
    text = _decode(content)

    # Validate the raw header before pandas can rename duplicate headers.
    try:
        dialect = csv.Sniffer().sniff(text[:8192], delimiters=",;\t|")
        delimiter = dialect.delimiter
    except csv.Error:
        delimiter = ","
    header_reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    raw_header = None
    for row in header_reader:
        if any(cell.strip() for cell in row):
            raw_header = row
            break
    if raw_header is None:
        raise IngestError("The file has no header row.")
    header = [cell.strip() for cell in raw_header]
    if any(not cell for cell in header):
        raise IngestError("Every column must have a header name.")
    if len(set(cell.lower() for cell in header)) != len(header):
        raise IngestError("Column headers must be unique (case-insensitive).")
    if len(header) > max_columns:
        raise IngestError(f"Too many columns. The limit is {max_columns}.")
    if any(len(cell) > 80 for cell in header):
        raise IngestError("Column names must be 80 characters or fewer.")

    try:
        df = pd.read_csv(
            io.StringIO(text),
            dtype=str,
            keep_default_na=False,
            na_filter=False,
            sep=delimiter,
            nrows=max_rows + 1,
        )
    except Exception as exc:  # pandas raises several parser exceptions
        raise IngestError(f"The file is not valid CSV: {str(exc)[:140]}") from exc

    if df.shape[0] == 0:
        raise IngestError("The CSV has no data rows.")
    if df.shape[0] > max_rows:
        raise IngestError(f"The CSV has more than the {max_rows:,} row limit.")

    df.columns = [str(c).strip() for c in df.columns]

    # Drop rows where every cell is blank.
    blank_rows = (df.apply(lambda col: col.str.strip() == "")).all(axis=1)
    df = df.loc[~blank_rows]
    if df.shape[0] == 0:
        raise IngestError("The CSV has no data rows.")

    meta: list[dict] = []
    numeric_fields: list[str] = []
    categorical_fields: list[str] = []
    timestamp_fields: list[str] = []
    label_field = None

    for name in df.columns:
        series = df[name].astype(str).str.strip()
        non_empty = int((series != "").sum())
        missing = int(len(series) - non_empty)
        unique = int(series[series != ""].nunique())

        kind = "empty"
        invalid_numeric = 0
        if non_empty:
            numeric = _numeric_series(series)
            numeric_ratio = float(numeric.notna().sum()) / non_empty
            if numeric_ratio >= 0.8:
                kind = "numeric"
                invalid_numeric = int(non_empty - numeric.notna().sum())
                numeric_fields.append(name)
            else:
                sample = series[series != ""].head(300)
                try:
                    parsed = pd.to_datetime(sample, errors="coerce", format="mixed", utc=True)
                except (ValueError, TypeError):
                    parsed = pd.to_datetime(sample, errors="coerce", utc=True)
                time_ratio = float(parsed.notna().mean()) if len(sample) else 0.0
                if time_ratio >= 0.9 and not TIME_RE.search(name) is None:
                    kind = "timestamp"
                    timestamp_fields.append(name)
                elif time_ratio >= 0.95:
                    kind = "timestamp"
                    timestamp_fields.append(name)
                else:
                    kind = "categorical"
                    categorical_fields.append(name)

        is_label = bool(
            LABEL_RE.search(name)
            and kind in ("categorical", "numeric")
            and 0 < unique <= 30
            and name != (timestamp_fields[0] if timestamp_fields else None)
        )
        if is_label and label_field is None:
            label_field = name

        meta.append(
            {
                "name": name,
                "type": kind,
                "missing": missing,
                "unique": unique,
                "invalid_numeric": invalid_numeric,
                "role": "label" if is_label else ("feature" if kind == "numeric" else kind),
            }
        )

    preferred = [t for t in timestamp_fields if TIME_RE.search(t)]
    timestamp_field = preferred[0] if preferred else (timestamp_fields[0] if timestamp_fields else None)

    type_by_name = {m["name"]: m["type"] for m in meta}
    rows: list[dict] = []
    invalid_records = 0
    for raw in df.to_dict(orient="records"):
        record: dict = {}
        bad = False
        for name in df.columns:
            value = str(raw.get(name, "")).strip()
            kind = type_by_name[name]
            if kind == "numeric":
                if value == "":
                    record[name] = None
                else:
                    try:
                        number = float(value.replace(",", ""))
                        if not np.isfinite(number):
                            raise ValueError
                        record[name] = number
                    except ValueError:
                        record[name] = None
                        bad = True
            else:
                record[name] = value
        rows.append(record)
        if bad:
            invalid_records += 1

    duplicates = int(df.duplicated().sum())
    missing_total = sum(m["missing"] for m in meta)
    cells = len(df) * len(df.columns)
    invalid_numeric_total = sum(m["invalid_numeric"] for m in meta)
    missing_ratio = missing_total / cells if cells else 0.0
    dup_ratio = duplicates / len(df) if len(df) else 0.0
    invalid_ratio = invalid_numeric_total / cells if cells else 0.0
    quality_score = round(
        max(0.0, 100.0 * (1 - 0.4 * missing_ratio - 0.3 * dup_ratio - 0.3 * invalid_ratio)), 1
    )

    warnings: list[str] = []
    if duplicates:
        warnings.append(f"{duplicates} duplicate rows found.")
    if missing_total:
        warnings.append(f"{missing_total} empty cells across {len(df)} rows.")
    if invalid_numeric_total:
        warnings.append(f"{invalid_numeric_total} numeric cells could not be parsed and were set to empty.")
    if invalid_records:
        warnings.append(f"{invalid_records} rows contain at least one invalid numeric value.")
    if not numeric_fields:
        warnings.append("No numeric feature columns were found; detection cannot run until features exist.")
    if timestamp_field is None:
        warnings.append("No timestamp column was recognised; findings will not have event times.")
    if label_field is None:
        warnings.append("No ground-truth label column was found; supervised experiment metrics are unavailable.")

    dataset_name = os.path.splitext(os.path.basename(filename or ""))[0].strip() or "Uploaded dataset"
    dataset_name = re.sub(r"[^\w .()\-]", "_", dataset_name)[:120]

    return {
        "name": dataset_name,
        "original_filename": (os.path.basename(filename or "") or "upload.csv")[:255],
        "rows": rows,
        "columns": meta,
        "quality": {
            "row_count": len(rows),
            "column_count": len(meta),
            "missing_cells": missing_total,
            "missing_ratio": round(missing_ratio, 4),
            "duplicate_rows": duplicates,
            "invalid_records": invalid_records,
            "invalid_numeric_cells": invalid_numeric_total,
            "quality_score": quality_score,
            "warnings": warnings,
        },
        "numeric_features": numeric_fields,
        "categorical_fields": categorical_fields,
        "timestamp_field": timestamp_field,
        "label_field": label_field,
        "anomaly_values": ["anomaly", "1", "true", "yes", "attack"],
    }


def sanitize_csv_cell(value) -> str:
    """Prevent spreadsheet formula execution in exported CSV files."""
    if value is None:
        return ""
    if isinstance(value, float):
        return "" if not np.isfinite(value) else str(value)
    text = str(value)
    if text.startswith(("=", "+", "-", "@", "\t", "\r")):
        return "'" + text
    return text
