import { useCallback, useEffect, useMemo, useRef } from 'react'

/** Upper bound for one problem, so a tab left open overnight doesn't skew "time spent". */
export const MAX_SECONDS = 30 * 60

/**
 * Measures time on the current problem, counting only while the page is
 * visible. `restart()` when a problem appears, `read()` when it is checked.
 */
export function useStopwatch() {
  const startedAt = useRef<number | null>(null)
  const accumulated = useRef(0)
  const running = useRef(false)

  useEffect(() => {
    const onVisibility = () => {
      if (!running.current) return
      if (document.visibilityState === 'hidden') {
        if (startedAt.current !== null) accumulated.current += performance.now() - startedAt.current
        startedAt.current = null
      } else if (startedAt.current === null) {
        startedAt.current = performance.now()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  const restart = useCallback(() => {
    accumulated.current = 0
    running.current = true
    startedAt.current = document.visibilityState === 'hidden' ? null : performance.now()
  }, [])

  /** Seconds so far (rounded), without stopping. */
  const read = useCallback((): number => {
    const live = startedAt.current !== null ? performance.now() - startedAt.current : 0
    return Math.min(MAX_SECONDS, Math.round((accumulated.current + live) / 1000))
  }, [])

  const stop = useCallback((): number => {
    const sec = read()
    running.current = false
    startedAt.current = null
    accumulated.current = 0
    return sec
  }, [read])

  return useMemo(() => ({ restart, read, stop }), [restart, read, stop])
}
