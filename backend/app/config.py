"""Environment configuration for TraceLens.

Every value has a safe default so the app starts with an empty environment.
Secrets are never logged.
"""
import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BASE_DIR.parent


def _int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _str(name: str, default: str) -> str:
    raw = os.environ.get(name)
    return raw.strip() if raw and raw.strip() else default


def _normalise_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


@dataclass(frozen=True)
class Settings:
    environment: str
    database_url: str
    cors_origins: tuple[str, ...]
    max_upload_mb: int
    max_rows: int
    max_columns: int
    rate_limit_per_minute: int
    frontend_dist: Path
    version: str = "1.0.0"


def _default_database_url() -> str:
    # Vercel functions have a read-only bundle and a writable /tmp only.
    if os.environ.get("VERCEL"):
        return "sqlite:////tmp/tracelens.db"
    return f"sqlite:///{BASE_DIR / 'tracelens.db'}"


def load_settings() -> Settings:
    origins_raw = _str(
        "TRACELENS_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000",
    )
    origins = tuple(o.strip() for o in origins_raw.split(",") if o.strip())
    return Settings(
        environment=_str("TRACELENS_ENV", "development"),
        database_url=_normalise_database_url(
            _str("TRACELENS_DATABASE_URL", _default_database_url())
        ),
        cors_origins=origins,
        max_upload_mb=_int("TRACELENS_MAX_UPLOAD_MB", 8),
        max_rows=_int("TRACELENS_MAX_ROWS", 20000),
        max_columns=_int("TRACELENS_MAX_COLUMNS", 64),
        rate_limit_per_minute=_int("TRACELENS_RATE_LIMIT_PER_MINUTE", 120),
        frontend_dist=Path(
            _str("TRACELENS_FRONTEND_DIST", str(PROJECT_DIR / "frontend" / "dist"))
        ),
    )


settings = load_settings()
