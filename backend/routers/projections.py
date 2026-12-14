"""Projections come from the model in top-level `model/` (built separately).

This router only adapts it to the site: it caches the slow refit, and maps
Sleeper player IDs to NBA.com IDs by name + team so the frontend can link a
projection to a player page. Until `model/` exists it reports unavailable.
"""
from __future__ import annotations

import hashlib
import json
import re
import unicodedata

from fastapi import APIRouter, HTTPException

from .. import nba
from ..nba import cache

router = APIRouter(prefix="/api", tags=["projections"])
TTL = 15 * 60


def _norm(name: str) -> str:
    name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    name = re.sub(r"\b(jr|sr|ii|iii|iv)\b\.?", "", name.lower())
    return re.sub(r"[^a-z]", "", name)


def _model():
    try:
        from model.project import project_slate  # type: ignore
    except ImportError:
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
        index = {(_norm(p["name"]), p["team"]): p["id"] for p in nba.player_summaries()}
    except Exception:
        index = {}
    for r in rows:
        r["nbaId"] = index.get((_norm(r.get("name", "")), r.get("team")))
    return {"available": True, "rows": rows}
