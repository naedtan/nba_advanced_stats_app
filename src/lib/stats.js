import { fantasyPoints } from './scoring'

// Stats a line can be set on. `get` reads one game; scoring is only used by fpts.
export const STATS = [
  { id: 'fpts', label: 'Fantasy points', short: 'FPTS', get: (g, s) => fantasyPoints(g, s) },
  { id: 'pts', label: 'Points', short: 'PTS', get: (g) => g.pts },
  { id: 'reb', label: 'Rebounds', short: 'REB', get: (g) => g.reb },
  { id: 'ast', label: 'Assists', short: 'AST', get: (g) => g.ast },
  { id: 'fg3m', label: '3-pointers', short: '3PM', get: (g) => g.fg3m },
  { id: 'stl', label: 'Steals', short: 'STL', get: (g) => g.stl },
  { id: 'blk', label: 'Blocks', short: 'BLK', get: (g) => g.blk },
  { id: 'tov', label: 'Turnovers', short: 'TOV', get: (g) => g.tov },
  { id: 'pra', label: 'Pts + reb + ast', short: 'PRA', get: (g) => g.pts + g.reb + g.ast },
  { id: 'min', label: 'Minutes', short: 'MIN', get: (g) => g.min },
]
export const statById = Object.fromEntries(STATS.map((s) => [s.id, s]))

export const RANGES = [
  { id: 5, label: 'Last 5' },
  { id: 10, label: 'Last 10' },
  { id: 15, label: 'Last 15' },
  { id: 0, label: 'Season' },
]

export function summarize(values, line) {
  if (!values.length) return { avg: 0, median: 0, hits: 0, n: 0 }
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  const avg = values.reduce((a, b) => a + b, 0) / values.length
  return { avg, median, hits: values.filter((v) => v > line).length, n: values.length }
}

/** Round to the nearest half so a line never lands exactly on a whole-number result. */
export const toLine = (x) => Math.max(0, Math.floor(x) + 0.5)

export const fmt = (x, digits = 1) => (Number.isInteger(x) ? String(x) : x.toFixed(digits))
