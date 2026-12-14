import { useCallback, useEffect, useState } from 'react'

/** A single query-string value kept in sync with browser history (shareable links, back button). */
export function useUrlParam(name) {
  const read = () => new URLSearchParams(window.location.search).get(name)
  const [value, setValue] = useState(read)
  useEffect(() => {
    const onPop = () => setValue(read())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name])
  const update = useCallback((next) => {
    const params = new URLSearchParams(window.location.search)
    if (next == null) params.delete(name)
    else params.set(name, next)
    const qs = params.toString()
    window.history.pushState(null, '', qs ? `?${qs}` : window.location.pathname)
    setValue(next == null ? null : String(next))
  }, [name])
  return [value, update]
}
