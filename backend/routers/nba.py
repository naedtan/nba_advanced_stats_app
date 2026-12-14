from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Query

from .. import config, nba

router = APIRouter(prefix="/api", tags=["nba"])


def _upstream(fn, *args):
    """Turn NBA.com outages into a clear 503 instead of an empty 200."""
    try:
        return fn(*args)
    except Exception as exc:
        raise HTTPException(503, f"NBA.com data is unavailable right now ({type(exc).__name__}). Try again in a minute.")


@router.get("/meta")
def meta():
    return {
        "season": config.SEASON,
        "seasonType": config.SEASON_TYPE,
        "sample": config.SAMPLE_DATA,
        "updatedAt": {name: nba.updated_at(name) for name in nba.LOADERS},
        "teams": [{"id": tid, "abbr": t["abbreviation"], "name": t["full_name"]} for tid, t in nba.TEAMS.items()],
    }


@router.get("/players")
def players():
    return _upstream(nba.player_summaries)


@router.get("/players/{player_id}")
def player(player_id: int):
    games = _upstream(nba.player_games, player_id)
    summary = next((p for p in _upstream(nba.player_summaries) if p["id"] == player_id), None)
    if summary is None and not games:
        raise HTTPException(404, "No player with that ID this season.")
    return {"player": summary, "games": games, "zones": nba.player_zones(player_id)}


@router.get("/schedule")
def schedule(start: str | None = None, days: int = Query(7, ge=1, le=31)):
    # NBA.com dates games in US Eastern time.
    start = start or datetime.now(ZoneInfo("America/New_York")).strftime("%Y-%m-%d")
    return _upstream(nba.schedule, start, days)


@router.get("/defense")
def defense():
    return _upstream(nba.defense_ranks)
