import { fantasyPoints } from '../lib/scoring'
import { statById, fmt } from '../lib/stats'
import { gameDate } from '../lib/format'

const COLS = [
  ['min', 'MIN'], ['pts', 'PTS'], ['reb', 'REB'], ['ast', 'AST'], ['fg3m', '3PM'],
  ['stl', 'STL'], ['blk', 'BLK'], ['tov', 'TOV'],
]

export default function GameLog({ games, scoring, statId, line }) {
  const stat = statById[statId]
  return (
    <section aria-labelledby="log-title" className="min-w-0">
      <h2 id="log-title" className="font-display text-2xl font-bold">Game log</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm tabular">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="py-2 pr-2 font-semibold">Date</th>
              <th className="pr-2 font-semibold">Opp</th>
              {COLS.map(([k, label]) => (
                <th key={k} className={`px-1.5 text-right font-semibold ${k === statId ? 'text-lane' : ''}`}>{label}</th>
              ))}
              <th className={`pl-2 text-right font-semibold ${statId === 'fpts' ? 'text-lane' : ''}`}>FPTS</th>
            </tr>
          </thead>
          <tbody>
            {games.map((g) => {
              const over = stat.get(g, scoring) > line
              return (
                <tr key={g.gameId} className="border-b border-rule">
                  <td className="whitespace-nowrap py-2 pr-2 text-muted">{gameDate(g.date)}</td>
                  <td className="whitespace-nowrap pr-2 font-semibold">
                    {g.home ? 'vs' : '@'} {g.opp} <span className={`ml-1 text-xs font-normal ${g.wl === 'W' ? 'text-lane' : 'text-muted'}`}>{g.wl}</span>
                  </td>
                  {COLS.map(([k]) => (
                    <td key={k} className={`px-1.5 text-right ${k === statId ? (over ? 'font-semibold text-lane' : 'text-muted') : ''}`}>
                      {k === 'min' ? Math.round(g.min) : g[k]}
                    </td>
                  ))}
                  <td className={`pl-2 text-right ${statId === 'fpts' ? (over ? 'font-semibold text-lane' : 'text-muted') : 'font-semibold'}`}>
                    {fmt(fantasyPoints(g, scoring))}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
