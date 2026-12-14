import { useEffect, useRef, useState } from 'react'
import { fetchSleeperLeague } from '../lib/api'
import { BONUS_FIELDS, SCORING_FIELDS } from '../lib/scoring'

export default function ScoringDialog({ open, onClose, scoring, onChange, onReset }) {
  const ref = useRef(null)
  const [leagueId, setLeagueId] = useState('')
  const [status, setStatus] = useState({ kind: 'idle' })

  useEffect(() => {
    const d = ref.current
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const importLeague = async (e) => {
    e.preventDefault()
    if (!leagueId.trim()) return
    setStatus({ kind: 'loading' })
    try {
      const league = await fetchSleeperLeague(leagueId)
      onChange({ source: 'league', name: league.name, leagueId: league.id, weights: league.scoring })
      setStatus({
        kind: 'done',
        text: `Imported ${league.name}.` + (league.ignored.length ? ` These settings aren't supported yet and are left out: ${league.ignored.join(', ')}.` : ''),
      })
    } catch (err) {
      setStatus({ kind: 'error', text: err.message })
    }
  }

  const setWeight = (key, raw) => {
    const value = raw === '' || raw === '-' ? 0 : Number(raw)
    if (Number.isNaN(value)) return
    const weights = { ...scoring.weights, [key]: value }
    if (!value) delete weights[key]
    onChange({ ...scoring, source: 'custom', name: scoring.source === 'custom' ? scoring.name : `${scoring.name} (edited)`, weights })
  }

  const field = (key, label) => (
    <label key={key} className="flex items-center justify-between gap-3 border-b border-rule py-1.5">
      <span>{label}</span>
      <input
        type="number"
        step="0.25"
        inputMode="decimal"
        value={scoring.weights[key] ?? 0}
        onChange={(e) => setWeight(key, e.target.value)}
        className="w-20 rounded border border-rule bg-paper px-2 py-1 text-right tabular focus:border-lane focus:outline-none"
      />
    </label>
  )

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="w-[min(640px,94vw)] rounded-md bg-chalk p-0 text-ink backdrop:bg-ink/40"
    >
      <div className="max-h-[85vh] overflow-y-auto p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-3xl font-bold">Scoring</h2>
          <button onClick={onClose} className="text-sm font-semibold text-lane">Done</button>
        </div>
        <p className="mt-1 text-muted">Fantasy points everywhere on the site use these values. Using: <span className="font-semibold text-ink">{scoring.name}</span>.</p>

        <form onSubmit={importLeague} className="mt-5">
          <label htmlFor="league-id" className="font-semibold">Import from a Sleeper league</label>
          <p className="text-sm text-muted">Paste the number from your league's URL, sleeper.com/leagues/<em>this number</em>.</p>
          <div className="mt-2 flex gap-2">
            <input
              id="league-id"
              value={leagueId}
              onChange={(e) => setLeagueId(e.target.value)}
              inputMode="numeric"
              placeholder="League ID"
              className="min-w-0 flex-1 rounded border border-rule bg-paper px-3 py-1.5 focus:border-lane focus:outline-none"
            />
            <button disabled={status.kind === 'loading'} className="rounded bg-lane px-4 py-1.5 font-semibold text-paper disabled:opacity-60">
              {status.kind === 'loading' ? 'Importing' : 'Import scoring'}
            </button>
          </div>
          {status.text && <p className={`mt-2 text-sm ${status.kind === 'error' ? 'text-leather' : 'text-muted'}`} role="status">{status.text}</p>}
        </form>

        <div className="mt-6 grid gap-x-8 sm:grid-cols-2">
          <div>
            <h3 className="mb-1 font-semibold">Per stat</h3>
            {SCORING_FIELDS.map(([key, , label]) => field(key, label))}
          </div>
          <div>
            <h3 className="mb-1 mt-4 font-semibold sm:mt-0">Bonuses and penalties</h3>
            {BONUS_FIELDS.map(([key, label]) => field(key, label))}
          </div>
        </div>

        <button onClick={() => { onReset(); setStatus({ kind: 'idle' }) }} className="mt-6 text-sm font-semibold text-lane">
          Reset to Sleeper default
        </button>
      </div>
    </dialog>
  )
}
