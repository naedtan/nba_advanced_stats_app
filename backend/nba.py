"""NBA.com data, fetched league-wide and cached.

Every function here makes at most ONE upstream request per cache lifetime,
no matter how many players are viewed. Per-player data is sliced out of the
cached league-wide tables, so clicking a player costs zero NBA.com calls.
"""
from __future__ import annotations

import logging
import time
from typing import Callable

import pandas as pd
from nba_api.stats.endpoints import (
    commonallplayers,
    leaguedashplayershotlocations,
    leaguedashteamshotlocations,
    playergamelogs,
    playerindex,
    scheduleleaguev2,
)
from nba_api.stats.static import teams as static_teams

from . import config
from .cache import EmptyResult, TTLCache

log = logging.getLogger(__name__)
cache = TTLCache(config.CACHE_DIR)
_sample_cache = TTLCache(None)  # memory only, so sample dates never go stale on disk

TEAMS = {t["id"]: t for t in static_teams.get_teams()}
TEAM_ABBR = {tid: t["abbreviation"] for tid, t in TEAMS.items()}

# Shot-zone keys used by the frontend, mapped to NBA.com's zone names.
ZONES = {
    "ra": "Restricted Area",
    "paint": "In The Paint (Non-RA)",
    "mid": "Mid-Range",
    "lc3": "Left Corner 3",
    "rc3": "Right Corner 3",
    "ab3": "Above the Break 3",
}

GAME_LOG_COLUMNS = [
    "PLAYER_ID", "PLAYER_NAME", "TEAM_ID", "TEAM_ABBREVIATION", "GAME_ID", "GAME_DATE",
    "MATCHUP", "WL", "MIN", "FGM", "FGA", "FG3M", "FG3A", "FTM", "FTA", "OREB", "DREB",
    "REB", "AST", "STL", "BLK", "TOV", "PF", "PTS", "PLUS_MINUS", "DD2", "TD3",
]
NUMERIC = [c for c in GAME_LOG_COLUMNS[8:] if c != "WL"]


def _retry(fn: Callable[[], pd.DataFrame], attempts: int = 3) -> pd.DataFrame:
    """NBA.com drops connections under load; retry with backoff, then give up."""
    for i in range(attempts):
        try:
            df = fn()
            if df is None or df.empty:
                raise EmptyResult("NBA.com returned no rows")
            return df
        except Exception as exc:
            if i == attempts - 1:
                raise
            wait = 2 ** i
            log.warning("NBA.com request failed (%s), retrying in %ss", exc, wait)
            time.sleep(wait)
    raise AssertionError("unreachable")


def _flatten(df: pd.DataFrame) -> pd.DataFrame:
    """Shot-location tables come back with two header rows; join them."""
    df = df.copy()
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = ["_".join(str(p) for p in col if p).strip() for col in df.columns.values]
    return df


# --- loaders (one upstream call each) -----------------------------------------

def _load_game_logs() -> pd.DataFrame:
    df = _retry(lambda: playergamelogs.PlayerGameLogs(
        season_nullable=config.SEASON,
        season_type_nullable=config.SEASON_TYPE,
        timeout=config.NBA_TIMEOUT,
    ).get_data_frames()[0])
    df = df[[c for c in GAME_LOG_COLUMNS if c in df.columns]].copy()
    for col in NUMERIC:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)
    df["GAME_DATE"] = pd.to_datetime(df["GAME_DATE"]).dt.strftime("%Y-%m-%d")
    return df.sort_values(["GAME_DATE", "GAME_ID"], ascending=False).reset_index(drop=True)


def _load_players() -> pd.DataFrame:
    try:
        df = _retry(lambda: playerindex.PlayerIndex(
            season=config.SEASON, timeout=config.NBA_TIMEOUT
        ).get_data_frames()[0])
        df = df.rename(columns={"PERSON_ID": "PLAYER_ID"})
        df["PLAYER_NAME"] = (df["PLAYER_FIRST_NAME"].fillna("") + " " + df["PLAYER_LAST_NAME"].fillna("")).str.strip()
        df = df[["PLAYER_ID", "PLAYER_NAME", "TEAM_ID", "POSITION", "JERSEY_NUMBER"]]
    except Exception as exc:  # PlayerIndex is newer and occasionally down
        log.warning("PlayerIndex failed (%s), falling back to CommonAllPlayers", exc)
        df = _retry(lambda: commonallplayers.CommonAllPlayers(
            is_only_current_season=1, season=config.SEASON, timeout=config.NBA_TIMEOUT
        ).get_data_frames()[0])
        df = df.rename(columns={"PERSON_ID": "PLAYER_ID", "DISPLAY_FIRST_LAST": "PLAYER_NAME"})
        df["POSITION"] = ""
        df["JERSEY_NUMBER"] = ""
        df = df[["PLAYER_ID", "PLAYER_NAME", "TEAM_ID", "POSITION", "JERSEY_NUMBER"]]
    df["TEAM_ID"] = pd.to_numeric(df["TEAM_ID"], errors="coerce").fillna(0).astype(int)
    df = df[df["TEAM_ID"].isin(TEAMS.keys())]
    if df.empty:
        raise EmptyResult("no rostered players")
    return df.reset_index(drop=True)


