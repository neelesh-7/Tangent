import { useSyncExternalStore } from 'react'
import { startOfDay } from '../../lib/progress/dates'

/** Local midnight (ms) of the current day; re-renders when the day rolls over or the tab comes back. */
export function useToday(): number {
  return useSyncExternalStore(subscribe, today, today)
}

function today(): number {
  return startOfDay(Date.now()).getTime()
}

function subscribe(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>
  const arm = () => {
    const next = new Date(today())
    next.setDate(next.getDate() + 1)
    timer = setTimeout(() => {
      onChange()
      arm()
    }, Math.max(1_000, next.getTime() - Date.now() + 1_000))
  }
  arm()
  const onVisible = () => {
    if (document.visibilityState === 'visible') onChange()
  }
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
