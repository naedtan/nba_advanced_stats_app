"""FastAPI app. Run with:  uvicorn backend.main:app --reload --port 8000"""
from __future__ import annotations

import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import config, nba
from .routers import nba as nba_routes, projections, sleeper

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if config.WARM_CACHE:
        threading.Thread(target=nba.warm, name="warm-cache", daemon=True).start()
    yield


app = FastAPI(title="Courtside API", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1024)
if config.CORS_ORIGINS:
    app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["GET"])

app.include_router(nba_routes.router)
app.include_router(sleeper.router)
app.include_router(projections.router)


@app.get("/api/health")
def health():
    return {"ok": True, "season": config.SEASON}


# In production, serve the built frontend from the same process (npm run build).
DIST = config.ROOT / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        file = (DIST / path).resolve()
        if path and file.is_file() and file.is_relative_to(DIST.resolve()):
            return FileResponse(file)
        return FileResponse(DIST / "index.html")
