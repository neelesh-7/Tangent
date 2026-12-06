/**
 * Keeping ScrollTrigger's measurements right, and the scroll state the header needs.
 *
 * ScrollTrigger measures where every trigger sits once, when it is created, and again on window
 * resize. Anything that moves content later (web fonts arriving, images loading, a lazy route
 * mounting below the header) leaves those positions stale, so reveals would fire early or late.
 * refreshScroll() re-measures; useScrollRefresh() calls it at all of those moments for a page.
 *
 * A refresh never runs while the page is scrolling. ScrollTrigger.refresh() scrolls the window to
 * the top and back with instant scrollTo calls, and an instant scroll cancels a smooth one where it
 * stands: on a phone, a "Watch this part" jump from the notes stopped part way with the video under
 * the header, because the Up next bar unpinned during the scroll, the page got shorter and the
 * refresh ran mid-scroll (simulations, Dec 5). A flick of the finger would stop the same way. So a
 * refresh asked for during a scroll waits for the scroll to end (createScrollWatch), and a page
 * scroll that must land somewhere checks that it did once it has ended (guardedScroll).
 */
import { useEffect, useSyncExternalStore, type RefObject } from 'react'
import { getGsap } from './gsap'

/** Refresh requests within this window collapse into one ScrollTrigger.refresh(). */
export const REFRESH_WAIT_MS = 120

/** Where there is no scrollend event (older Safari), a scroll has ended once no scroll event has come for this long. */
export const SCROLL_IDLE_MS = 200

/**
 * Where there is scrollend, the longest a scroll may go without a scroll event and still count as
 * running (a finger held still on the screen, or a scroll that was asked for but never moved).
 */
export const SCROLL_STUCK_MS = 1000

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

// ---------------------------------------------------------------------------
// The page's scroll: refreshes wait for it to end
// ---------------------------------------------------------------------------

/** The part of `window` the scroll watch listens on (a stand-in in tests). */
export interface ScrollEvents {
  addEventListener(type: string, listener: () => void, options?: AddEventListenerOptions | boolean): void
  removeEventListener(type: string, listener: () => void, options?: EventListenerOptions | boolean): void
}

export interface ScrollWatchOptions {
  /** the refresh itself (ScrollTrigger.refresh() in the app) */
  refresh: () => void
  /** requests within this many ms collapse into one refresh (default REFRESH_WAIT_MS) */
  wait?: number
  /** true when the target fires scrollend; without it a pause of `idle` ms ends a scroll */
  scrollEnd?: boolean
  /** default SCROLL_IDLE_MS */
  idle?: number
  /** default SCROLL_STUCK_MS */
  stuck?: number
}

export interface ScrollWatch {
  /** Asks for a refresh: `wait` ms after the last request, or, if the page is scrolling then, as soon as the scroll ends. */
  requestRefresh(): void
  /** True from a scroll event (or begin()) until that scroll has ended. */
  scrolling(): boolean
  /**
   * Call just before starting a scroll: the page counts as scrolling from now on, before the scroll's
   * first event arrives a frame or more later, so no refresh can start in between and cut it short.
   */
  begin(): void
  /**
   * Runs `fn` once the page is not scrolling: at once if it is not, otherwise when the scroll ends, after
   * any refresh held back for it. Returns a function that drops `fn` if it has not run yet.
   */
  afterScroll(fn: () => void): () => void
  /** Stops listening and drops everything waiting. */
  dispose(): void
}

/**
 * Watches `target`'s scroll (the window in the app) so that refreshes wait for a scroll to end, and
 * code that must act on where a scroll ended can wait for it too. A scroll ends with scrollend where
 * the browser has it, otherwise after `idle` ms without a scroll event; either way a scroll that goes
 * `stuck` ms without one counts as over, so nothing waits for good.
 */
