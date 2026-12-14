# Courtside

Fantasy basketball research for Sleeper points leagues: pick a player, set a line on fantasy points (or any stat) and see how often they clear it, with shot zones, the next opponent's defense, and a game log. Scoring is configurable and can be imported from any Sleeper league.

## Run it

```bash
# backend (Python 3.11+)
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python server.py                 # http://127.0.0.1:8000, API docs at /docs

# frontend
npm install
npm run dev                      # http://localhost:5173, /api is proxied to the backend
```

No NBA.com access (or working offline)? `SAMPLE_DATA=1 python server.py` serves made-up data, and the site shows a banner while it's on.

For a single-process deploy, run `npm run build` and start the backend: it serves `dist/` itself.

## How data loading works

The backend never calls NBA.com per player click. It pulls five league-wide tables and slices them:

| Table | NBA.com endpoint | Refreshed |
|---|---|---|
| Every player's game logs | `PlayerGameLogs` | 20 min |
| Full season schedule | `ScheduleLeagueV2` | 30 min |
| Rosters and positions | `PlayerIndex` (falls back to `CommonAllPlayers`) | 6 h |
| Player shot zones | `LeagueDashPlayerShotLocations` | 6 h |
| Team zone defense | `LeagueDashTeamShotLocations` | 6 h |

The cache (`backend/cache.py`) keeps each table in memory and on disk (`.cache/`), so restarts are instant. When a table expires, visitors keep getting the old copy while one background thread refreshes it. Failed or empty responses are never cached; the last good copy stays in use. All tables are prefetched at startup.

The frontend uses TanStack Query, so revisiting a player is instant and hovering a name in search or the games list preloads it.

The season is worked out from today's date (`2026-27` from August 2026). Override with `NBA_SEASON=2025-26`.

## Layout

```
backend/
  main.py            FastAPI app, serves dist/ in production
  config.py          env settings, season, cache lifetimes
  cache.py           TTL + disk cache, stale-while-revalidate
  nba.py             NBA.com loaders and per-player slicing
  scoring.py         Sleeper scoring (mirrored in src/lib/scoring.js)
  sample.py          made-up data for SAMPLE_DATA=1 and tests
  routers/           /api/meta, players, schedule, defense, sleeper, projections
model/               projection model (separate branch), used by /api/projections
src/
  App.jsx            layout and state
  components/        TopBar, PlayerSearch, Slate, PlayerView, LineChart, CourtZones, GameLog, ScoringDialog
  lib/               api hooks, scoring, stats, formatting
tests/               pytest: cache behaviour and API
```

`/api/projections?date=YYYY-MM-DD` calls `model.project.project_slate(date, scoring)` when the `model/` package is present, caches it for 15 minutes, and maps Sleeper player IDs to NBA.com IDs. The games list then shows projected fantasy points instead of season averages.

## Tests

```bash
pytest            # backend
npm run lint && npm run build
```
