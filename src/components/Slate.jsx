import { useMemo, useState } from 'react'
import { logoUrl, usePrefetchPlayer, useProjections } from '../lib/api'
import { averageFantasyPoints } from '../lib/scoring'
import { dayLabel, shortDay, tipTime, todayEst } from '../lib/format'
import { fmt } from '../lib/stats'
import { Skeleton } from './States'

/**
 * The day's games, each opening to both rosters ranked by fantasy points.
 * When the projection model is available its numbers replace season averages.
 */
export default function Slate({ schedule, players, scoring, activeId, onSelect, onClose }) {
  const today = todayEst()
  const days = useMemo(() => {
    const byDay = new Map()
    for (const g of schedule.data || []) {
      if (!byDay.has(g.date)) byDay.set(g.date, [])
      byDay.get(g.date).push(g)
    }
    return [...byDay.entries()]
  }, [schedule.data])

  const [pickedDay, setDay] = useState(null)
  const day = pickedDay ?? days[0]?.[0] ?? today
  const games = days.find(([d]) => d === day)?.[1] || []

  const projections = useProjections(day, scoring)
  const projByNbaId = useMemo(() => {
    const m = new Map()
    if (projections.data?.available) for (const r of projections.data.rows) if (r.nbaId) m.set(r.nbaId, r)
    return m
  }, [projections.data])
  const hasProj = projByNbaId.size > 0

  const byTeam = useMemo(() => {
    const m = new Map()
    for (const p of players) {
      if (!p.gp) continue
      const proj = projByNbaId.get(p.id)
      const value = proj ? proj.fpts : averageFantasyPoints(p.avg, scoring)
      if (!m.has(p.team)) m.set(p.team, [])
      m.get(p.team).push({ ...p, value, proj })
    }
    for (const list of m.values()) list.sort((a, b) => b.value - a.value)
    return m
  }, [players, scoring, projByNbaId])

  return (
    <nav aria-label="Games" className="pb-8">
      <div className="flex items-baseline justify-between px-4 pb-2 pt-5">
        <h2 className="font-display text-2xl font-bold">Games</h2>
        {onClose && <button onClick={onClose} className="text-sm font-semibold text-lane">Close</button>}
      </div>

      <div className="flex gap-1 overflow-x-auto px-4 pb-3" role="tablist" aria-label="Day">
        {days.map(([d]) => (
          <button
            key={d}
            role="tab"
            aria-selected={d === day}
            onClick={() => setDay(d)}
            className={`shrink-0 rounded px-2.5 py-1 text-sm ${d === day ? 'bg-ink font-semibold text-chalk' : 'text-muted hover:bg-paper hover:text-ink'}`}
          >
            {d === today ? 'Today' : shortDay(d)}
          </button>
        ))}
      </div>

      {schedule.isLoading && <div className="space-y-2 px-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>}
      {schedule.isError && <p className="px-4 text-sm text-muted">The schedule didn't load. {schedule.error.message}</p>}
      {schedule.isSuccess && games.length === 0 && (
        <p className="px-4 text-sm text-muted">No games on {dayLabel(day, today)}. Pick another day above.</p>
      )}

      <p className="px-4 pb-1 text-xs text-muted">
        {hasProj ? 'Projected fantasy points' : 'Season average fantasy points'}
      </p>
      <ul>
        {games.map((g) => (
          <Game key={g.gameId} game={g} byTeam={byTeam} activeId={activeId} onSelect={onSelect} />
        ))}
      </ul>
    </nav>
  )
}

function Game({ game, byTeam, activeId, onSelect }) {
  const containsActive = [game.away.abbr, game.home.abbr].some((t) => byTeam.get(t)?.some((p) => p.id === activeId))
  const [open, setOpen] = useState(containsActive)
  const final = game.status === 3
  const live = game.status === 2

  return (
    <li className="border-t border-rule">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-paper"
      >
        <TeamMark team={game.away} />
        <span className="text-xs text-muted">at</span>
        <TeamMark team={game.home} />
        <span className={`ml-auto text-sm tabular ${live ? 'font-semibold text-leather' : 'text-muted'}`}>
          {final || live ? `${game.away.score ?? 0}-${game.home.score ?? 0}` : tipTime(game.startUtc)}
          {final && ' F'}
        </span>
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-x-3 px-4 pb-3">
          {[game.away, game.home].map((t) => (
            <Roster key={t.abbr} players={byTeam.get(t.abbr) || []} activeId={activeId} onSelect={onSelect} />
          ))}
        </div>
      )}
    </li>
  )
}

function TeamMark({ team }) {
  return (
    <span className="flex items-center gap-1.5">
      <img src={logoUrl(team.id)} alt="" className="h-6 w-6" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
      <span className="font-display text-lg font-bold">{team.abbr}</span>
    </span>
  )
}

function Roster({ players, activeId, onSelect }) {
  const prefetch = usePrefetchPlayer()
  const [all, setAll] = useState(false)
  const shown = all ? players : players.slice(0, 8)
  return (
    <ul className="min-w-0">
      {shown.map((p) => (
        <li key={p.id}>
          <button
            onClick={() => onSelect(p.id)}
            onMouseEnter={() => prefetch(p.id)}
            onFocus={() => prefetch(p.id)}
            aria-current={p.id === activeId ? 'true' : undefined}
            className={`flex w-full items-baseline gap-1 rounded px-1.5 py-1 text-left text-sm ${p.id === activeId ? 'bg-lane text-paper' : 'hover:bg-paper'}`}
          >
            <span className="min-w-0 flex-1 truncate">{p.name.replace(/^(\S)\S*\s/, '$1. ')}</span>
            <span className={`tabular text-xs ${p.id === activeId ? 'text-paper' : 'text-muted'}`}>{fmt(p.value)}</span>
          </button>
        </li>
      ))}
      {players.length > 8 && (
        <li>
          <button onClick={() => setAll((a) => !a)} className="px-1.5 py-1 text-xs font-semibold text-lane">
            {all ? 'Show fewer' : `Show all ${players.length}`}
          </button>
        </li>
      )}
    </ul>
  )
}
