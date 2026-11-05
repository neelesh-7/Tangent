import { useCallback, useSyncExternalStore } from 'react'
import { REDUCE_MOTION_ATTR, useMotionPreference } from '../../lib/progress/preferences'

/** Reactive `window.matchMedia(query).matches`. Returns `fallback` where matchMedia is unavailable. */
export function useMediaQuery(query: string, fallback = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {}
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    [query],
  )
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : fallback)
  return useSyncExternalStore(subscribe, get, () => fallback)
}

/** True when the user asked the OS for reduced motion, or chose "Always reduce motion" in Settings. */
export function usePrefersReducedMotion(): boolean {
  const system = useMediaQuery('(prefers-reduced-motion: reduce)')
  return useMotionPreference() === 'reduce' || system
}

/** Non-hook check (event handlers): the OS setting or the on-device Settings choice (`data-reduce-motion` on <html>). */
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.hasAttribute(REDUCE_MOTION_ATTR)) return true
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
