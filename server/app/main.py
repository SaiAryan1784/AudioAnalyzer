"""
FastAPI application entry point.

- CORS middleware for frontend
- Lifespan hook to clean up jobs interrupted by a restart
- Health endpoint for UptimeRobot
- Auth and analysis route registration
"""

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import router as auth_router
from app.config import settings
from app.database import async_session
from app.jobs import fail_stale_jobs, running
from app.routes import router as api_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        async with async_session() as db:
            await fail_stale_jobs(db)
    except Exception:
        # Not worth refusing to start; reading a job's status repeats the check.
        logging.getLogger(__name__).warning("Stale job cleanup failed", exc_info=True)
    yield
    # Jobs cancelled by the shutdown timeout still have to record their failure.
    if running:
        await asyncio.wait(running, timeout=5)


app = FastAPI(
    title="AudioAnalyzer API",
    description="Production-grade classroom audio analysis using Rosenshine's Principles",
    version="2.0.0",
    lifespan=lifespan,
)

# ── CORS ─────────────────────────────────────────────────────────────────────────

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ──────────────────────────────────────────────────────────────────────

app.include_router(auth_router)
app.include_router(api_router)


# ── Health ───────────────────────────────────────────────────────────────────────

@app.api_route("/health", methods=["GET", "HEAD"])
async def health():
    """UptimeRobot ping target — keeps Render from sleeping."""
    return {"status": "ok"}


from fastapi import Request
from fastapi.responses import JSONResponse

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"}
    )

@app.get("/")
async def root():
    """Root endpoint — basic service info."""
    return {
        "service": "AudioAnalyzer API",
        "version": "2.0.0",
        "status": "running",
    }
