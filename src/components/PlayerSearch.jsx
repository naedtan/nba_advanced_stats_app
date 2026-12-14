import { useEffect, useMemo, useRef, useState } from 'react'
import Headshot from './Headshot'
import { usePrefetchPlayer } from '../lib/api'

const norm = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function PlayerSearch({ players, onSelect }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef(null)
  const prefetch = usePrefetchPlayer()

  const index = useMemo(() => players.map((p) => ({ p, key: norm(`${p.name} ${p.team}`) })), [players])
  const results = useMemo(() => {
    const q = norm(query.trim())
    if (!q) return []
    const terms = q.split(/\s+/)
    return index.filter(({ key }) => terms.every((t) => key.includes(t))).slice(0, 8).map(({ p }) => p)
  }, [index, query])

  // "/" jumps to search from anywhere, like most stats sites.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const choose = (p) => {
    onSelect(p.id)
    setQuery('')
    setOpen(false)
    input.current?.blur()
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && results[active]) choose(results[active])
    else if (e.key === 'Escape') { setOpen(false); input.current?.blur() }
  }

  return (
    <div className="relative">
      <input
        ref={input}
        type="search"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        placeholder="Find a player"
        aria-label="Find a player"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="player-results"
        aria-activedescendant={results[active] ? `player-${results[active].id}` : undefined}
        className="w-full rounded border border-rule bg-paper px-3 py-1.5 text-[15px] placeholder:text-muted focus:border-lane focus:outline-none"
      />
      {open && query && (
        <ul id="player-results" role="listbox" className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded border border-rule bg-paper shadow-lg">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-muted">No active player matches "{query}".</li>}
          {results.map((p, i) => (
            <li
              key={p.id}
              id={`player-${p.id}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); choose(p) }}
              onMouseEnter={() => { setActive(i); prefetch(p.id) }}
              className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${i === active ? 'bg-lane-soft' : ''}`}
            >
              <Headshot id={p.id} name={p.name} className="h-8 w-8" />
              <span className="flex-1 truncate font-semibold">{p.name}</span>
              <span className="text-sm text-muted">{p.team}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
