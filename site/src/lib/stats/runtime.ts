/**
 * Anonymous counts on the learner site: the counting code itself (docs: the Privacy page;
 * server/stats.ts on the other end). It is not in the JS that loads before the first render:
 * index.ts loads it with `import()` once the page has loaded and the browser is idle, then calls
 * `startStats` here and hands over what happened before (page views, the pages' own calls, and
 * the progress changes since the baseline it took at startup).
 *
 * From then on this browser sends, to POST /api/stats (text/plain, no cookie, through queue.ts):
 * - a page view per route change (pages.ts) and the visit counts (marks.ts visitEvents);
 * - progress counts from this tab's own changes (derive.ts, through store.ts subscribeChanges);
 * - a `beat` every 2 minutes while the tab is visible ("on the site now", never stored), once per
 *   tab however many pages it loads (BEAT_KEY);
 * - the few counts the pages report themselves (the functions below, called through index.ts).
 *
 * Nothing is sent when statsAllowed() says no (consent.ts: GPC, DNT, automation, the admin
 * dashboard, the Settings switch). No id of any kind is sent: not the progress deviceId, no
 * session or tab id.
 */
import { API_ORIGIN, FEATURES } from '../../config'
import { courses, getLesson, getSkill } from '../../content'
import { safeStorage } from '../progress/storage'
import { flushProgress, getProgress, subscribeChanges, type ChangeSource } from '../progress/store'
import type { ProgressState } from '../progress/types'
import { ACCOUNT_HINT_KEY } from '../progress/sync'
import { onStatsSwitch, statsAllowed, statsDebug, statsSwitchOn } from './consent'
import { STATS_PATH, metricSpec, torontoDay, type PageKind, type StatsTuple } from './contract'
import { keepTuple, observe, quarterOf, type KnownIds } from './derive'
import { BEAT_MS, RESTORE_WAIT_MS, type StatsLocation, type StatsRouter } from './index'
import { gate, loadMarks, saveMarks, visitEvents } from './marks'
import { deviceOf, pageEvents, sourceOf } from './pages'
import { createQueue, type StatsQueue } from './queue'

/** sessionStorage: set once this tab's arrival (visit.from) was counted. */
const TAB_KEY = 'tangent.stats.tab'
/**
 * sessionStorage: when this tab last sent a beat (ms). Written only as a page leaves (pagehide) and
 * taken back by the next page in the same tab (or by a page kept in memory that Back or Forward
 * shows again: cameBack), so a reload or another full load within 2 minutes does not beat again
 * and "on the site now" counts the tab once. Never sent. A copy of the tab
 * (Duplicate, a link opened in a new tab) is made while a page is open, so it finds nothing here
 * and beats at once. The exception: a copy made in the few seconds between a page leaving and the
 * next page starting to count (or after the next page never started) waits at most 2 minutes for
 * its first beat.
 */
const BEAT_KEY = 'tangent.stats.beat'
const DEBUG_FLUSH_MS = 5_000

/** The published course: counts naming anything else are dropped. */
export const knownIds: KnownIds = {
  lesson: (id) => getLesson(id) !== undefined,
  unit: (id) => courses.some((c) => c.units.some((u) => u.id === id)),
  course: (id) => courses.some((c) => c.id === id),
  skill: (id) => getSkill(id) !== undefined,
  unitOfLesson: (id) => getLesson(id)?.unit.id,
}

interface Runtime {
  queue: StatsQueue
  currentKind: PageKind
  lastPageId: string | null
  /** this tab's last beat (ms): this page's own, or one handed over by a page that left the tab */
  lastBeat: number
  beatTimer: ReturnType<typeof setTimeout> | null
  /** this page has left (pagehide): shown again, it is back from memory (Back or Forward) */
  left: boolean
  /** back from memory: waiting for the beat the page it replaces hands over (cameBack) */
  handoverTimer: ReturnType<typeof setTimeout> | null
}

let runtime: Runtime | null = null

