"""Runtime settings. Everything can be overridden with environment variables."""
from __future__ import annotations

import os
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def current_season(today: date | None = None) -> str:
    """NBA season string for a date, e.g. 2026-27 from August 2026 through July 2027."""
    today = today or date.today()
    start = today.year if today.month >= 8 else today.year - 1
    return f"{start}-{(start + 1) % 100:02d}"


SEASON = os.environ.get("NBA_SEASON") or current_season()
SEASON_TYPE = os.environ.get("NBA_SEASON_TYPE", "Regular Season")
CACHE_DIR = Path(os.environ.get("CACHE_DIR", ROOT / ".cache"))
NBA_TIMEOUT = int(os.environ.get("NBA_TIMEOUT", "30"))
# Comma-separated list of allowed browser origins in production; the Vite dev
# server proxies /api so it needs none.
CORS_ORIGINS = [o for o in os.environ.get("CORS_ORIGINS", "").split(",") if o]
# Set WARM_CACHE=0 to skip prefetching league data on startup (tests do).
WARM_CACHE = os.environ.get("WARM_CACHE", "1") != "0"

# SAMPLE_DATA=1 serves made-up data (no NBA.com calls) for offline work.
SAMPLE_DATA = os.environ.get("SAMPLE_DATA") == "1"

# Cache lifetimes in seconds. Game logs change during game nights, rosters and
# shot zones barely move within a day.
TTL = {
    "game_logs": int(os.environ.get("TTL_GAME_LOGS", 20 * 60)),
    "schedule": int(os.environ.get("TTL_SCHEDULE", 30 * 60)),
    "players": 6 * 3600,
    "shot_zones": 6 * 3600,
    "defense_zones": 6 * 3600,
    "sleeper_league": 3600,
}
