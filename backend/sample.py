"""Deterministic made-up data for offline development and tests.

Enabled with SAMPLE_DATA=1. The UI shows a banner whenever it is on, so it
can't be mistaken for real stats.
"""
from __future__ import annotations

import random
from datetime import date, datetime, timedelta, timezone

import pandas as pd

from .nba import TEAMS, ZONES

FIRST = ["Jalen", "Marcus", "Tyrese", "Devin", "Andre", "Luka", "Jaylen", "Cade", "Evan", "Scottie",
         "Miles", "Darius", "Keegan", "Paolo", "Franz", "Alperen", "Desmond", "Trey", "Jabari", "Amen"]
LAST = ["Holloway", "Pruitt", "Vance", "Okafor", "Delgado", "Brennan", "Castile", "Whitfield", "Moreau",
        "Lindqvist", "Achebe", "Sorensen", "Haddad", "Kowalski", "Ferreira", "Nakamura", "Duarte", "Ibarra"]
POS = ["G", "G", "F", "F", "C", "G-F", "F-C", "G", "F"]


def _rng():
    return random.Random(2026)


def players() -> pd.DataFrame:
    rng = _rng()
    rows, pid = [], 1630000
    for tid in TEAMS:
        for slot in range(9):
            rows.append({"PLAYER_ID": pid, "PLAYER_NAME": f"{rng.choice(FIRST)} {rng.choice(LAST)}",
                         "TEAM_ID": tid, "POSITION": POS[slot], "JERSEY_NUMBER": str(rng.randint(0, 99))})
            pid += 1
    return pd.DataFrame(rows)


def schedule(today: date | None = None) -> pd.DataFrame:
    rng = _rng()
    today = today or date.today()
    ids = list(TEAMS)
    rows = []
    for d in range(-30, 10):
        day = today + timedelta(days=d)
        rng.shuffle(ids)
        for i in range(0, rng.choice([16, 20, 24, 28]), 2):
            home, away = ids[i], ids[i + 1]
            start = datetime(day.year, day.month, day.day, 23, 0, tzinfo=timezone.utc) + timedelta(hours=i % 3)
            done = d < 0
            rows.append({
                "gameId": f"002{d + 100:04d}{i:02d}", "startUtc": start.isoformat().replace("+00:00", "Z"),
                "dateEst": day.isoformat(), "status": 3 if done else 1,
                "statusText": "Final" if done else f"{7 + i % 3}:00 pm ET",
                "homeId": home, "home": TEAMS[home]["abbreviation"], "homeScore": rng.randint(95, 130) if done else None,
                "awayId": away, "away": TEAMS[away]["abbreviation"], "awayScore": rng.randint(95, 130) if done else None,
            })
    return pd.DataFrame(rows)


def game_logs() -> pd.DataFrame:
    rng = _rng()
    roster = players()
    sched = schedule()
    done = sched[sched["status"] == 3]
    rows = []
    for p in roster.itertuples():
        tier = rng.random()
        minutes = 14 + tier * 22
        for g in done.itertuples():
            if p.TEAM_ID not in (g.homeId, g.awayId):
                continue
            home = p.TEAM_ID == g.homeId
            opp = g.away if home else g.home
            abbr = TEAMS[p.TEAM_ID]["abbreviation"]
            m = max(0.0, rng.gauss(minutes, 5))
            rate = m / 36
            pts = max(0, int(rng.gauss(10 + tier * 20, 6) * rate))
            reb = max(0, int(rng.gauss(4 + tier * 6, 2.5) * rate))
            ast = max(0, int(rng.gauss(2 + tier * 6, 2) * rate))
            fga = max(pts // 2, 1)
            fgm = min(fga, pts // 2 - rng.randint(0, 2) if pts > 4 else pts // 2)
            fg3m = rng.randint(0, max(0, pts // 9))
            cats = sum(x >= 10 for x in (pts, reb, ast))
            won = (g.homeScore > g.awayScore) == home
            rows.append({
                "PLAYER_ID": p.PLAYER_ID, "PLAYER_NAME": p.PLAYER_NAME, "TEAM_ID": p.TEAM_ID,
                "TEAM_ABBREVIATION": abbr, "GAME_ID": g.gameId, "GAME_DATE": g.dateEst,
                "MATCHUP": f"{abbr} vs. {opp}" if home else f"{abbr} @ {opp}", "WL": "W" if won else "L",
                "MIN": round(m, 1), "FGM": max(fgm, 0), "FGA": fga, "FG3M": fg3m, "FG3A": fg3m * 2 + 1,
                "FTM": max(0, pts - 2 * max(fgm, 0) - fg3m), "FTA": max(0, pts - 2 * max(fgm, 0) - fg3m) + 1,
                "OREB": reb // 4, "DREB": reb - reb // 4, "REB": reb, "AST": ast,
                "STL": rng.randint(0, 3), "BLK": rng.randint(0, 2), "TOV": rng.randint(0, 4), "PF": rng.randint(0, 5),
                "PTS": pts, "PLUS_MINUS": rng.randint(-15, 15), "DD2": int(cats >= 2), "TD3": int(cats >= 3),
            })
    return pd.DataFrame(rows).sort_values(["GAME_DATE", "GAME_ID"], ascending=False).reset_index(drop=True)


def shot_zones() -> pd.DataFrame:
    rng = _rng()
    rows = []
    for p in players().itertuples():
        row = {"PLAYER_ID": p.PLAYER_ID}
        for name in ZONES.values():
            fga = round(rng.uniform(0.2, 5), 2)
            row[f"{name}_FGA"] = fga
            row[f"{name}_FGM"] = round(fga * rng.uniform(0.28, 0.68), 2)
        rows.append(row)
    return pd.DataFrame(rows)


def defense_zones() -> pd.DataFrame:
    rng = _rng()
    return pd.DataFrame([{"TEAM_ID": tid, **{f"{n}_OPP_FG_PCT": rng.uniform(0.3, 0.68) for n in ZONES.values()}}
                         for tid in TEAMS])


LOADERS = {"game_logs": game_logs, "players": players, "schedule": schedule,
           "shot_zones": shot_zones, "defense_zones": defense_zones}
