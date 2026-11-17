import { useCallback, useEffect, useRef, useState } from 'react'
import { parseRoute, routeHash, type Route } from './jobs'

/** The current hash route, and a way to go somewhere else. */
export function useHashRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const go = useCallback((r: Route) => {
    window.location.hash = routeHash(r)
  }, [])
  return [route, go]
}

/**
 * Calls `tick` now and every `ms` while the tab is visible (and again as soon as it becomes
 * visible). The latest `tick` is always used, so it may close over fresh state.
 */
export function usePolling(tick: () => void, ms: number, enabled = true): void {
  const latest = useRef(tick)
  useEffect(() => {
    latest.current = tick
  })
  useEffect(() => {
    if (!enabled) return
    latest.current()
    const timer = window.setInterval(() => {
      if (!document.hidden) latest.current()
    }, ms)
    const onVisible = () => {
      if (!document.hidden) latest.current()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ms, enabled])
}

/** Date.now(), refreshed every `ms` (for "3 min ago"). */
export function useNow(ms = 15_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(timer)
  }, [ms])
  return now
}

/** Asks the browser to confirm leaving the page while `active` (an upload in progress). */
export function useLeaveWarning(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [active])
}
