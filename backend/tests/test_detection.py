"""Unit tests for detector maths and CSV safety."""
import numpy as np
import pytest

from app.services.csv_ingest import IngestError, parse_csv_bytes, sanitize_csv_cell
from app.services.detector import DetectionError, robust_stats, run_detection, severity_for
from app.schemas import DetectionConfig


def test_robust_stats_uses_median_and_mad():
    X = np.array([[1.0], [2.0], [3.0], [4.0], [100.0]])
    median, sigma = robust_stats(X)
    assert median[0] == 3.0
    assert sigma[0] > 1


def test_severity_increases_with_score():
    threshold = 0.6
    assert severity_for(0.99, threshold) == "critical"
    assert severity_for(0.85, threshold) == "high"
    assert severity_for(0.74, threshold) == "medium"
    assert severity_for(0.61, threshold) == "low"


def test_detection_is_reproducible():
    rows = [
        {"a": float(i % 10), "b": float((i * 7) % 13)} for i in range(50)
    ] + [{"a": 500.0, "b": 900.0}]
    config = DetectionConfig(random_state=7)
    first = run_detection(rows, ["a", "b"], config)
    second = run_detection(rows, ["a", "b"], config)
    scores_first = [r["score"] for r in first["results"]]
    scores_second = [r["score"] for r in second["results"]]
    assert scores_first == scores_second
    assert first["summary"]["features"] == ["a", "b"]


def test_detection_rejects_small_and_empty_feature_sets():
    with pytest.raises(DetectionError):
        run_detection([{"a": 1.0}] * 5, ["a"], DetectionConfig())
    with pytest.raises(DetectionError):
        run_detection([{"a": 1.0}] * 20, [], DetectionConfig())


def test_missing_values_are_imputed():
    rows = [{"a": float(i), "b": None} for i in range(30)]
    rows.append({"a": 5000.0, "b": 10.0})
    outcome = run_detection(rows, ["a", "b"], DetectionConfig())
    assert len(outcome["results"]) == 31


def test_csv_requires_unique_headers():
    with pytest.raises(IngestError):
        parse_csv_bytes(b"a,a\n1,2\n", "t.csv", 1024 * 1024, 100, 20)


def test_csv_row_limit():
    with pytest.raises(IngestError):
        parse_csv_bytes(b"a\n1\n2\n3\n", "t.csv", 1024 * 1024, 2, 20)


def test_csv_size_limit():
    with pytest.raises(IngestError):
        parse_csv_bytes(b"a\n1\n", "t.csv", 2, 100, 20)


def test_formula_sanitizer():
    assert sanitize_csv_cell("=1+1") == "'=1+1"
    assert sanitize_csv_cell("@cmd") == "'@cmd"
    assert sanitize_csv_cell("safe") == "safe"
    assert sanitize_csv_cell(None) == ""
