import type { ProblemRef } from '../../engine/api'
import type { ProblemResult } from '../../engine/types'
import { statsTimedProgress } from '../../lib/stats'
import { isBlankResponse, type Responses } from '../problem/responses'

/**
 * A timed assessment in progress (unit test, course exam) lives in
 * localStorage under its own key, so closing the tab or the browser doesn't
 * lose it: coming back resumes it with the timer still counting from
 * `startedAt`, and one whose time ran out meanwhile is submitted
 * automatically (timedOut). Just-finished results live in sessionStorage (per
 * tab), so a refresh keeps them on screen but they are gone once the learner
 * leaves the page: leaving by a link clears them as the page closes, and any
 * other visit that finds them (after leaving by a typed address or a bookmark,
 * which closes no page) drops them unless it is a reload (isReloadOfThisPage).
 */

/** A question in a timed assessment; exam questions say which part (unit) they belong to. */
export type AssessmentRef = ProblemRef & { partId?: string }

export interface AssessmentActiveState {
  v: 1
  phase: 'active'
  /** e.g. "unit-test:mcv4u.u1" */
  key: string
  sessionId: string
  refs: AssessmentRef[]
  responses: Responses[]
  flags: boolean[]
  current: number
  /** ms epoch */
  startedAt: number
  timeLimitSec: number
  /** seconds spent on each question while it was on screen */
  timeSpent: number[]
  /** ms epoch when the current question was opened */
  currentSince: number
}

export interface AssessmentResultsState {
  v: 1
  phase: 'results'
  key: string
  sessionId: string
  refs: AssessmentRef[]
  responses: Responses[]
  results: ProblemResult[]
  startedAt: number
  submittedAt: number
  timeLimitSec: number
  timedOut: boolean
}

export type AssessmentState = AssessmentActiveState | AssessmentResultsState

/**
 * The running test with the time on the current question so far added to it, and that question's
 * clock restarted at `now`. Only time with the test on screen counts, as in practice (useStopwatch):
 * with `onScreen` false nothing is added (the page is hidden, and the time up to then was added
 * when it was hidden).
 */
export function bankTime(state: AssessmentActiveState, now: number, onScreen = true): AssessmentActiveState {
  const sec = onScreen ? Math.max(0, (now - state.currentSince) / 1000) : 0
  return { ...state, timeSpent: state.timeSpent.map((t, i) => (i === state.current ? t + sec : t)), currentSince: now }
}

const PREFIX = 'tangent.assessment.v1.'
const keyFor = (key: string) => `${PREFIX}${key}`

type Area = 'local' | 'session'

function storage(area: Area): Storage | null {
  try {
    if (typeof window === 'undefined') return null
    return area === 'local' ? window.localStorage : window.sessionStorage
  } catch {
    return null // storage disabled (privacy mode)
  }
}

/** Where a state of this phase is kept. */
const areaFor = (state: AssessmentState): Area => (state.phase === 'active' ? 'local' : 'session')

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function isRef(v: unknown): v is AssessmentRef {
  return (
    isObj(v) &&
    typeof v.skillId === 'string' &&
    typeof v.seed === 'number' &&
    (v.difficulty === 1 || v.difficulty === 2 || v.difficulty === 3) &&
    (v.partId === undefined || typeof v.partId === 'string')
  )
}

function isValid(v: unknown, key: string): v is AssessmentState {
  if (!isObj(v) || v.v !== 1 || v.key !== key || typeof v.sessionId !== 'string') return false
  if (!Array.isArray(v.refs) || !v.refs.every(isRef) || v.refs.length === 0) return false
  const n = v.refs.length
  if (!Array.isArray(v.responses) || v.responses.length !== n || !v.responses.every(isObj)) return false
  if (typeof v.startedAt !== 'number' || typeof v.timeLimitSec !== 'number' || !(v.timeLimitSec > 0)) return false
  if (v.phase === 'active') {
    return (
      Array.isArray(v.flags) &&
      v.flags.length === n &&
      Array.isArray(v.timeSpent) &&
      v.timeSpent.length === n &&
      typeof v.current === 'number' &&
      v.current >= 0 &&
      v.current < n &&
      typeof v.currentSince === 'number'
    )
  }
  if (v.phase === 'results') {
    return Array.isArray(v.results) && v.results.length === n && typeof v.submittedAt === 'number' && typeof v.timedOut === 'boolean'
  }
  return false
}