export function createScrollWatch(target: ScrollEvents, options: ScrollWatchOptions): ScrollWatch {
  const { refresh, wait = REFRESH_WAIT_MS, scrollEnd = false, idle = SCROLL_IDLE_MS, stuck = SCROLL_STUCK_MS } = options
  let moving = false
  let pending = false
  let endTimer: ReturnType<typeof setTimeout> | undefined
  const waiting: { fn: () => void }[] = []

  const runRefresh = () => {
    later.cancel()
    if (!pending) return
    pending = false
    refresh()
  }
  // the batch's last request was `wait` ms ago: refresh now, unless a scroll is running (then ended() will)
  const later = debounce(() => {
    if (!moving) runRefresh()
  }, wait)

  const ended = () => {
    clearTimeout(endTimer)
    endTimer = undefined
    if (!moving) return
    moving = false
    // The held refresh first: its instant scrollTo calls would cut short a scroll that a waiting
    // function starts. Then the waiting functions, until one of them starts another scroll: the
    // rest wait for that one to end.
    runRefresh()
    while (!moving && waiting.length > 0) waiting.shift()!.fn()
  }

  const onScroll = () => {
    moving = true
    clearTimeout(endTimer)
    endTimer = setTimeout(ended, scrollEnd ? stuck : idle)
  }

  target.addEventListener('scroll', onScroll, { passive: true })
  if (scrollEnd) target.addEventListener('scrollend', ended)

  return {
    requestRefresh() {
      pending = true
      later()
    },
    scrolling: () => moving,
    begin() {
      moving = true
      clearTimeout(endTimer)
      // the first scroll event can be a few frames away on a busy phone: give it the long wait
      endTimer = setTimeout(ended, stuck)
    },
    afterScroll(fn) {
      if (!moving) {
        fn()
        return () => {}
      }
      const entry = { fn }
      waiting.push(entry)
      return () => {
        const i = waiting.indexOf(entry)
        if (i >= 0) waiting.splice(i, 1)
      }
    },
    dispose() {
      later.cancel()
      clearTimeout(endTimer)
      waiting.length = 0
      pending = false
      moving = false
      target.removeEventListener('scroll', onScroll)
      if (scrollEnd) target.removeEventListener('scrollend', ended)
    },
  }
}

let windowWatch: ScrollWatch | null = null

/** The window's scroll watch, made on first use (it refreshes ScrollTrigger once GSAP has loaded). Null without a DOM. */
function pageScroll(): ScrollWatch | null {
  if (typeof window === 'undefined') return null
  windowWatch ??= createScrollWatch(window, {
    refresh: () => getGsap()?.ScrollTrigger.refresh(),
    scrollEnd: 'onscrollend' in window,
  })
  return windowWatch
}

/**
 * Asks ScrollTrigger to re-measure every trigger, shortly (calls are batched), and never in the middle
 * of a scroll (it waits for the scroll to end). Does nothing until GSAP has loaded: triggers created
 * after that measure themselves.
 */
export function refreshScroll(): void {
  pageScroll()?.requestRefresh()
}

/** Input that means the learner has taken the page over: a guarded scroll stops correcting itself. */
const TAKE_OVER = ['wheel', 'touchstart', 'mousedown', 'keydown'] as const

export interface GuardedScrollOptions {
  /** how many times a scroll that came up short is started again (default 2) */
  tries?: number
  /** the scroll watch to wait on (default the window's) */
  watch?: ScrollWatch | null
  /** where the learner's own input is heard (default the window) */
  input?: ScrollEvents | null
}

/**
 * Starts a page scroll that has to end with something in place, and makes sure it does. `scroll(n)`
 * starts scroll number n (0, then the corrections); `placed()` says whether the page is where it should
 * be. Once a scroll has ended (and any refresh it held back has run), a scroll that came up short (cut
 * off part way, or a layout change moved its target) starts again, at most `tries` times. The learner
 * wins: a wheel turn, a touch, a click or a key press stops the corrections, and so does the returned
 * function (call it when the element goes, or before starting another guarded scroll).
 */
export function guardedScroll(scroll: (attempt: number) => void, placed: () => boolean, options: GuardedScrollOptions = {}): () => void {
  const watch = options.watch === undefined ? pageScroll() : options.watch
  const input: ScrollEvents | null = options.input === undefined ? (typeof window === 'undefined' ? null : window) : options.input
  const tries = options.tries ?? 2
  if (!watch) {
    scroll(0)
    return () => {}
  }
  let attempt = 0
  let stopped = false
  let dropWait = () => {}
  const stop = () => {
    if (stopped) return
    stopped = true
    dropWait()
    for (const type of TAKE_OVER) input?.removeEventListener(type, stop, true)
  }
  const start = () => {
    watch.begin()
    scroll(attempt)
    dropWait = watch.afterScroll(check)
  }
  function check() {
    if (stopped) return
    if (attempt >= tries || placed()) return stop()
    attempt++
    start()
  }
  for (const type of TAKE_OVER) input?.addEventListener(type, stop, { capture: true, passive: true })
  start()
  return stop
}

