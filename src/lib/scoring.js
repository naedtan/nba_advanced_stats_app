import { useEffect, useState } from 'react'

// Sleeper's default NBA points scoring. Mirrors backend/scoring.py.
export const SLEEPER_DEFAULT = {
  pts: 0.5, reb: 1, ast: 1, stl: 2, blk: 2, to: -1, tpm: 0.5,
  dd: 1, td: 2, bonus_pt_40p: 2, bonus_pt_50p: 2,
}

// Sleeper key -> game field, plus the label shown in the scoring editor.
export const SCORING_FIELDS = [
  ['pts', 'pts', 'Point'],
  ['reb', 'reb', 'Rebound'],
  ['ast', 'ast', 'Assist'],
  ['stl', 'stl', 'Steal'],
  ['blk', 'blk', 'Block'],
  ['to', 'tov', 'Turnover'],
  ['tpm', 'fg3m', '3-pointer made'],
  ['fgm', 'fgm', 'Field goal made'],
  ['fga', 'fga', 'Field goal attempt'],
  ['ftm', 'ftm', 'Free throw made'],
  ['fta', 'fta', 'Free throw attempt'],
  ['oreb', 'oreb', 'Offensive rebound'],
  ['dreb', 'dreb', 'Defensive rebound'],
  ['dd', 'dd2', 'Double-double'],
  ['td', 'td3', 'Triple-double'],
]
export const BONUS_FIELDS = [
  ['fgmi', 'Missed field goal'],
  ['ftmi', 'Missed free throw'],
  ['bonus_pt_40p', '40+ point game'],
  ['bonus_pt_50p', '50+ point game'],
  ['bonus_reb_20p', '20+ rebound game'],
  ['bonus_ast_15p', '15+ assist game'],
]

function linearPoints(g, s) {
  let total = 0
  for (const [key, field] of SCORING_FIELDS) total += (s[key] || 0) * (g[field] || 0)
  total += (s.fgmi || 0) * ((g.fga || 0) - (g.fgm || 0))
  total += (s.ftmi || 0) * ((g.fta || 0) - (g.ftm || 0))
  return total
}

const round2 = (x) => Math.round(x * 100) / 100

/** Fantasy points for one game (game fields as returned by /api/players/:id). */
export function fantasyPoints(g, s) {
  let total = linearPoints(g, s)
  if (g.pts >= 40) total += s.bonus_pt_40p || 0
  if (g.pts >= 50) total += s.bonus_pt_50p || 0
  if (g.reb >= 20) total += s.bonus_reb_20p || 0
  if (g.ast >= 15) total += s.bonus_ast_15p || 0
  return round2(total)
}

/**
 * Season-average fantasy points from per-game averages. Exact for every
 * per-stat weight and for double/triple-doubles (their averages are rates);
 * only the rare 40/50-point style bonuses are left out.
 */
export const averageFantasyPoints = (avg, s) => round2(linearPoints(avg, s))

const STORAGE_KEY = 'courtside.scoring'
const DEFAULT_STATE = { source: 'default', name: 'Sleeper default', weights: SLEEPER_DEFAULT }

export function useScoring() {
  const [state, setState] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || DEFAULT_STATE } catch { return DEFAULT_STATE }
  })
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) }, [state])
  return [state, setState, () => setState(DEFAULT_STATE)]
}
