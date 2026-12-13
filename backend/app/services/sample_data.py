"""Reproducible synthetic telemetry used by the guided demonstration.

The data is generated with a fixed seed. Detection never reads the label
column. Labels exist only so the Experiments page can compute supervised
metrics for a transparent evaluation.
"""
from datetime import datetime, timedelta, timezone

import numpy as np
import pandas as pd

from .csv_ingest import parse_csv_bytes

BASE_TIME = datetime(2026, 12, 1, 0, 0, 0, tzinfo=timezone.utc)
HOSTS = [f"web-{i:02d}" for i in range(1, 5)] + [f"db-{i:02d}" for i in range(1, 4)]
USERS = [
    "a.rao", "m.singh", "j.chen", "s.khan", "p.gupta", "r.patel", "l.nguyen", "t.okafor",
    "k.ivanov", "d.silva", "n.haddad", "e.mensah",
]
EVENT_TYPES = ["auth_success", "file_access", "process_start", "network_flow"]


def build_sample_frame(seed: int = 42, normal_rows: int = 900, anomaly_rows: int = 60) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    records: list[dict] = []

    for _ in range(normal_rows):
        ts = BASE_TIME + timedelta(minutes=int(rng.integers(0, 7 * 24 * 60)))
        records.append(
            {
                "timestamp": ts.isoformat().replace("+00:00", "Z"),
                "host": HOSTS[int(rng.integers(0, len(HOSTS)))],
                "user": USERS[int(rng.integers(0, len(USERS)))],
                "source_ip": f"10.20.{int(rng.integers(0, 6))}.{int(rng.integers(1, 60))}",
                "event_type": EVENT_TYPES[int(rng.integers(0, len(EVENT_TYPES)))],
                "bytes_out": int(max(800, rng.lognormal(mean=11.6, sigma=0.55))),
                "cpu_pct": round(float(np.clip(rng.normal(22, 11), 2, 82)), 1),
                "login_attempts": int(rng.poisson(0.8) + 1),
                "duration_ms": int(max(40, rng.lognormal(mean=6.6, sigma=0.5))),
                "label": "normal",
            }
        )

    for i in range(anomaly_rows):
        ts = BASE_TIME + timedelta(minutes=int(rng.integers(0, 7 * 24 * 60)))
        host = HOSTS[int(rng.integers(0, len(HOSTS)))]
        user = USERS[int(rng.integers(0, len(USERS)))]
        pattern = i % 3
        if pattern == 0:  # large outbound transfer
            records.append(
                {
                    "timestamp": ts.isoformat().replace("+00:00", "Z"),
                    "host": host, "user": user,
                    "source_ip": f"10.20.{int(rng.integers(0, 6))}.{int(rng.integers(1, 60))}",
                    "event_type": "network_flow",
                    "bytes_out": int(rng.integers(4_000_000, 24_000_000)),
                    "cpu_pct": round(float(np.clip(rng.normal(28, 9), 5, 70)), 1),
                    "login_attempts": int(rng.integers(1, 4)),
                    "duration_ms": int(rng.integers(2_000, 20_000)),
                    "label": "anomaly",
                }
            )
        elif pattern == 1:  # password guessing burst
            records.append(
                {
                    "timestamp": ts.isoformat().replace("+00:00", "Z"),
                    "host": host, "user": user,
                    "source_ip": f"10.20.{int(rng.integers(0, 6))}.{int(rng.integers(1, 60))}",
                    "event_type": "auth_failure",
                    "bytes_out": int(rng.integers(300, 4_000)),
                    "cpu_pct": round(float(np.clip(rng.normal(18, 7), 3, 55)), 1),
                    "login_attempts": int(rng.integers(35, 140)),
                    "duration_ms": int(rng.integers(80, 900)),
                    "label": "anomaly",
                }
            )
        else:  # sustained high CPU on a short-lived process
            records.append(
                {
                    "timestamp": ts.isoformat().replace("+00:00", "Z"),
                    "host": host, "user": user,
                    "source_ip": f"10.20.{int(rng.integers(0, 6))}.{int(rng.integers(1, 60))}",
                    "event_type": "process_start",
                    "bytes_out": int(rng.integers(1_000, 12_000)),
                    "cpu_pct": round(float(rng.uniform(93, 100)), 1),
                    "login_attempts": int(rng.integers(1, 3)),
                    "duration_ms": int(rng.integers(600_000, 2_400_000)),
                    "label": "anomaly",
                }
            )

    frame = pd.DataFrame(records)
    return frame.sort_values("timestamp").reset_index(drop=True)


def sample_csv_bytes(seed: int = 42) -> bytes:
    return build_sample_frame(seed=seed).to_csv(index=False).encode("utf-8")


def generate_sample_payload(seed: int = 42, max_bytes: int = 8 * 1024 * 1024, max_rows: int = 20000, max_columns: int = 64) -> dict:
    content = sample_csv_bytes(seed=seed)
    payload = parse_csv_bytes(
        content,
        filename="tracelens-demo-telemetry.csv",
        max_bytes=max_bytes,
        max_rows=max_rows,
        max_columns=max_columns,
    )
    payload["name"] = "Demo telemetry"
    payload["source"] = "sample"
    payload["original_filename"] = "tracelens-demo-telemetry.csv"
    return payload
