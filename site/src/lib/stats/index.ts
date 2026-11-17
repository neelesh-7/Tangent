/**
 * Anonymous counts on the learner site (docs: the Privacy page; server/stats.ts on the other end).
 *
 * `startStats(router)` runs once, from App.tsx. From then on this browser sends, to POST /api/stats
 * (text/plain, no cookie, through queue.ts):
 * - a page view per route change (pages.ts) and the visit counts (marks.ts visitEvents);
 * - progress counts from this tab's own changes (derive.ts, through store.ts subscribeChanges);
 * - a `beat` every 2 minutes while the tab is visible ("on the site now", never stored);
 * - the few counts the pages report themselves (the functions below).
 *
 * Nothing is sent when statsAllowed() says no (consent.ts: GPC, DNT, automation, the Settings
 * switch). No id of any kind is sent: not the progress deviceId, no session or tab id.
 */
import { API_ORIGIN, FEATURES } from '../../config'
import { courses, getLesson, getSkill } from '../../content'
import { safeStorage } from '../progress/storage'
import { flushProgress, getProgress, subscribeChanges } from '../progress/store'
import { ACCOUNT_HINT_KEY } from '../progress/sync'
import { onStatsSwitch, statsAllowed, statsDebug, statsSwitchOn } from './consent'
import { STATS_PATH, metricSpec, torontoDay, type PageKind, type StatsTuple } from './contract'
import { keepTuple, observe, quarterOf, type KnownIds } from './derive'
import { gate, loadMarks, saveMarks, visitEvents } from './marks'
import { deviceOf, pageEvents, sourceOf } from './pages'
import { createQueue, type StatsQueue } from './queue'

export const BEAT_MS = 120_000
/** sessionStorage: set once this tab's arrival (visit.from) was counted. */
const TAB_KEY = 'tangent.stats.tab'
const DEBUG_FLUSH_MS = 5_000

/** The published course: counts naming anything else are dropped. */
export const knownIds: KnownIds = {
  lesson: (id) => getLesson(id) !== undefined,
  unit: (id) => courses.some((c) => c.units.some((u) => u.id === id)),
  course: (id) => courses.some((c) => c.id === id),
  skill: (id) => getSkill(id) !== undefined,
  unitOfLesson: (id) => getLesson(id)?.unit.id,
}

interface Location {
  pathname: string
  search: string
}

/** The part of React Router's data router this needs. */
export interface StatsRouter {
  state: { location: Location }
  subscribe(listener: (state: { location: Location }) => void): () => void
}

interface Runtime {
  queue: StatsQueue
  currentKind: PageKind
  lastPageId: string | null
  lastBeat: number
  beatTimer: ReturnType<typeof setTimeout> | null
}

let runtime: Runtime | null = null

const passThrough = (t: StatsTuple) => {
  const kind = metricSpec(t[0])?.kind
  return kind === 'count' || kind === 'sum' || kind === 'live'
}

/**
 * Applies the marks to candidate counts and queues what is left. Never throws. While the queue is
 * paused (the server answered 429) nothing is marked: it would be marked as counted but never sent.
 */
function record(candidates: readonly StatsTuple[], now = Date.now()): void {
  const rt = runtime
  if (!rt || candidates.length === 0) return
  try {
    if (!statsAllowed() || rt.queue.paused()) return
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
  } catch {
    // counting must never break the page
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

function onLocation(loc: Location, now = Date.now()): void {
  const rt = runtime
  if (!rt) return
  try {
    const view = pageEvents(loc.pathname, loc.search, now)
    if (!view) return
    rt.currentKind = view.kind
    if (view.id === rt.lastPageId) return
    rt.lastPageId = view.id
    if (!statsAllowed()) return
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

function beat(): void {
  const rt = runtime
  if (!rt) return
  if (rt.beatTimer !== null) clearTimeout(rt.beatTimer)
  rt.beatTimer = null
  if (document.visibilityState !== 'visible') return
  rt.lastBeat = Date.now()
  record([['beat', rt.currentKind, 0, 1]])
  rt.queue.flush()
  rt.beatTimer = setTimeout(beat, BEAT_MS)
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

/** Starts counting (once). Called at module level in App.tsx, after the router is created. */
export function startStats(router: StatsRouter): void {
  if (runtime || !FEATURES.stats || typeof window === 'undefined' || typeof document === 'undefined') return
  try {
    const debug = statsDebug()
    const queue = createQueue({
      url: `${API_ORIGIN}${STATS_PATH}`,
      allowed: () => statsAllowed(),
      delayMs: debug ? DEBUG_FLUSH_MS : undefined,
      onSend: debug ? (events) => console.info('[tangent stats] sent', events) : undefined,
    })
    const rt: Runtime = { queue, currentKind: 'home', lastPageId: null, lastBeat: 0, beatTimer: null }
    runtime = rt

    // progress: diff each of this tab's own changes against the one before (the baseline always
    // moves; while paused after a 429 the change is skipped rather than marked and never sent)
    let prev = getProgress()
    subscribeChanges((source) => {
      const next = getProgress()
      const before = prev
      prev = next
      try {
        if (source === 'local' && (!statsAllowed() || queue.paused())) return
        if (source !== 'local' && source !== 'reset') return
        const storage = safeStorage()
        const res = observe(source, before, next, loadMarks(storage), {
          day: torontoDay(Date.now()),
          persistent: storage.persistent,
          known: knownIds,
        })
        const saved = !res.changed || saveMarks(storage, res.marks)
        rt.queue.add(saved ? res.send : res.send.filter(passThrough))
      } catch {
        // counting must never break a save
      }
    })

    router.subscribe((state) => onLocation(state.location))
    onStatsSwitch(() => {
      if (!statsSwitchOn()) queue.clear()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (rt.beatTimer !== null) clearTimeout(rt.beatTimer)
        rt.beatTimer = null
        sendNow()
      } else if (Date.now() - rt.lastBeat >= BEAT_MS) {
        beat()
      } else if (rt.beatTimer === null) {
        rt.beatTimer = setTimeout(beat, BEAT_MS - (Date.now() - rt.lastBeat))
      }
    })
    window.addEventListener('pagehide', sendNow)

    // the first page: counted, with a beat, and sent at once (many visits are short)
    onLocation(router.state.location)
    beat()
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
