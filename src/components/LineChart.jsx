import { useEffect, useRef, useState } from 'react'
import { fmt } from '../lib/stats'
import { gameDate } from '../lib/format'

const H = 300
const PAD = { top: 16, right: 56, bottom: 44, left: 32 }

/** Game-by-game bars with a draggable line. Oldest game on the left. */
export default function LineChart({ games, values, line, onLineChange, statLabel }) {
  const wrap = useRef(null)
  const [width, setWidth] = useState(800)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(wrap.current)
    return () => ro.disconnect()
  }, [])

  const rows = games.map((g, i) => ({ g, v: values[i] })).reverse()
  const yMax = Math.max(5, Math.ceil((Math.max(...values, line) * 1.12) / 5) * 5)
  const innerW = width - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const y = (v) => PAD.top + innerH - (v / yMax) * innerH
  const step = innerW / Math.max(rows.length, 1)
  const barW = Math.min(44, step * 0.72)
  const ticks = [0, yMax / 2, yMax]
  const showDates = step > 34

  const valueAt = (clientY) => {
    const rect = wrap.current.getBoundingClientRect()
    const v = ((PAD.top + innerH - (clientY - rect.top)) / innerH) * yMax
    return Math.min(yMax, Math.max(0, Math.round(v * 2) / 2))
  }
  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    onLineChange(valueAt(e.clientY))
  }
  const onPointerMove = (e) => { if (dragging) onLineChange(valueAt(e.clientY)) }
  const onKeyDown = (e) => {
    const delta = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5, PageUp: 5, PageDown: -5 }[e.key]
    if (delta) {
      e.preventDefault()
      onLineChange(Math.min(yMax, Math.max(0, line + delta * (e.shiftKey ? 10 : 1))))
    }
  }

  return (
    <div
      ref={wrap}
      className={`relative mt-4 w-full touch-none select-none ${dragging ? 'cursor-grabbing' : 'cursor-ns-resize'}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`${statLabel} in each of the last ${rows.length} games`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="#D9E0E8" />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[11px] tabular">{fmt(t)}</text>
          </g>
        ))}

        {rows.map(({ g, v }, i) => {
          const cx = PAD.left + step * i + step / 2
          const over = v > line
          return (
            <g key={g.gameId}>
              <rect
                x={cx - barW / 2}
                y={y(v)}
                width={barW}
                height={Math.max(0, y(0) - y(v))}
                fill={over ? '#1B4F8C' : '#C8D1DB'}
              >
                <title>{`${gameDate(g.date)} ${g.home ? 'vs' : 'at'} ${g.opp}: ${fmt(v)} ${statLabel.toLowerCase()}, ${fmt(g.min)} min`}</title>
              </rect>
              {barW >= 22 && (
                <text x={cx} y={y(v) - 5} textAnchor="middle" className={`text-[11px] tabular ${over ? 'fill-ink font-semibold' : 'fill-muted'}`}>
                  {fmt(v)}
                </text>
              )}
              <text x={cx} y={H - PAD.bottom + 17} textAnchor="middle" className="fill-ink font-display text-[13px] font-bold">
                {step > 22 ? (g.home ? '' : '@') + g.opp : ''}
              </text>
              {showDates && (
                <text x={cx} y={H - PAD.bottom + 32} textAnchor="middle" className="fill-muted text-[10px]">
                  {gameDate(g.date)}
                </text>
              )}
            </g>
          )
        })}

        {/* The line: the one loud thing on the page. */}
        <line x1={PAD.left} x2={width - PAD.right + 4} y1={y(line)} y2={y(line)} stroke="#E8641B" strokeWidth="3" />
      </svg>
      <button
        type="button"
        role="slider"
        aria-label={`Line for ${statLabel.toLowerCase()}`}
        aria-valuemin={0}
        aria-valuemax={yMax}
        aria-valuenow={line}
        onKeyDown={onKeyDown}
        className="absolute flex h-7 min-w-[48px] -translate-y-1/2 items-center justify-center rounded-sm bg-leather px-2 font-display text-base font-bold text-paper shadow-sm"
        style={{ top: y(line), left: width - PAD.right + 6 }}
      >
        {fmt(line)}
      </button>
    </div>
  )
}
