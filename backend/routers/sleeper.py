from __future__ import annotations

import requests
from fastapi import APIRouter, HTTPException

from .. import config, scoring
from ..nba import cache

router = APIRouter(prefix="/api/sleeper", tags=["sleeper"])


def _fetch_league(league_id: str) -> dict:
    r = requests.get(f"https://api.sleeper.app/v1/league/{league_id}", timeout=10)
    r.raise_for_status()
    data = r.json()
    if not data:
        raise LookupError("not found")
    return data


@router.get("/league/{league_id}")
def league(league_id: str):
    if not league_id.isdigit():
        raise HTTPException(400, "A Sleeper league ID is a long number from the league's URL.")
    try:
        data = cache.get(f"sleeper:{league_id}", config.TTL["sleeper_league"], lambda: _fetch_league(league_id))
    except LookupError:
        raise HTTPException(404, "Sleeper has no league with that ID.")
    except Exception:
        raise HTTPException(503, "Couldn't reach Sleeper. Try again in a minute.")
    if data.get("sport") != "nba":
        raise HTTPException(400, "That league isn't an NBA league.")
    settings = data.get("scoring_settings") or {}
    supported = scoring.supported_keys()
    return {
        "id": league_id,
        "name": data.get("name"),
        "season": data.get("season"),
        "scoring": {k: v for k, v in settings.items() if k in supported},
        "ignored": sorted(k for k, v in settings.items() if k not in supported and v),
    }
