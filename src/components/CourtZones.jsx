import { useState } from 'react'
import { Skeleton } from './States'

// Half court, 500 x 470, basket at the bottom. Zone shapes follow NBA.com's zone definitions.
const ZONES = {
  ab3: { d: 'M 0 330 L 44 330 Q 250 100 456 330 L 500 330 L 500 0 L 0 0 Z', x: 250, y: 90, label: 'Above the break 3' },
  mid: { d: 'M 44 470 L 44 330 Q 250 100 456 330 L 456 470 L 330 470 L 330 280 L 170 280 L 170 470 Z', x: 250, y: 238, label: 'Mid-range' },
  lc3: { d: 'M 0 330 L 44 330 L 44 470 L 0 470 Z', x: 22, y: 400, label: 'Left corner 3' },
  rc3: { d: 'M 456 330 L 500 330 L 500 470 L 456 470 Z', x: 478, y: 400, label: 'Right corner 3' },
  paint: { d: 'M 170 470 L 170 280 L 330 280 L 330 470 Z', x: 250, y: 330, label: 'Paint' },
  ra: { d: 'M 210 470 L 210 417.5 A 40 40 0 0 1 290 417.5 L 290 470 Z', x: 250, y: 408, label: 'Restricted area' },
}
const THREES = new Set(['ab3', 'lc3', 'rc3'])

const MODES = [
  { id: 'share', label: 'Where points come from' },
  { id: 'accuracy', label: 'Accuracy' },
  { id: 'defense', label: 'Opponent defense' },
]

// Painted-key blue at varying strength over maple.
const blue = (t) => `rgba(27, 79, 140, ${0.08 + 0.8 * Math.min(1, Math.max(0, t))})`
// Defense: soft (high rank number) is blue, tough (rank 1) is orange.
const defenseFill = (rank) =>
  rank <= 10 ? `rgba(232, 100, 27, ${0.85 - (rank - 1) * 0.06})` : rank >= 21 ? `rgba(27, 79, 140, ${0.3 + (rank - 21) * 0.06})` : 'rgba(21, 34, 51, 0.06)'

export default function CourtZones({ zones, defense, opponent, loading }) {
  const [mode, setMode] = useState('share')
  const totalPts = zones
    ? Object.entries(zones).reduce((sum, [k, z]) => sum + z.fgm * (THREES.has(k) ? 3 : 2), 0)
    : 0

  const view = (key) => {
    const z = zones?.[key]
    if (mode === 'defense') {
      const rank = defense?.[key]
      return rank ? { fill: defenseFill(rank), text: `#${rank}`, sub: rank <= 10 ? 'tough' : rank >= 21 ? 'soft' : '' } : { fill: 'transparent', text: '' }
    }
    if (!z || !z.fga) return { fill: 'transparent', text: '' }
    if (mode === 'share') {
      const share = totalPts ? (z.fgm * (THREES.has(key) ? 3 : 2)) / totalPts : 0
      return { fill: blue(share * 2.2), text: `${Math.round(share * 100)}%`, sub: `${z.fga.toFixed(1)} att` }
    }
    // Accuracy relative to a rough league norm for the zone.
    const norm = { ra: 64, paint: 43, mid: 42, lc3: 39, rc3: 39, ab3: 35 }[key]
    return { fill: blue(0.5 + (z.pct - norm) / 24), text: `${Math.round(z.pct)}%`, sub: `${z.fgm.toFixed(1)}/${z.fga.toFixed(1)}` }
  }

  const caption = {
    share: 'Share of field-goal points by zone, per game this season. Free throws are not included.',
    accuracy: 'Field-goal percentage by zone. Deeper blue is better than the typical NBA shooter there.',
    defense: opponent
      ? `${opponent}'s rank in opponent field-goal percentage allowed. #1 allows the lowest.`
      : 'No upcoming game found, so there is no opponent to compare.',
  }[mode]

  return (
    <section aria-labelledby="zones-title">
      <h2 id="zones-title" className="font-display text-2xl font-bold">Shot zones</h2>
      <div role="radiogroup" aria-label="Zone view" className="mt-3 flex flex-wrap gap-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="radio"
            aria-checked={m.id === mode}
            onClick={() => setMode(m.id)}
            className={`rounded px-2.5 py-1 text-sm ${m.id === mode ? 'bg-ink font-semibold text-chalk' : 'bg-paper text-muted hover:text-ink'}`}
          >
            {m.id === 'defense' && opponent ? `${opponent} defense` : m.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Skeleton className="mt-4 aspect-[500/470] w-full max-w-[520px]" />
      ) : !zones && mode !== 'defense' ? (
        <p className="mt-4 text-muted">No shot-zone data for this player yet.</p>
      ) : (
        <svg viewBox="0 0 500 470" className="mt-4 w-full max-w-[520px]" role="img" aria-label={caption}>
          <rect width="500" height="470" fill="#EBD3A8" />
          {Object.entries(ZONES).map(([key, z]) => (
            <path key={key} d={z.d} fill={view(key).fill} stroke="#F7EBD6" strokeWidth="3" />
          ))}
          {/* court lines */}
          <g fill="none" stroke="#152233" strokeOpacity="0.55" strokeWidth="2">
            <path d="M 44 470 L 44 330 Q 250 100 456 330 L 456 470" />
            <rect x="170" y="280" width="160" height="190" />
            <path d="M 190 280 A 60 60 0 0 1 310 280" />
            <path d="M 210 417.5 A 40 40 0 0 1 290 417.5" strokeDasharray="4 4" />
            <line x1="220" y1="455" x2="280" y2="455" strokeWidth="3" strokeOpacity="0.8" />
            <circle cx="250" cy="441" r="7.5" stroke="#E8641B" strokeOpacity="1" strokeWidth="2.5" />
          </g>
          {Object.entries(ZONES).map(([key, z]) => {
            const v = view(key)
            if (!v.text) return null
            const narrow = key === 'lc3' || key === 'rc3'
            return (
              <g key={key} className="pointer-events-none">
                <text x={z.x} y={z.y} textAnchor="middle" className="fill-ink font-display font-bold" fontSize={narrow ? 17 : 24}>{v.text}</text>
                {v.sub && <text x={z.x} y={z.y + 17} textAnchor="middle" className="fill-ink" fontSize={narrow ? 10 : 12} opacity="0.75">{v.sub}</text>}
                <title>{z.label}</title>
              </g>
            )
          })}
        </svg>
      )}
      <p className="mt-2 max-w-[520px] text-sm text-muted">{caption}</p>
    </section>
  )
}
