"""Projections come from the model in top-level `model/` (built separately).

This router only adapts it to the site: it caches the slow refit, and maps
Sleeper player IDs to NBA.com IDs by name + team so the frontend can link a
projection to a player page. Until `model/` exists it reports unavailable.
"""
from __future__ import annotations

import hashlib
import json
import logging
import re
import sys
import unicodedata

from fastapi import APIRouter, HTTPException

from .. import config, nba
from ..nba import cache

log = logging.getLogger(__name__)
MODEL_DIR = config.ROOT / "model"

router = APIRouter(prefix="/api", tags=["projections"])
TTL = 15 * 60


def _norm(name: str) -> str:
    name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    name = re.sub(r"\b(jr|sr|ii|iii|iv)\b\.?", "", name.lower())
    return re.sub(r"[^a-z]", "", name)


def _model():
    if not (MODEL_DIR / "project.py").exists():
        return None
    # The model's modules import each other by bare name (from dataset import ...).
    if str(MODEL_DIR) not in sys.path:
        sys.path.insert(0, str(MODEL_DIR))
    try:
        from project import project_slate  # type: ignore
    except ImportError as exc:
        log.warning("model/ is present but failed to import (install model/requirements.txt?): %s", exc)
        return None
    return project_slate


@router.get("/projections")
def projections(date: str, scoring: str | None = None):
    project_slate = _model()
    if project_slate is None:
        return {"available": False, "rows": []}
    weights = json.loads(scoring) if scoring else None
    key = "proj:" + hashlib.sha1(f"{date}:{scoring}".encode()).hexdigest()[:16]
    try:
        rows = cache.get(key, TTL, lambda: project_slate(date, weights))
    except Exception as exc:
        raise HTTPException(503, f"Projections failed to run: {exc}")
    try:
        players = nba.player_summaries()
    except Exception:
        players = []
    by_name_team = {(_norm(p["name"]), p["team"]): p["id"] for p in players}
    # Team codes can differ between Sleeper and NBA.com, so fall back to a unique name.
    by_name: dict[str, int | None] = {}
    for p in players:
        key = _norm(p["name"])
        by_name[key] = None if key in by_name else p["id"]
    for r in rows:
        key = _norm(r.get("name", ""))
        r["nbaId"] = by_name_team.get((key, r.get("team"))) or by_name.get(key)
    return {"available": True, "rows": rows}
