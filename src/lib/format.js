const tz = Intl.DateTimeFormat().resolvedOptions().timeZone

export const todayEst = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())

export function dayLabel(isoDate, today = todayEst()) {
  const diff = Math.round((Date.parse(isoDate) - Date.parse(today)) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return new Date(isoDate + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

export const shortDay = (isoDate) => {
  const d = new Date(isoDate + 'T12:00:00')
  return `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${d.getDate()}`
}

export const tipTime = (utc) =>
  new Date(utc).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: tz })

export const gameDate = (isoDate) =>
  new Date(isoDate + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
