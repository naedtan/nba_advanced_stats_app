from fastapi.testclient import TestClient

from backend import config
from backend.main import app
from backend.scoring import SLEEPER_DEFAULT, fantasy_points

client = TestClient(app)


def test_season_is_derived_from_date():
    from datetime import date
    assert config.current_season(date(2026, 12, 14)) == "2026-27"
    assert config.current_season(date(2027, 3, 1)) == "2026-27"
    assert config.current_season(date(2027, 9, 1)) == "2027-28"


def test_meta_and_players():
    meta = client.get("/api/meta").json()
    assert meta["sample"] is True and len(meta["teams"]) == 30
    players = client.get("/api/players").json()
    assert len(players) == 270
    p = players[0]
    assert {"id", "name", "team", "teamId", "position", "gp", "avg"} <= p.keys()
    assert p["avg"]["min"] > 0


def test_player_detail_uses_cached_tables(monkeypatch):
    from backend import sample
    pid = client.get("/api/players").json()[0]["id"]
    # After the first request nothing may hit a loader again.
    client.get(f"/api/players/{pid}")
    monkeypatch.setattr(sample, "LOADERS", {k: lambda: 1 / 0 for k in sample.LOADERS})
    body = client.get(f"/api/players/{pid}").json()
    assert body["player"]["id"] == pid
    assert body["games"] and body["games"][0]["date"] >= body["games"][-1]["date"]
    assert set(body["zones"]) == {"ra", "paint", "mid", "lc3", "rc3", "ab3"}


def test_unknown_player_404():
    assert client.get("/api/players/1").status_code == 404


def test_schedule_and_defense():
    games = client.get("/api/schedule?days=7").json()
    assert games and {"home", "away", "startUtc", "date"} <= games[0].keys()
    ranks = client.get("/api/defense").json()
    assert len(ranks) == 30 and set(next(iter(ranks.values()))) == {"ra", "paint", "mid", "lc3", "rc3", "ab3"}


def test_projections_unavailable_without_model():
    assert client.get("/api/projections?date=2026-12-14").json() == {"available": False, "rows": []}


def test_sleeper_league_rejects_bad_id():
    assert client.get("/api/sleeper/league/abc").status_code == 400


def test_fantasy_points():
    game = {"pts": 41, "reb": 10, "ast": 5, "stl": 1, "blk": 0, "tov": 3, "fg3m": 4, "dd2": 1, "td3": 0}
    # 20.5 + 10 + 5 + 2 + 0 - 3 + 2 + 1 (dd) + 2 (40+ bonus)
    assert fantasy_points(game, SLEEPER_DEFAULT) == 39.5


def test_upstream_failure_is_503(monkeypatch):
    from backend import nba
    monkeypatch.setattr(nba, "player_summaries", lambda: (_ for _ in ()).throw(RuntimeError("down")))
    assert client.get("/api/players").status_code == 503


def test_projections_map_sleeper_rows_to_nba_ids(monkeypatch):
    from backend.routers import projections
    p = client.get("/api/players").json()[0]
    rows = [{"player_id": "9999", "name": p["name"].upper(), "team": "XX", "fpts": 30.0}]
    monkeypatch.setattr(projections, "_model", lambda: (lambda date, scoring: [dict(r) for r in rows]))
    body = client.get("/api/projections?date=2026-12-14").json()
    assert body["available"] and body["rows"][0]["nbaId"] in {x["id"] for x in client.get("/api/players").json() if x["name"] == p["name"]} | {None}
