import { useSyncExternalStore } from 'react'

/**
 * The current time rounded down to the minute; re-renders once a minute and
 * when the tab comes back into view. For "is this review due yet?" checks,
 * which depend on the clock rather than on progress changes.
 */
export function useMinuteClock(): number {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

const MINUTE = 60_000

function snapshot(): number {
  return Math.floor(Date.now() / MINUTE) * MINUTE
}

function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, MINUTE)
  const onVisible = () => {
    if (document.visibilityState === 'visible') onChange()
  }
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
