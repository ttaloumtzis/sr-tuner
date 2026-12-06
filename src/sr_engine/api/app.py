import asyncio
import logging
import os
import structlog
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.responses import StreamingResponse

import torch
from sr_engine.api.event_manager import SSEEventManager
from sr_engine.api.middleware import RequestLogMiddleware
from sr_engine.api.task_manager import BackgroundTaskManager
from sr_engine.api.routes import workspace, models, training, inference, datasets, jobs, env, runs
from sr_engine.utils.logging import configure_logging, get_logger

log = get_logger(__name__)

# Disable NNPACK on unsupported hardware (prevents spammy warnings on older CPUs)
try:
    torch.backends.nnpack.set_flags(False)
except (AttributeError, RuntimeError):
    pass

# Global singletons (initialised at startup)
events = SSEEventManager()
tasks = BackgroundTaskManager()


# Allowed origins for CORS — Tauri app + Vite dev server
# Can be extended via SR_CORS_ORIGINS env var (comma-separated, '*' allowed)
_DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:1420",       # Vite dev server (tauri.conf.json devUrl)
    "tauri://localhost",           # Tauri v2, Linux/macOS
    "http://tauri.localhost",      # Tauri v2, Windows
    "https://tauri.localhost",     # Tauri v2, Windows (secure variant)
]


def _get_allowed_origins() -> list[str]:
    """Get CORS allowed origins from env var, falling back to defaults."""
    env_origins = os.getenv("SR_CORS_ORIGINS", "").strip()
    if not env_origins:
        return _DEFAULT_ALLOWED_ORIGINS
    # Split by comma, strip whitespace, filter empty
    extra = [o.strip() for o in env_origins.split(",") if o.strip()]
    # Allow '*' to permit all origins (dev/lan use)
    if "*" in extra:
        return ["*"]
    return _DEFAULT_ALLOWED_ORIGINS + extra


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    events.bind_loop(asyncio.get_running_loop())
    log.info("API server starting up")
    try:
        yield
    finally:
        # Drop all event queues on shutdown to prevent memory leaks.
        for job_id in list(events._queues.keys()):
            events._drop(job_id)
        # Stop background task cleanup thread
        tasks.stop_cleanup_thread()
        log.info("API server shutting down")


app = FastAPI(
    title="sr-engine API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(RequestLogMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Global exception handler ────────────────────────────────────────────

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    log = structlog.get_logger("sr_engine.api.exception")
    log.exception(
        "unhandled_exception",
        path=request.url.path,
        method=request.method,
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )


# ── SSE event stream ───────────────────────────────────────────────────

@app.get("/api/events")
async def event_stream(job_id: str):
    async def generate():
        try:
            async for event in events.subscribe(job_id):
                yield event
        except Exception:
            log.warning("SSE client disconnected for job %s", job_id)

    return StreamingResponse(generate(), media_type="text/event-stream")


# ── Health check ───────────────────────────────────────────────────────

@app.get("/api/health")
async def health():
    from sr_engine.api.deps import _workspace

    return {
        "status": "ok",
        "workspace": str(_workspace.path) if _workspace else None,
    }


# ── Register routes ────────────────────────────────────────────────────

app.include_router(workspace.router)
app.include_router(models.router)
app.include_router(training.router)
app.include_router(inference.router)
app.include_router(datasets.router)
app.include_router(jobs.router)
app.include_router(env.router)
app.include_router(runs.router)