"""Fantasy scoring using Sleeper's scoring_settings keys.

The frontend has a JS copy of this (src/lib/scoring.js) so changing weights
re-scores instantly without a request; keep the two in sync.
"""
from __future__ import annotations

# Sleeper's default NBA points scoring. Importing a league ID replaces this
# with that league's exact settings.
SLEEPER_DEFAULT = {
    "pts": 0.5, "reb": 1, "ast": 1, "stl": 2, "blk": 2, "to": -1, "tpm": 0.5,
    "dd": 1, "td": 2, "bonus_pt_40p": 2, "bonus_pt_50p": 2,
}

# Sleeper key -> how to read it from a game (keys of backend.nba.player_games).
STAT_KEYS = {
    "pts": "pts", "reb": "reb", "ast": "ast", "stl": "stl", "blk": "blk", "to": "tov",
    "tpm": "fg3m", "fgm": "fgm", "fga": "fga", "ftm": "ftm", "fta": "fta",
    "oreb": "oreb", "dreb": "dreb", "dd": "dd2", "td": "td3",
}


def fantasy_points(game: dict, scoring: dict | None = None) -> float:
    s = scoring or SLEEPER_DEFAULT
    total = 0.0
    for key, weight in s.items():
        if key in STAT_KEYS:
            total += weight * float(game.get(STAT_KEYS[key], 0) or 0)
    fgmi = float(game.get("fga", 0)) - float(game.get("fgm", 0))
    ftmi = float(game.get("fta", 0)) - float(game.get("ftm", 0))
    total += s.get("fgmi", 0) * fgmi + s.get("ftmi", 0) * ftmi
    pts = float(game.get("pts", 0))
    if pts >= 40:
        total += s.get("bonus_pt_40p", 0)
    if pts >= 50:
        total += s.get("bonus_pt_50p", 0)
    if float(game.get("reb", 0)) >= 20:
        total += s.get("bonus_reb_20p", 0)
    if float(game.get("ast", 0)) >= 15:
        total += s.get("bonus_ast_15p", 0)
    return round(total, 2)


def supported_keys() -> set[str]:
    return set(STAT_KEYS) | {"fgmi", "ftmi", "bonus_pt_40p", "bonus_pt_50p", "bonus_reb_20p", "bonus_ast_15p"}