def _load_schedule() -> pd.DataFrame:
    df = _retry(lambda: scheduleleaguev2.ScheduleLeagueV2(
        season=config.SEASON, timeout=config.NBA_TIMEOUT
    ).get_data_frames()[0])
    keep = {
        "gameId": "gameId", "gameDateTimeUTC": "startUtc", "gameDateEst": "dateEst",
        "gameStatus": "status", "gameStatusText": "statusText",
        "homeTeam_teamId": "homeId", "homeTeam_teamTricode": "home", "homeTeam_score": "homeScore",
        "awayTeam_teamId": "awayId", "awayTeam_teamTricode": "away", "awayTeam_score": "awayScore",
    }
    df = df[[c for c in keep if c in df.columns]].rename(columns=keep)
    # Skip preseason/All-Star placeholders that have no real teams.
    df = df[pd.to_numeric(df["homeId"], errors="coerce").isin(TEAMS.keys())].copy()
    df["dateEst"] = pd.to_datetime(df["dateEst"]).dt.strftime("%Y-%m-%d")
    return df.sort_values("startUtc").reset_index(drop=True)


def _load_shot_zones() -> pd.DataFrame:
    df = _retry(lambda: leaguedashplayershotlocations.LeagueDashPlayerShotLocations(
        season=config.SEASON, distance_range="By Zone", per_mode_detailed="PerGame",
        season_type_all_star=config.SEASON_TYPE, timeout=config.NBA_TIMEOUT,
    ).get_data_frames()[0])
    return _flatten(df)


def _load_defense_zones() -> pd.DataFrame:
    df = _retry(lambda: leaguedashteamshotlocations.LeagueDashTeamShotLocations(
        season=config.SEASON, distance_range="By Zone", measure_type_simple="Opponent",
        per_mode_detailed="PerGame", season_type_all_star=config.SEASON_TYPE,
        timeout=config.NBA_TIMEOUT,
    ).get_data_frames()[0])
    return _flatten(df)


LOADERS = {
    "game_logs": _load_game_logs,
    "players": _load_players,
    "schedule": _load_schedule,
    "shot_zones": _load_shot_zones,
    "defense_zones": _load_defense_zones,
}


def table(name: str) -> pd.DataFrame:
    if config.SAMPLE_DATA:
        from . import sample
        return _sample_cache.get(name, float("inf"), sample.LOADERS[name])
    key = f"{config.SEASON}:{name}"
    return cache.get(key, config.TTL[name], LOADERS[name])


def updated_at(name: str) -> float | None:
    return cache.fetched_at(f"{config.SEASON}:{name}")


def warm() -> None:
    """Prefetch everything once at startup so the first visitor doesn't wait."""
    for name in LOADERS:
        try:
            table(name)
        except Exception as exc:
            log.warning("Warm-up of %s failed: %s", name, exc)


# --- shaped data for the API ---------------------------------------------------

STAT_COLS = ["MIN", "PTS", "REB", "AST", "STL", "BLK", "TOV", "FG3M", "OREB", "DREB",
             "FGM", "FGA", "FTM", "FTA", "DD2", "TD3"]


