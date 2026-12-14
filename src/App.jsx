import { useEffect, useMemo, useState } from 'react'
import { useMeta, usePlayers, useSchedule } from './lib/api'
import { useScoring } from './lib/scoring'
import { useUrlParam } from './lib/useUrlState'
import TopBar from './components/TopBar'
import Slate from './components/Slate'
import PlayerView from './components/PlayerView'
import ScoringDialog from './components/ScoringDialog'
import { Notice } from './components/States'

export default function App() {
  const meta = useMeta()
  const players = usePlayers()
  const schedule = useSchedule()
  const [scoring, setScoring, resetScoring] = useScoring()
  const [playerParam, setPlayerParam] = useUrlParam('player')
  const [slateOpen, setSlateOpen] = useState(false)
  const [scoringOpen, setScoringOpen] = useState(false)

  const playersById = useMemo(
    () => new Map((players.data || []).map((p) => [p.id, p])),
    [players.data],
  )

  // With no player in the URL, start on the league's minutes leader.
  const playerId = playerParam ? Number(playerParam) : players.data?.[0]?.id

  const selectPlayer = (id) => {
    setPlayerParam(id)
    setSlateOpen(false)
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    const name = playersById.get(playerId)?.name
    document.title = name ? `${name} | Courtside` : 'Courtside'
  }, [playerId, playersById])

  return (
    <div className="min-h-screen">
      <TopBar
        players={players.data || []}
        onSelect={selectPlayer}
        scoringName={scoring.name}
        onOpenScoring={() => setScoringOpen(true)}
        onOpenSlate={() => setSlateOpen(true)}
      />
      {meta.data?.sample && (
        <p className="bg-leather-soft px-4 py-2 text-sm text-ink">
          You're looking at made-up sample data. Restart the backend without SAMPLE_DATA=1 to load real NBA stats.
        </p>
      )}
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-[57px] hidden h-[calc(100vh-57px)] w-[320px] shrink-0 overflow-y-auto border-r border-rule lg:block">
          <Slate
            schedule={schedule}
            playersById={playersById}
            players={players.data || []}
            scoring={scoring.weights}
            activeId={playerId}
            onSelect={selectPlayer}
          />
        </aside>
        <main className="min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-8">
          {players.isError ? (
            <Notice title="Player data didn't load">
              {players.error.message} Check that the backend is running on port 8000 (python server.py).
            </Notice>
          ) : (
            <PlayerView
              key={playerId}
              playerId={playerId}
              summary={playersById.get(playerId)}
              schedule={schedule.data || []}
              scoring={scoring.weights}
              season={meta.data?.season}
            />
          )}
        </main>
      </div>

      {slateOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Games">
          <button className="absolute inset-0 bg-ink/40" aria-label="Close games" onClick={() => setSlateOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[min(360px,90vw)] overflow-y-auto bg-chalk shadow-xl">
            <Slate
              schedule={schedule}
              playersById={playersById}
              players={players.data || []}
              scoring={scoring.weights}
              activeId={playerId}
              onSelect={selectPlayer}
              onClose={() => setSlateOpen(false)}
            />
          </div>
        </div>
      )}

      <ScoringDialog
        open={scoringOpen}
        onClose={() => setScoringOpen(false)}
        scoring={scoring}
        onChange={setScoring}
        onReset={resetScoring}
      />
    </div>
  )
}
