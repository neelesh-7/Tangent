/**
 * Anonymous counts on the learner site: the small part that loads with every page (docs: the
 * Privacy page; server/stats.ts on the other end). The counting code itself is runtime.ts.
 *
 * `startStats(router)` runs once, from App.tsx. It loads runtime.ts with `import()` only once the
 * page has loaded and the browser is idle, so the counting code is not in the JS that loads before
 * the first render (only this file is) and nothing is sent while the page is still loading. Until
 * then this file keeps, in order, the route changes, the pages' own calls (the functions below)
 * and this tab's progress changes, and hands them over when the counting code starts. The first
 * page view is counted then.
 *
 * Progress is diffed from the state taken here, at startup, before the first render: a change made
 * before the counting code loads (a skill practice link starts its session as the page mounts) is
 * counted once, from its own source, like any later one.
 *
 * Keep this file free of imports (types aside) beyond config and the progress store, which the
 * entry loads anyway: everything it imports lands in the JS that loads first (index.test.ts checks
 * this).
 */
import { FEATURES } from '../../config'
import { getProgress, subscribeChanges, type ChangeSource } from '../progress/store'
import type { ProgressState } from '../progress/types'

/** A visible tab sends a `beat` this often ("on the site now"; server/stats.ts LIVE_WINDOW_SEC). */
export const BEAT_MS = 120_000
/**
 * Back or Forward to a page kept in memory, with no beat handed over yet: how long the page waits
 * for the one the page it replaces hands over (runtime.ts cameBack) before it decides to beat.
 */
export const RESTORE_WAIT_MS = 2_000

/** The parts of a router location the counts read. */
export interface StatsLocation {
  pathname: string
  search: string
}

/** The part of React Router's data router this needs. */
export interface StatsRouter {
  state: { location: StatsLocation }
  subscribe(listener: (state: { location: StatsLocation }) => void): () => void
}

type Counting = typeof import('./runtime')

/** Page views and page calls kept before the counting code loads (more are dropped). */
export const MAX_EARLY = 100
/** Progress changes kept one by one before the counting code loads; later ones join the last. */
export const MAX_EARLY_PROGRESS = 100
/** requestIdleCallback's deadline: start counting by then even if the browser is never idle. */
export const IDLE_TIMEOUT_MS = 5_000
/** Without requestIdleCallback (Safari): this long after the page has loaded. */
export const NO_IDLE_DELAY_MS = 1_000
/** The load event can wait on a slow video or font; go ahead after this long anyway. */
export const LOAD_WAIT_MS = 10_000

let started = false
let counting: Counting | null = null
/** What happened before the counting code loaded, oldest first; null once it has (or never will). */
let early: ((c: Counting) => void)[] | null = null
let loaded: Promise<boolean> = Promise.resolve(false)

function call(fn: (c: Counting) => void): void {
  if (counting) fn(counting)
  else if (early && early.length < MAX_EARLY) early.push(fn)
}

/** Runs `run` once, after the load event and once the browser is idle. */
function afterLoadAndIdle(run: () => void): void {
  let waiting = true
  const idle = () => {
    if (!waiting) return
    waiting = false
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => run(), { timeout: IDLE_TIMEOUT_MS })
    else setTimeout(run, NO_IDLE_DELAY_MS)
  }
  if (document.readyState === 'complete') {
    idle()
  } else {
    window.addEventListener('load', idle, { once: true })
    setTimeout(idle, LOAD_WAIT_MS)
  }
}

/** One progress change kept before the counting code loads. */
interface EarlyChange {
  source: ChangeSource
  before: ProgressState
  next: ProgressState
  at: number
}

/** The source of two changes taken as one: counted only when both were this tab's own. */
function joinSources(a: ChangeSource, b: ChangeSource): ChangeSource {
  if (a === b) return a
  // a reset still clears the progress marks; anything else sends nothing (never twice)
  return a === 'reset' || b === 'reset' ? 'reset' : 'external'
}

/** Starts counting (once). Called at module level in App.tsx, after the router is created. */
export function startStats(router: StatsRouter): void {
  if (started || !FEATURES.stats || typeof window === 'undefined' || typeof document === 'undefined') return
  started = true
  try {
    const first = router.state.location
    const at = Date.now()
    early = [(c) => c.pageView(first, at)]
    const stop = router.subscribe((state) => {
      if (counting) return
      const loc = state.location
      const when = Date.now()
      call((c) => c.pageView(loc, when))
    })

    // progress: the baseline is the state now, before the first render; each change until the
    // counting code loads is kept with its source and diffed there, in order
    let baseline = getProgress()
    let kept = 0
    let last: EarlyChange | null = null
    const stopProgress = subscribeChanges((source) => {
      if (counting || !early) return
      const next = getProgress()
      const before = baseline
      baseline = next
      if (last && kept >= MAX_EARLY_PROGRESS) {
        // too many to keep one by one: the newest joins the last kept change
        last.next = next
        last.source = joinSources(last.source, source)
        return
      }
      const change: EarlyChange = { source, before, next, at: Date.now() }
      kept++
      last = change
      early.push((c) => c.progressChange(change.source, change.before, change.next, change.at))
    })

    loaded = new Promise<boolean>((resolve) => {
      afterLoadAndIdle(() => {
        import('./runtime')
          .then((c) => {
            stop()
            stopProgress()
            const before = early ?? []
            early = null
            counting = c
            c.startStats(
              router,
              () => {
                for (const fn of before) fn(c)
              },
              baseline,
            )
            resolve(true)
          })
          .catch(() => {
            // offline or a stale deploy: no counts this time
            stop()
            stopProgress()
            early = null
            resolve(false)
          })
      })
    })
  } catch {
    early = null
  }
}

/** Resolves once the counting code has started (true) or failed to load (false). For tests. */
export function statsLoaded(): Promise<boolean> {
  return loaded
}

/**
 * A timed unit test or the exam while it runs (components/assessment/storage.ts saveAssessment):
 * how much is answered, as 0 (started), 25, 50, 75 or 100 %. `key` is the assessment's storage key.
 */
export function statsTimedProgress(key: string, answered: number, total: number): void {
  call((c) => c.statsTimedProgress(key, answered, total))
}

/** The lesson video failed to load (at most once per player). */
export function statsVideoError(lessonId: string): void {
  call((c) => c.statsVideoError(lessonId))
}

/** The lesson was opened at a time (`?t=`, a Rewatch or shared link). */
export function statsVideoJump(lessonId: string): void {
  call((c) => c.statsVideoJump(lessonId))
}

/** A page crashed (RouteError). */
export function statsRouteError(): void {
  call((c) => c.statsRouteError())
}

/** The account form: 0 opened, 1 signed up, 2 signed in. */
export function statsAccountForm(step: 0 | 1 | 2): void {
  call((c) => c.statsAccountForm(step))
}
