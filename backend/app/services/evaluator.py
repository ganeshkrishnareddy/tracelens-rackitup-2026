"""Supervised evaluation of unsupervised detectors, when ground truth exists.

Precision, recall and F1 are computed only from labelled records. The
application states clearly that the detectors are unsupervised and that
these metrics describe agreement with the supplied labels.
"""
import time

import numpy as np

from .detector import run_detection


class EvaluationError(ValueError):
    pass


def _metrics(truth: np.ndarray, predicted: np.ndarray) -> dict:
    tp = int(np.sum(truth & predicted))
    fp = int(np.sum(~truth & predicted))
    tn = int(np.sum(~truth & ~predicted))
    fn = int(np.sum(truth & ~predicted))
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
    fpr = fp / (fp + tn) if (fp + tn) else 0.0
    accuracy = (tp + tn) / max(1, tp + tn + fp + fn)
    return {
        "confusion_matrix": {"tp": tp, "fp": fp, "tn": tn, "fn": fn},
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "false_positive_rate": round(fpr, 4),
        "accuracy": round(accuracy, 4),
        "support": {"anomalies": int(truth.sum()), "normal": int((~truth).sum())},
    }


def evaluate(
    rows: list[dict],
    numeric_features: list[str],
    label_field: str,
    anomaly_values: list[str],
    config,
) -> dict:
    started = time.perf_counter()
    if not label_field:
        raise EvaluationError("Choose a ground-truth label column before running an experiment.")
    if len(rows) < 10:
        raise EvaluationError("At least 10 records are needed.")

    values = {v.strip().lower() for v in anomaly_values if v.strip()}
    if not values:
        raise EvaluationError("At least one anomaly label value is required.")

    labelled_rows: list[dict] = []
    truth_flags: list[bool] = []
    skipped = 0
    for row in rows:
        raw = str(row.get(label_field, "") or "").strip().lower()
        if raw == "":
            skipped += 1
            continue
        labelled_rows.append(row)
        truth_flags.append(raw in values)

    if len(labelled_rows) < 10:
        raise EvaluationError("Fewer than 10 labelled records are available.")
    truth = np.array(truth_flags, dtype=bool)
    if truth.sum() == 0:
        raise EvaluationError("No labelled anomaly records were found. Check the anomaly label values.")
    if (~truth).sum() == 0:
        raise EvaluationError("All labelled records are anomalies. A normal class is required.")

    detection = run_detection(labelled_rows, numeric_features, config)
    if_pred = np.array([r["flagged"] for r in detection["results"]], dtype=bool)
    base_pred = np.array([r["baseline_flagged"] for r in detection["results"]], dtype=bool)

    if_metrics = _metrics(truth, if_pred)
    base_metrics = _metrics(truth, base_pred)
    timings = detection["summary"]["timings_ms"]

    experiment_results = {
        "label_field": label_field,
        "anomaly_values": sorted(values),
        "labelled_records": len(labelled_rows),
        "skipped_unlabelled": skipped,
        "anomaly_records": int(truth.sum()),
        "normal_records": int((~truth).sum()),
        "isolation_forest": {**if_metrics, "processing_ms": timings["isolation_forest"]},
        "statistical_baseline": {**base_metrics, "processing_ms": timings["statistical_baseline"]},
        "processing_ms": int((time.perf_counter() - started) * 1000),
        "method_note": (
            "Both detectors are unsupervised. These supervised metrics measure agreement "
            "with the supplied labels, not model accuracy in production."
        ),
    }
    return experiment_results