const passThrough = (t: StatsTuple) => {
  const kind = metricSpec(t[0])?.kind
  return kind === 'count' || kind === 'sum' || kind === 'live'
}

/**
 * Applies the marks to candidate counts and queues what is left; true when anything was queued.
 * Never throws. While the queue is paused (the server answered 429) nothing is marked: it would be
 * marked as counted but never sent.
 */
function record(candidates: readonly StatsTuple[], now = Date.now()): boolean {
  const rt = runtime
  if (!rt || candidates.length === 0) return false
  try {
    if (!statsAllowed() || rt.queue.paused()) return false
    const storage = safeStorage()
    const day = torontoDay(now)
    const res = gate(
      loadMarks(storage),
      candidates.filter((t) => keepTuple(t, knownIds)),
      { day, persistent: storage.persistent },
    )
    // marks that can't be kept would count this browser as new on every page: send only plain counts
    const send = res.changed && !saveMarks(storage, res.marks) ? res.send.filter(passThrough) : res.send
    rt.queue.add(send)
    return send.length > 0
  } catch {
    // counting must never break the page
    return false
  }
}

function currentDevice() {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  const shortSide = typeof screen === 'undefined' ? 0 : Math.min(screen.width, screen.height)
  const mobileHint = (navigator as { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile
  return deviceOf({ coarsePointer: coarse, shortSide, mobileHint })
}

/** Where this tab came from, the first time only (then null). */
function tabSource() {
  try {
    if (sessionStorage.getItem(TAB_KEY) !== null) return null
    sessionStorage.setItem(TAB_KEY, '1')
    return sourceOf(document.referrer, location.hostname)
  } catch {
    return null
  }
}

/**
 * A page view at `loc`, made at `now` (index.ts passes the earlier ones with their own time).
 * The same page twice in a row is one view.
 */
export function pageView(loc: StatsLocation, now = Date.now()): void {
  const rt = runtime
  if (!rt) return
  try {
    const view = pageEvents(loc.pathname, loc.search, now)
    if (!view) return
    rt.currentKind = view.kind
    if (view.id === rt.lastPageId) return
    rt.lastPageId = view.id
    // the view's own page (an early view is replayed later, from another page) and the page now
    if (!statsAllowed({ pathname: loc.pathname }) || !statsAllowed()) return
    const storage = safeStorage()
    const visit = visitEvents(loadMarks(storage), torontoDay(now), {
      device: currentDevice(),
      source: tabSource(),
      account: storage.get(ACCOUNT_HINT_KEY) !== null,
    })
    record([...visit, ...view.events], now)
  } catch {
    // never break navigation
  }
}

/**
 * One progress change, from `before` to `next`, made at `now` (index.ts passes the earlier ones
 * with their own time). Only this tab's own changes are counted; a reset clears the progress marks;
 * a sync merge or another tab's write only moves the baseline. While paused after a 429 the change
 * is skipped rather than marked and never sent.
 */
export function progressChange(source: ChangeSource, before: ProgressState, next: ProgressState, now = Date.now()): void {
  const rt = runtime
  if (!rt) return
  try {
    if (source === 'local' && (!statsAllowed() || rt.queue.paused())) return
    if (source !== 'local' && source !== 'reset') return
    const storage = safeStorage()
    const res = observe(source, before, next, loadMarks(storage), {
      day: torontoDay(now),
      persistent: storage.persistent,
      known: knownIds,
    })
    const saved = !res.changed || saveMarks(storage, res.marks)
    rt.queue.add(saved ? res.send : res.send.filter(passThrough))
  } catch {
    // counting must never break a save
  }
}

function beat(): void {
  const rt = runtime
  if (!rt) return
  if (rt.beatTimer !== null) clearTimeout(rt.beatTimer)
  rt.beatTimer = null
  if (document.visibilityState !== 'visible') return
  const now = Date.now()
  // only a beat that went into the queue holds the next one off (not one the switch or a 429 stopped)
  if (record([['beat', rt.currentKind, 0, 1]], now)) rt.lastBeat = now
  rt.queue.flush()
  rt.beatTimer = setTimeout(beat, BEAT_MS)
}

/** The last beat handed over by a page that left this tab (then gone from storage), or 0. */
function takeHandedBeat(now: number): number {
  try {
    const raw = sessionStorage.getItem(BEAT_KEY)
    if (raw === null) return 0
    sessionStorage.removeItem(BEAT_KEY)
    const at = Number(raw)
    // a time ahead of the clock (it was set back) would hold the beats off: ignored
    return Number.isSafeInteger(at) && at > 0 && at <= now ? at : 0
  } catch {
    return 0
  }
}

/** A beat handed over by a page that left this tab, not taken yet. */
function beatHandedOver(): boolean {
  try {
    return sessionStorage.getItem(BEAT_KEY) !== null
  } catch {
    return false
  }
}

/**
 * The page leaves (pagehide): the next page in this tab beats only once the tab's last beat is 2
 * minutes old. That is this page's own, or one handed over that it has not taken yet.
 */
function handOverBeat(): void {
  const rt = runtime
  if (!rt) return
  rt.lastBeat = Math.max(rt.lastBeat, takeHandedBeat(Date.now()))
  if (rt.lastBeat <= 0) return
  try {
    sessionStorage.setItem(BEAT_KEY, String(rt.lastBeat))
  } catch {
    // the next page beats at once
  }
}

/**
 * Back or Forward shows this page again from memory. Chrome shows it (visibilitychange, pageshow)
 * before the page it replaces leaves, so that page's last beat (handOverBeat, in its pagehide)
 * comes a moment later, through a storage event. With no beat handed over yet, this waits for one,
 * RESTORE_WAIT_MS at most, before deciding to beat: else one tab would count as 2 for up to 2
 * minutes.
 */
function cameBack(): void {
  const rt = runtime
  if (!rt) return
  rt.left = false
  if (rt.handoverTimer !== null) return
  if (beatHandedOver()) {
    beatWhenDue()
    return
  }
  if (rt.beatTimer !== null) clearTimeout(rt.beatTimer)
  rt.beatTimer = null
  rt.handoverTimer = setTimeout(handedOver, RESTORE_WAIT_MS)
}

/** A beat was handed over (a storage event), or the wait for one ran out: decides now. */
function handedOver(): void {
  const rt = runtime
  if (!rt) return
  if (rt.handoverTimer !== null) clearTimeout(rt.handoverTimer)
  rt.handoverTimer = null
  beatWhenDue()
}

/**
 * Beats now when this tab's last beat is 2 minutes old (or there was none), else sets the next beat
 * for then. The last beat is this page's own or one handed over by a page that left this tab (a
 * reload, a full load, Back to a page kept in memory: cameBack), so a tab is one beat in any 2
 * minutes.
 */
function beatWhenDue(): void {
  const rt = runtime
  if (!rt) return
  if (rt.beatTimer !== null) clearTimeout(rt.beatTimer)
  rt.beatTimer = null
  const now = Date.now()
  rt.lastBeat = Math.max(rt.lastBeat, takeHandedBeat(now))
  if (document.visibilityState !== 'visible') return
  const wait = rt.lastBeat + BEAT_MS - now
  if (wait <= 0) beat()
  else rt.beatTimer = setTimeout(beat, Math.min(wait, BEAT_MS))
}

function sendNow(): void {
  try {
    // buffered video progress becomes counts first (the observer runs inside the commit)
    flushProgress()
  } catch {
    // ignore
  }
  runtime?.queue.flush()
}

/**
 * Starts counting (once). index.ts calls it once the page has loaded and the browser is idle.
 * `replay` runs right after setup and before the first beat: it hands over the page views, the
 * pages' calls and the progress changes made before this code loaded, in order. The router's
 * current page is counted after it (a second view of the same page is not counted twice).
 * `baseline` is the progress the next change is diffed from: the state after the last change
 * index.ts handed over (by default, the state now).
 */
export function startStats(router: StatsRouter, replay?: () => void, baseline?: ProgressState): void {
  if (runtime || !FEATURES.stats || typeof window === 'undefined' || typeof document === 'undefined') return
  try {
    const debug = statsDebug()
    const queue = createQueue({
      url: `${API_ORIGIN}${STATS_PATH}`,
      allowed: () => statsAllowed(),
      delayMs: debug ? DEBUG_FLUSH_MS : undefined,
      onSend: debug ? (events) => console.info('[tangent stats] sent', events) : undefined,
    })
    const rt: Runtime = {
      queue,
      currentKind: 'home',
      lastPageId: null,
      lastBeat: 0,
      beatTimer: null,
      left: false,
      handoverTimer: null,
    }
    runtime = rt

    // progress: diff each change against the one before (the baseline always moves)
    let prev = baseline ?? getProgress()
    subscribeChanges((source) => {
      const next = getProgress()
      const before = prev
      prev = next
      progressChange(source, before, next)
    })

    router.subscribe((state) => pageView(state.location))
    onStatsSwitch(() => {
      if (!statsSwitchOn()) queue.clear()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (rt.beatTimer !== null) clearTimeout(rt.beatTimer)
        rt.beatTimer = null
        sendNow()
      } else if (rt.left) {
        // shown again after it left: back from memory (Chrome fires this before pageshow)
        cameBack()
      } else if (rt.handoverTimer === null) {
        beatWhenDue()
      }
    })
    window.addEventListener('pagehide', () => {
      // kept in memory, its timers must not run when it is shown again: cameBack decides then
      if (rt.beatTimer !== null) clearTimeout(rt.beatTimer)
      if (rt.handoverTimer !== null) clearTimeout(rt.handoverTimer)
      rt.beatTimer = null
      rt.handoverTimer = null
      rt.left = true
      handOverBeat()
      sendNow()
    })
    // Back or Forward to this page kept in memory: beats again from the tab's last beat (only
    // when a visibilitychange has not already shown it again, so cameBack decides once)
    window.addEventListener('pageshow', (e) => {
      if (e.persisted && rt.left) cameBack()
    })
    // the beat the page this one replaced hands over as it leaves, after this page is shown again
    window.addEventListener('storage', (e) => {
      if (e.key === BEAT_KEY && !rt.left && beatHandedOver()) handedOver()
    })

    // what happened before this code loaded, then the page the tab is on now
    try {
      replay?.()
    } catch {
      // a bad early call must not stop counting
    }
    pageView(router.state.location)
    // the first page: counted and sent at once (many visits are short), with a beat unless this
    // tab beat less than 2 minutes ago (a reload or another full load in it)
    beatWhenDue()
    rt.queue.flush()
  } catch {
    runtime = null
  }
}

/**
 * A timed unit test or the exam while it runs (components/assessment/storage.ts saveAssessment):
 * how much is answered, as 0 (started), 25, 50, 75 or 100 %. `key` is the assessment's storage key.
 */
export function statsTimedProgress(key: string, answered: number, total: number): void {
  if (!runtime) return
  const i = key.indexOf(':')
  const kind = key.slice(0, i)
  const id = key.slice(i + 1)
  const metric = kind === 'unit-test' ? 'test.reach' : kind === 'exam' ? 'exam.reach' : null
  if (metric && i > 0) record([[metric, id, quarterOf(answered, total), 1]])
}

/** The lesson video failed to load (at most once per player). */
export function statsVideoError(lessonId: string): void {
  record([['video.error', lessonId, 0, 1]])
}

/** The lesson was opened at a time (`?t=`, a Rewatch or shared link). */
export function statsVideoJump(lessonId: string): void {
  record([['video.jump', lessonId, 0, 1]])
}

/** A page crashed (RouteError). */
export function statsRouteError(): void {
  if (runtime) record([['error', runtime.currentKind, 0, 1]])
}

/** The account form: 0 opened, 1 signed up, 2 signed in. */
export function statsAccountForm(step: 0 | 1 | 2): void {
  record([['account.form', '', step, 1]])
}
