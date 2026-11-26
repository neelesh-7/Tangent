/**
 * Keeping ScrollTrigger's measurements right, and the scroll state the header needs.
 *
 * ScrollTrigger measures where every trigger sits once, when it is created, and again on window
 * resize. Anything that moves content later (web fonts arriving, images loading, a lazy route
 * mounting below the header) leaves those positions stale, so reveals would fire early or late.
 * refreshScroll() re-measures; useScrollRefresh() calls it at all of those moments for a page.
 */
import { useEffect, useSyncExternalStore, type RefObject } from 'react'
import { getGsap } from './gsap'

/** Refresh requests within this window collapse into one ScrollTrigger.refresh(). */
export const REFRESH_WAIT_MS = 120

/**
 * Trailing-edge debounce: `fn` runs once, `wait` ms after the last call. Pure apart from the
 * timer, so tests can drive it with fake timers.
 */
export function debounce(fn: () => void, wait: number): (() => void) & { cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined
  const call = () => {
    clearTimeout(timer)
    timer = setTimeout(fn, wait)
  }
  return Object.assign(call, { cancel: () => clearTimeout(timer) })
}

const scheduleRefresh = debounce(() => getGsap()?.ScrollTrigger.refresh(), REFRESH_WAIT_MS)

/**
 * Asks ScrollTrigger to re-measure every trigger, shortly (calls are batched). Does nothing until
 * GSAP has loaded: triggers created after that measure themselves.
 */
export function refreshScroll(): void {
  if (typeof window === 'undefined') return
  scheduleRefresh()
}

/**
 * Call once in each page that uses scroll-triggered motion (pass the page's root element, or
 * nothing for the whole body). Refreshes ScrollTrigger:
 * - once the page has mounted (lazy routes arrive after the shell),
 * - when web fonts finish loading (document.fonts.ready; line breaks move),
 * - when an image or video inside loads, and whenever the page's height changes after that
 *   (a ResizeObserver catches late content of any kind),
 * - on window load if the page mounted before it.
 */
export function useScrollRefresh(scopeRef?: RefObject<Element | null>): void {
  useEffect(() => watchLayout(scopeRef?.current ?? document.body, refreshScroll), [scopeRef])
}

/**
 * Calls `onChange` now, when web fonts are ready, on window load, when media inside `target`
 * loads and when `target`'s height changes. Returns the cleanup. (useScrollRefresh's body.)
 */
export function watchLayout(target: Element, onChange: () => void): () => void {
  let live = true
  const changed = () => {
    if (live) onChange()
  }
  changed()
  document.fonts?.ready.then(changed, () => {})
  if (document.readyState !== 'complete') window.addEventListener('load', changed, { once: true })
  // load does not bubble, but it can be caught on the way down
  target.addEventListener('load', changed, true)

  const seen = { height: -1 }
  const ro =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver((entries) => {
          const height = entries[entries.length - 1]?.contentRect.height ?? 0
          if (height === seen.height) return // width-only changes: ScrollTrigger handles resizes
          seen.height = height
          changed()
        })
      : null
  ro?.observe(target)

  return () => {
    live = false
    ro?.disconnect()
    target.removeEventListener('load', changed, true)
    window.removeEventListener('load', changed)
  }
}

// ---------------------------------------------------------------------------
// Scrolled past (the header collapsing to initials)
// ---------------------------------------------------------------------------

function subscribeScroll(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  let frame = 0
  const onScroll = () => {
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0
        onChange()
      })
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  return () => {
    window.removeEventListener('scroll', onScroll)
    cancelAnimationFrame(frame)
  }
}

/**
 * True once the page is scrolled more than `threshold` px (checked at most once a frame). The
 * header collapses to initials with it and expands again on hover or focus; pair it with
 * useExpand(ref, !collapsed, { axis: 'width', duration: MOTION.nav.duration, ease: MOTION.nav.ease }).
 * False on the server.
 */
export function useScrolledPast(threshold = 0): boolean {
  return useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > threshold,
    () => false,
  )
}
