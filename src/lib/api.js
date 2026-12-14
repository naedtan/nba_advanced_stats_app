import { useQuery, useQueryClient } from '@tanstack/react-query'

const BASE = import.meta.env.VITE_API_URL ?? ''

export async function getJSON(path) {
  const res = await fetch(BASE + path)
  if (!res.ok) {
    let detail
    try { detail = (await res.json()).detail } catch { /* not JSON */ }
    throw new Error(detail || `The server answered ${res.status}.`)
  }
  return res.json()
}

const MIN = 60_000

export const useMeta = () =>
  useQuery({ queryKey: ['meta'], queryFn: () => getJSON('/api/meta'), staleTime: 30 * MIN })

export const usePlayers = () =>
  useQuery({ queryKey: ['players'], queryFn: () => getJSON('/api/players'), staleTime: 10 * MIN })

const playerQuery = (id) => ({
  queryKey: ['player', id],
  queryFn: () => getJSON(`/api/players/${id}`),
  staleTime: 10 * MIN,
})

export const usePlayer = (id) => useQuery({ ...playerQuery(id), enabled: !!id })

/** Start loading a player on hover so the click feels instant. */
export function usePrefetchPlayer() {
  const qc = useQueryClient()
  return (id) => qc.prefetchQuery(playerQuery(id))
}

export const useSchedule = () =>
  useQuery({ queryKey: ['schedule'], queryFn: () => getJSON('/api/schedule?days=8'), staleTime: 15 * MIN })

export const useDefense = () =>
  useQuery({ queryKey: ['defense'], queryFn: () => getJSON('/api/defense'), staleTime: 60 * MIN })

export const useProjections = (date, weights) =>
  useQuery({
    queryKey: ['projections', date, weights],
    queryFn: () => getJSON(`/api/projections?date=${date}&scoring=${encodeURIComponent(JSON.stringify(weights))}`),
    enabled: !!date,
    staleTime: 15 * MIN,
    retry: false,
  })

export const fetchSleeperLeague = (id) => getJSON(`/api/sleeper/league/${encodeURIComponent(id.trim())}`)

export const headshotUrl = (id) => `https://cdn.nba.com/headshots/nba/latest/260x190/${id}.png`
export const logoUrl = (teamId) => `https://cdn.nba.com/logos/nba/${teamId}/primary/L/logo.svg`
