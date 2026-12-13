"""TraceLens FastAPI application."""
import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .db import init_db
from .routers import datasets, detection, escalations, experiments, findings, investigations, overview, reports, system
from .security import RateLimitMiddleware, SecurityHeadersMiddleware

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("tracelens")

@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    logger.info("TraceLens %s started in %s mode", settings.version, settings.environment)
    yield


app = FastAPI(
    title="TraceLens API",
    version=settings.version,
    lifespan=lifespan,
    description=(
        "Explainable anomaly detection and investigation. Detection uses Isolation Forest "
        "with an interpretable statistical baseline. Scores are relative, not probabilities."
    ),
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
)

origins = list(settings.cors_origins)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if "*" in origins else origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)


@app.exception_handler(Exception)
async def unhandled_exception(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error. The incident was logged."})


api = APIRouter(prefix="/api/v1")
for module in (datasets, detection, findings, investigations, escalations, reports, experiments, overview, system):
    api.include_router(module.router)

app.include_router(api)


@app.get("/api/health", response_model=system.HealthResponse, tags=["system"])
def root_health():
    from .db import SessionLocal

    db = SessionLocal()
    try:
        return system.health_payload(db)
    finally:
        db.close()


# Serve the built frontend when it exists (single-service deployment).
dist = settings.frontend_dist
if dist.exists() and (dist / "index.html").exists():
    assets = dist / "assets"
    if assets.exists():
        app.mount("/assets", StaticFiles(directory=assets), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa_fallback(full_path: str):
        if full_path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "API route not found."})
        candidate = (dist / full_path).resolve()
        try:
            candidate.relative_to(dist.resolve())
        except ValueError:
            return JSONResponse(status_code=404, content={"detail": "Not found."})
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(dist / "index.html")

else:
    @app.get("/", include_in_schema=False)
    def root():
        return {
            "name": "TraceLens API",
            "version": settings.version,
            "docs": "/api/docs",
            "health": "/api/health",
            "frontend": "Run the Vite dev server on port 5173.",
        }