def player_summaries() -> list[dict]:
    """Every rostered player with season per-game averages (one row each)."""
    logs = table("game_logs")
    try:
        roster = table("players")
    except Exception as exc:
        log.warning("Roster unavailable, using game logs only: %s", exc)
        roster = None

    agg = logs.groupby("PLAYER_ID").agg(
        GP=("GAME_ID", "count"), **{c: (c, "mean") for c in STAT_COLS if c in logs.columns}
    )
    last = logs.drop_duplicates("PLAYER_ID").set_index("PLAYER_ID")[["PLAYER_NAME", "TEAM_ID"]]
    df = agg.join(last)
    if roster is not None:
        r = roster.set_index("PLAYER_ID")
        df = df.join(r[["POSITION"]], how="left")
        # Roster team wins (trades), and rostered players with no games yet are included.
        df.loc[df.index.intersection(r.index), "TEAM_ID"] = r["TEAM_ID"]
        missing = r.loc[r.index.difference(df.index), ["PLAYER_NAME", "TEAM_ID", "POSITION"]]
        df = pd.concat([df, missing])
    df = df.reset_index().rename(columns={"index": "PLAYER_ID"})
    out = []
    for row in df.itertuples(index=False):
        tid = int(row.TEAM_ID) if pd.notna(row.TEAM_ID) else 0
        avg = {c.lower(): round(float(getattr(row, c)), 2) for c in STAT_COLS
               if c in df.columns and pd.notna(getattr(row, c))}
        out.append({
            "id": int(row.PLAYER_ID),
            "name": row.PLAYER_NAME,
            "teamId": tid,
            "team": TEAM_ABBR.get(tid, ""),
            "position": (getattr(row, "POSITION", "") or "") if "POSITION" in df.columns and pd.notna(getattr(row, "POSITION", None)) else "",
            "gp": int(row.GP) if pd.notna(row.GP) else 0,
            "avg": avg,
        })
    out.sort(key=lambda p: (-p["avg"].get("min", 0), p["name"]))
    return out


def player_games(player_id: int) -> list[dict]:
    logs = table("game_logs")
    games = logs[logs["PLAYER_ID"] == player_id]
    records = []
    for g in games.to_dict(orient="records"):
        matchup = g.get("MATCHUP") or ""
        records.append({
            "gameId": g["GAME_ID"],
            "date": g["GAME_DATE"],
            "opp": matchup.split(" ")[-1] if matchup else "",
            "home": "@" not in matchup,
            "wl": g.get("WL"),
            **{k.lower(): (round(float(g[k]), 1) if k == "MIN" else int(g[k]))
               for k in STAT_COLS if k in g},
            "pf": int(g.get("PF", 0)),
            "plusMinus": int(g.get("PLUS_MINUS", 0)),
        })
    return records


def player_zones(player_id: int) -> dict | None:
    try:
        df = table("shot_zones")
    except Exception as exc:
        log.warning("Shot zones unavailable: %s", exc)
        return None
    row = df[df["PLAYER_ID"] == player_id]
    if row.empty:
        return None
    r = row.iloc[0]
    zones = {}
    for key, name in ZONES.items():
        fga = float(r.get(f"{name}_FGA", 0) or 0)
        fgm = float(r.get(f"{name}_FGM", 0) or 0)
        zones[key] = {"fga": round(fga, 2), "fgm": round(fgm, 2),
                      "pct": round(fgm / fga * 100, 1) if fga else None}
    return zones


def defense_ranks() -> dict[str, dict[str, int]]:
    """Rank 1 = stingiest defense (lowest opponent FG%) in that zone."""
    df = table("defense_zones")
    ranks = {}
    for key, name in ZONES.items():
        col = f"{name}_OPP_FG_PCT"
        if col in df.columns:
            df[f"{key}_rank"] = df[col].rank(ascending=True, method="min")
    for _, row in df.iterrows():
        abbr = TEAM_ABBR.get(int(row["TEAM_ID"]))
        if not abbr:
            continue
        ranks[abbr] = {k: int(row[f"{k}_rank"]) for k in ZONES if f"{k}_rank" in df.columns}
    return ranks


def _score(v):
    return int(v) if pd.notna(v) else None


def schedule(start: str, days: int) -> list[dict]:
    df = table("schedule")
    end = (pd.Timestamp(start) + pd.Timedelta(days=days)).strftime("%Y-%m-%d")
    window = df[(df["dateEst"] >= start) & (df["dateEst"] < end)]
    out = []
    for g in window.to_dict(orient="records"):
        out.append({
            "gameId": g["gameId"], "date": g["dateEst"], "startUtc": g["startUtc"],
            "status": int(g.get("status") or 1), "statusText": g.get("statusText", ""),
            "home": {"id": int(g["homeId"]), "abbr": g["home"], "score": _score(g.get("homeScore"))},
            "away": {"id": int(g["awayId"]), "abbr": g["away"], "score": _score(g.get("awayScore"))},
        })
    return out