function read(area: Area, key: string): AssessmentState | null {
  const s = storage(area)
  if (!s) return null
  try {
    const raw = s.getItem(keyFor(key))
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (isValid(parsed, key)) return parsed
    s.removeItem(keyFor(key))
  } catch {
    // corrupt entry: start fresh
  }
  return null
}

function remove(area: Area, key: string): void {
  try {
    storage(area)?.removeItem(keyFor(key))
  } catch {
    // ignore
  }
}

/** The saved assessment for a key: an unfinished one (localStorage) wins over this tab's results. */
export function loadAssessment(key: string): AssessmentState | null {
  const active = read('local', key)
  if (active?.phase === 'active') return active
  return read('session', key) ?? active
}

/** "/exam/x/" and "/exam/x" are the same page. */
const samePath = (a: string, b: string) => (a.replace(/\/+$/, '') || '/') === (b.replace(/\/+$/, '') || '/')

/**
 * True when this page load is a reload of the page the learner is on now, or a phone bringing back a
 * tab it had discarded there: the only visits that show a just-finished test's results again. Any
 * other way back (an in-app link after leaving by a typed address or a bookmark, a typed address, Back
 * after such a load) opens the start screen, as the results are gone once the learner leaves the page.
 * It reads how the browser loaded this document (its navigation entry: the type, and the address it
 * loaded, so a reload of another page followed by a link here doesn't count). A browser that keeps no
 * such entry keeps the results, as before.
 */
export function isReloadOfThisPage(): boolean {
  try {
    const nav = globalThis.performance?.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined
    const here = typeof window === 'undefined' ? undefined : window.location?.pathname
    if (!nav || typeof nav.type !== 'string' || typeof nav.name !== 'string' || here === undefined) return true
    const doc = typeof document === 'undefined' ? undefined : (document as Document & { wasDiscarded?: boolean })
    if (nav.type !== 'reload' && doc?.wasDiscarded !== true) return false
    return samePath(new URL(nav.name).pathname, here)
  } catch {
    return true
  }
}

/** Questions with anything entered in at least one part. */
export function answeredCount(responses: readonly Responses[]): number {
  return responses.filter((r) => Object.values(r).some((v) => !isBlankResponse(v))).length
}

export function saveAssessment(state: AssessmentState): void {
  const area = areaFor(state)
  try {
    storage(area)?.setItem(keyFor(state.key), JSON.stringify(state))
  } catch {
    // quota or privacy mode: the test still works, it just won't survive a refresh
  }
  // never leave the other phase behind (e.g. a submitted test still "active" in localStorage)
  remove(area === 'local' ? 'session' : 'local', state.key)
  // anonymous counts: how far into a running test or exam (0 started, then 25/50/75/100 % answered)
  if (state.phase === 'active') {
    try {
      statsTimedProgress(state.key, answeredCount(state.responses), state.refs.length)
    } catch {
      // counting must never break the test
    }
  }
}

export function clearAssessment(key: string): void {
  remove('local', key)
  remove('session', key)
}

/** True if there is an unfinished assessment for the key in this browser (e.g. for a "Resume" button). */
export function hasActiveAssessment(key: string): boolean {
  return loadAssessment(key)?.phase === 'active'
}

/**
 * A test or exam left running in this browser, for the cards' "Resume · 12 min left":
 * whole minutes left (0 once time is up — opening the page then hands it in), or null
 * when nothing is running (or the session was already handed in, e.g. in another tab).
 */
export function runningAssessment(
  key: string,
  progress?: { sessions: readonly { id: string; finishedAt: number | null }[] },
  now: number = Date.now(),
): { minutesLeft: number } | null {
  const s = loadAssessment(key)
  if (s?.phase !== 'active') return null
  if (progress?.sessions.some((x) => x.id === s.sessionId && x.finishedAt !== null)) return null
  const left = s.startedAt + s.timeLimitSec * 1000 - now
  return { minutesLeft: Math.max(0, Math.ceil(left / 60_000)) }
}

/** "Resume · 12 min left", or "See your results" once the time is up. */
export function resumeLabel(running: { minutesLeft: number }): string {
  return running.minutesLeft > 0 ? `Resume · ${running.minutesLeft} min left` : 'See your results'
}

/** Storage keys used by the pages. */
export const assessmentKeys = {
  unitTest: (unitId: string) => `unit-test:${unitId}`,
  exam: (courseId: string) => `exam:${courseId}`,
}
