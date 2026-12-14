import PlayerSearch from './PlayerSearch'

export default function TopBar({ players, onSelect, scoringName, onOpenScoring, onOpenSlate }) {
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-chalk/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4 sm:gap-6">
        <button
          onClick={onOpenSlate}
          className="rounded border border-rule bg-paper px-3 py-1.5 text-sm font-semibold lg:hidden"
        >
          Games
        </button>
        <a href="/" className="hidden items-center gap-2 font-display text-2xl font-extrabold tracking-tight sm:flex">
          <img src="/favicon.svg" alt="" className="h-6 w-6" />
          Courtside
        </a>
        <div className="min-w-0 flex-1 sm:max-w-md">
          <PlayerSearch players={players} onSelect={onSelect} />
        </div>
        <button
          onClick={onOpenScoring}
          className="ml-auto hidden shrink-0 text-sm text-muted hover:text-ink sm:block"
        >
          Scoring: <span className="font-semibold text-ink underline decoration-rule underline-offset-4">{scoringName}</span>
        </button>
        <button onClick={onOpenScoring} className="shrink-0 rounded border border-rule bg-paper px-3 py-1.5 text-sm font-semibold sm:hidden">
          Scoring
        </button>
      </div>
    </header>
  )
}
