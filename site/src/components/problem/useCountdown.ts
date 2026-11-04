import { useEffect, useState } from 'react'

/** Seconds left, re-rendering every half second. Based on wall-clock time so it survives refreshes. */
export function useCountdown(startedAt: number, limitSec: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500)
    const onVisible = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  return Math.max(0, limitSec - (now - startedAt) / 1000)
}
