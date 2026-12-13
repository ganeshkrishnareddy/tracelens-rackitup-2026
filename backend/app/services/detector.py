"""Anomaly detection: Isolation Forest plus a robust statistical baseline.

Anomaly scores are relative scores in [0, 1]. They are not probabilities.
Every flagged record carries feature-level evidence (robust z-scores).
"""
import time

import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler


class DetectionError(ValueError):
    """Raised when a dataset cannot be scored with the requested settings."""


def feature_matrix(rows: list[dict], features: list[str]) -> np.ndarray:
    values = np.full((len(rows), len(features)), np.nan, dtype=float)
    for i, row in enumerate(rows):
        for j, name in enumerate(features):
            value = row.get(name)
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                if np.isfinite(value):
                    values[i, j] = float(value)
    for j in range(len(features)):
        column = values[:, j]
        mask = np.isfinite(column)
        median = float(np.median(column[mask])) if mask.any() else 0.0
        column[~mask] = median
    return values


def robust_stats(X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    median = np.median(X, axis=0)
    mad = np.median(np.abs(X - median), axis=0)
    sigma = 1.4826 * mad
    std = X.std(axis=0)
    sigma = np.where(sigma > 1e-9, sigma, np.where(std > 1e-9, std, 1.0))
    return median, sigma


def severity_for(score: float, threshold: float) -> str:
    if score >= threshold + 0.70 * (1 - threshold):
        return "critical"
    if score >= threshold + 0.45 * (1 - threshold):
        return "high"
    if score >= threshold + 0.20 * (1 - threshold):
        return "medium"
    return "low"


def _isolation_scores(X: np.ndarray, config) -> tuple[np.ndarray, np.ndarray]:
    scaled = StandardScaler().fit_transform(X)
    model = IsolationForest(
        n_estimators=config.n_estimators,
        contamination=min(0.5, max(0.01, config.contamination)),
        random_state=config.random_state,
        n_jobs=1,
    )
    model.fit(scaled)
    raw = -model.score_samples(scaled)
    span = float(raw.max() - raw.min())
    if span <= 1e-12:
        return np.zeros(len(raw)), raw
    return (raw - raw.min()) / span, raw


def explain_row(
    X: np.ndarray,
    index: int,
    features: list[str],
    median: np.ndarray,
    sigma: np.ndarray,
    z: np.ndarray,
    percentiles: np.ndarray,
    limit: int = 4,
) -> list[dict]:
    order = np.argsort(-np.abs(z[index]))[:limit]
    evidence = []
    for j in order:
        value = float(X[index, j])
        baseline = float(median[j])
        dimension = "higher" if value >= baseline else "lower"
        evidence.append(
            {
                "feature": features[j],
                "value": round(value, 4),
                "baseline_median": round(baseline, 4),
                "robust_z": round(float(z[index, j]), 3),
                "percentile": round(float(percentiles[index, j]), 1),
                "direction": dimension,
                "deviation": round(value - baseline, 4),
            }
        )
    return evidence


def run_detection(rows: list[dict], numeric_features: list[str], config) -> dict:
    started = time.perf_counter()
    features = [f for f in (config.features or numeric_features) if f in numeric_features]
    if len(rows) < 10:
        raise DetectionError("At least 10 records are needed to score a dataset.")
    if not features:
        raise DetectionError(
            "No numeric features are available. Add numeric columns to the dataset or choose features."
        )

    X = feature_matrix(rows, features)
    if X.shape[1] == 0:
        raise DetectionError("No usable numeric features were found.")
    if float(X.std(axis=0).max()) <= 1e-12:
        raise DetectionError("All numeric feature values are constant, so anomalies cannot be separated.")

    if_started = time.perf_counter()
    scores, raw = _isolation_scores(X, config)
    if_ms = int((time.perf_counter() - if_started) * 1000)

    base_started = time.perf_counter()
    median, sigma = robust_stats(X)
    z = (X - median) / sigma
    max_abs_z = np.abs(z).max(axis=1)
    baseline_scores = np.clip(max_abs_z / (2.0 * config.z_threshold), 0.0, 1.0)
    baseline_flags = max_abs_z >= config.z_threshold
    baseline_ms = int((time.perf_counter() - base_started) * 1000)

    percentiles = (np.argsort(np.argsort(X, axis=0), axis=0) + 1) / X.shape[0] * 100.0
    threshold = config.threshold
    flags = scores >= threshold

    results: list[dict] = []
    severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0}
    for index in range(len(rows)):
        flagged = bool(flags[index])
        severity = severity_for(float(scores[index]), threshold) if flagged else None
        if severity:
            severity_counts[severity] += 1
        results.append(
            {
                "record_index": index,
                "score": round(float(scores[index]), 6),
                "baseline_score": round(float(baseline_scores[index]), 6),
                "flagged": flagged,
                "baseline_flagged": bool(baseline_flags[index]),
                "severity": severity,
                "evidence": explain_row(X, index, features, median, sigma, z, percentiles),
            }
        )

    flagged_total = int(flags.sum())
    baseline_total = int(baseline_flags.sum())
    agreement = {
        "both": int(np.sum(flags & baseline_flags)),
        "only_isolation_forest": int(np.sum(flags & ~baseline_flags)),
        "only_statistical_baseline": int(np.sum(~flags & baseline_flags)),
        "neither": int(np.sum(~flags & ~baseline_flags)),
    }

    hist, edges = np.histogram(scores, bins=10, range=(0.0, 1.0))
    histogram = [
        {"from": round(float(edges[i]), 2), "to": round(float(edges[i + 1]), 2), "count": int(hist[i])}
        for i in range(len(hist))
    ]
    flagged_scores = scores[flags]
    duration_ms = int((time.perf_counter() - started) * 1000)

    summary = {
        "total_records": len(rows),
        "features": features,
        "threshold": threshold,
        "contamination": config.contamination,
        "z_threshold": config.z_threshold,
        "isolation_forest_flagged": flagged_total,
        "statistical_baseline_flagged": baseline_total,
        "flagged_percent": round(flagged_total / len(rows) * 100, 2),
        "severity_counts": severity_counts,
        "agreement": agreement,
        "score_histogram": histogram,
        "mean_flagged_score": round(float(flagged_scores.mean()), 4) if flagged_total else 0.0,
        "max_score": round(float(scores.max()), 4),
        "timings_ms": {
            "isolation_forest": if_ms,
            "statistical_baseline": baseline_ms,
            "total": duration_ms,
        },
        "score_type": "relative anomaly score (not a probability)",
    }
    return {"results": results, "summary": summary, "duration_ms": duration_ms}


def recommended_steps(evidence: list[dict], record: dict) -> list[str]:
    """Generic, evidence-linked recommendations. These are not established facts."""
    steps: list[str] = []
    names = {item["feature"] for item in evidence}
    if "bytes_out" in names:
        steps.append(
            "Recommendation: compare outbound transfer volume for this host with its normal baseline, and check the destination in network flow logs."
        )
    if "login_attempts" in names:
        steps.append(
            "Recommendation: review authentication logs for this account and source address, and check for successful logins after repeated failures."
        )
    if "cpu_pct" in names:
        steps.append(
            "Recommendation: inspect processes that ran on this host in the same time window, and compare the executable hash with the approved software list."
        )
    if "duration_ms" in names:
        steps.append(
            "Recommendation: check whether a long-running process matches a scheduled job or an approved maintenance window."
        )
    steps.append(
        "Recommendation: confirm with the asset owner whether the observed activity was authorised. Record the outcome in the investigation notes."
    )
    if record.get("host"):
        steps.append(
            f"Recommendation: collect host and network logs for {record['host']} around the event time, and preserve them as investigation evidence."
        )
    return steps[:5]