/**
 * Call once in each page that uses scroll-triggered motion (pass the page's root element, or
 * nothing for the whole body). Refreshes ScrollTrigger:
 * - once the page has mounted (lazy routes arrive after the shell),
 * - whenever web fonts finish loading, including fonts the page asks for only once it is laid out
 *   (the font set's loadingdone event; line breaks move),
 * - when an image or video inside loads, and whenever the page's height changes after that
 *   (a ResizeObserver catches late content of any kind),
 * - on window load if the page mounted before it.
 */
export function useScrollRefresh(scopeRef?: RefObject<Element | null>): void {
  useEffect(() => watchLayout(scopeRef?.current ?? document.body, refreshScroll), [scopeRef])
}

/**
 * Calls `onChange` now, whenever web fonts finish loading, on window load, when media inside
 * `target` loads and when `target`'s height changes. Returns the cleanup. (useScrollRefresh's body.)
 */
export function watchLayout(target: Element, onChange: () => void): () => void {
  let live = true
  const changed = () => {
    if (live) onChange()
  }
  changed()
  // Fonts that finish loading from now on: a direct load's text fonts, or the maths fonts a lesson asks
  // for once its notes are laid out (fonts that finished earlier are covered by the call above). Not
  // document.fonts.ready: once it has resolved, reading it makes the browser lay the whole page out
  // there and then. This effect can run inside React's commit, so opening a lesson from another page
  // laid out thousands of nodes of notes and maths in React's task (the Dec 6 checks). The event
  // fires for every batch of fonts, not only the first.
  const fonts = document.fonts
  fonts?.addEventListener?.('loadingdone', changed)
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
    fonts?.removeEventListener?.('loadingdone', changed)
    target.removeEventListener('load', changed, true)
    window.removeEventListener('load', changed)
  }
}

// ---------------------------------------------------------------------------
// Scrolled past (the header collapsing to initials)
// ---------------------------------------------------------------------------

/**
 * The window's scroll offset for useScrolledPast, kept by one scroll listener for every hook. Reading
 * window.scrollY makes the browser lay the page out first, and React reads a store again after each
 * commit that re-renders the header (every route change). Read there, the offset forced the layout
 * of a whole new page (a lesson: thousands of nodes) in the middle of React's work. So it is read
 * once when nothing is known yet, then once a frame while the page scrolls (where the frame lays the
 * page out anyway), and handed out from here.
 */
const offset = { y: 0, known: false, frame: 0, listeners: new Set<() => void>() }

function readOffset(): void {
  offset.frame = 0
  const y = window.scrollY
  offset.known = true
  if (y === offset.y) return
  offset.y = y
  for (const fn of offset.listeners) fn()
}

function onWindowScroll(): void {
  if (!offset.frame) offset.frame = requestAnimationFrame(readOffset)
}

/** useScrolledPast's store: the page's scroll offset, read without forcing a layout (exported for tests). */
export const scrollOffsetStore = {
  subscribe(onChange: () => void): () => void {
    if (typeof window === 'undefined') return () => {}
    offset.listeners.add(onChange)
    if (offset.listeners.size === 1) {
      window.addEventListener('scroll', onWindowScroll, { passive: true })
      // a scroll before anyone listened (a restored position): caught on the next frame, not here in
      // the middle of React's commit
      onWindowScroll()
    }
    return () => {
      offset.listeners.delete(onChange)
      if (offset.listeners.size > 0) return
      window.removeEventListener('scroll', onWindowScroll)
      cancelAnimationFrame(offset.frame)
      offset.frame = 0
      offset.known = false // nobody keeps it current now: the next reader looks again
    }
  },
  /** the last offset seen (window.scrollY is read only when nothing is known yet) */
  snapshot(): number {
    if (!offset.known) {
      offset.y = window.scrollY
      offset.known = true
    }
    return offset.y
  },
}

/**
 * True once the page is scrolled more than `threshold` px (checked at most once a frame). The
 * header collapses to initials with it and expands again on hover or focus; pair it with
 * useExpand(ref, !collapsed, { axis: 'width', duration: MOTION.nav.duration, ease: MOTION.nav.ease }).
 * False on the server.
 */
export function useScrolledPast(threshold = 0): boolean {
  return useSyncExternalStore(
    scrollOffsetStore.subscribe,
    () => scrollOffsetStore.snapshot() > threshold,
    () => false,
  )
}
