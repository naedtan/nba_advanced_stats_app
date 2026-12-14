import { useMemo, useState } from 'react'
import { useDefense, usePlayer } from '../lib/api'
import { STATS, RANGES, statById, summarize, toLine, fmt } from '../lib/stats'
import { dayLabel, tipTime } from '../lib/format'
import Headshot from './Headshot'
import LineChart from './LineChart'
import CourtZones from './CourtZones'
import GameLog from './GameLog'
import { Notice, Skeleton } from './States'

export default function PlayerView({ playerId, summary, schedule, scoring, season }) {
  const player = usePlayer(playerId)
  const defense = useDefense()
  const [statId, setStatId] = useState('fpts')
  const [range, setRange] = useState(10)
  const [lineByStat, setLineByStat] = useState({})

  const stat = statById[statId]
  const games = useMemo(() => player.data?.games || [], [player.data])
  const windowed = useMemo(() => (range ? games.slice(0, range) : games), [games, range])
  const values = useMemo(() => windowed.map((g) => stat.get(g, scoring)), [windowed, stat, scoring])

  const seasonAvg = useMemo(() => summarize(games.map((g) => stat.get(g, scoring)), 0).avg, [games, stat, scoring])
  const line = lineByStat[statId] ?? toLine(seasonAvg)
  const setLine = (v) => setLineByStat((m) => ({ ...m, [statId]: v }))
  const s = summarize(values, line)

  const info = player.data?.player || summary
  const nextGame = info && schedule.find((g) => g.status === 1 && (g.home.abbr === info.team || g.away.abbr === info.team))
  const opponent = nextGame && (nextGame.home.abbr === info.team ? nextGame.away.abbr : nextGame.home.abbr)

  if (!playerId) return <Skeleton className="h-96" />
  if (player.isError) {
    return <Notice title="This player didn't load">{player.error.message}</Notice>
  }

  return (
    <article>
      <header className="flex items-center gap-4 sm:gap-5">
        <Headshot id={playerId} name={info?.name} className="h-16 w-16 sm:h-20 sm:w-20" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-4xl font-extrabold leading-none tracking-tight sm:text-6xl">
            {info?.name || <Skeleton className="h-12 w-72" />}
          </h1>
          {info && (
            <p className="mt-1.5 text-muted">
              {[info.team, info.position, season && `${season} season`].filter(Boolean).join(', ')}
              {nextGame && (
                <>
                  . Next: <span className="font-semibold text-ink">{nextGame.home.abbr === info.team ? 'vs' : 'at'} {opponent}</span>,{' '}
                  {dayLabel(nextGame.date)} {tipTime(nextGame.startUtc)}
                </>
              )}
            </p>
          )}
        </div>
      </header>

      <section className="mt-8" aria-label="Recent games against a line">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Segmented label="Stat" options={STATS.map((x) => ({ id: x.id, label: x.label }))} value={statId} onChange={setStatId} />
          <Segmented label="Games" options={RANGES} value={range} onChange={setRange} />
        </div>

        {player.isLoading ? (
          <Skeleton className="mt-6 h-72" />
        ) : games.length === 0 ? (
          <div className="mt-6"><Notice title="No games yet this season">Pick another player from the games list or search.</Notice></div>
        ) : (
          <>
            <p className="mt-6 font-display text-2xl font-bold leading-tight sm:text-3xl" aria-live="polite">
              Over <span className="text-leather">{fmt(line)}</span> {stat.label.toLowerCase()} in{' '}
              <span className="tabular">{s.hits} of {s.n}</span> games
              <span className="ml-3 align-middle font-sans text-base font-normal text-muted">
                average {fmt(s.avg)}, median {fmt(s.median)}
              </span>
            </p>
            <LineChart games={windowed} values={values} line={line} onLineChange={setLine} statLabel={stat.label} />
            <p className="mt-1 text-sm text-muted">Drag the orange line, or focus it and use the arrow keys, to set your own number.</p>
          </>
        )}
      </section>

      <div className="mt-12 grid gap-12 xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <CourtZones zones={player.data?.zones} defense={opponent ? defense.data?.[opponent] : null} opponent={opponent} loading={player.isLoading} />
        <GameLog games={windowed} scoring={scoring} statId={statId} line={line} />
      </div>
    </article>
  )
}

function Segmented({ label, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={o.id === value}
          onClick={() => onChange(o.id)}
          className={`rounded px-2.5 py-1 text-sm ${o.id === value ? 'bg-ink font-semibold text-chalk' : 'bg-paper text-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
