import type { ProblemRef } from '../../engine/api'
import type { ProblemResult } from '../../engine/types'
import type { Responses } from './responses'

/**
 * An in-progress quiz lives in localStorage (keyed by lesson), so closing the
 * tab or the browser doesn't lose it: coming back resumes it with the timer
 * still counting from `startedAt`, and a quiz whose time ran out meanwhile is
 * submitted automatically (timedOut). Just-finished results live in
 * sessionStorage (per tab), so a refresh keeps them on screen but they are
 * gone once the learner leaves.
 */
export interface QuizActiveState {
  v: 1
  phase: 'active'
  lessonId: string
  sessionId: string
  refs: ProblemRef[]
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

export interface QuizResultsState {
  v: 1
  phase: 'results'
  lessonId: string
  sessionId: string
  refs: ProblemRef[]
  responses: Responses[]
  results: ProblemResult[]
  startedAt: number
  submittedAt: number
  timeLimitSec: number
  timedOut: boolean
}

export type QuizState = QuizActiveState | QuizResultsState

const keyFor = (lessonId: string) => `tangent.quiz.v1.${lessonId}`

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
const areaFor = (state: QuizState): Area => (state.phase === 'active' ? 'local' : 'session')

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function isRef(v: unknown): v is ProblemRef {
  return isObj(v) && typeof v.skillId === 'string' && typeof v.seed === 'number' && (v.difficulty === 1 || v.difficulty === 2 || v.difficulty === 3)
}

function isValid(v: unknown, lessonId: string): v is QuizState {
  if (!isObj(v) || v.v !== 1 || v.lessonId !== lessonId || typeof v.sessionId !== 'string') return false
  if (!Array.isArray(v.refs) || !v.refs.every(isRef) || v.refs.length === 0) return false
  const n = v.refs.length
  if (!Array.isArray(v.responses) || v.responses.length !== n || !v.responses.every(isObj)) return false
  if (typeof v.startedAt !== 'number' || typeof v.timeLimitSec !== 'number') return false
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

function read(area: Area, lessonId: string): QuizState | null {
  const s = storage(area)
  if (!s) return null
  try {
    const raw = s.getItem(keyFor(lessonId))
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (isValid(parsed, lessonId)) return parsed
    s.removeItem(keyFor(lessonId))
  } catch {
    // corrupt entry: start fresh
  }
  return null
}

function remove(area: Area, lessonId: string): void {
  try {
    storage(area)?.removeItem(keyFor(lessonId))
  } catch {
    // ignore
  }
}

/**
 * The saved quiz for a lesson: an unfinished one (localStorage) wins over this
 * tab's results. An unfinished quiz from an older version kept in
 * sessionStorage is still picked up (and moves to localStorage on next save).
 */
export function loadQuiz(lessonId: string): QuizState | null {
  const active = read('local', lessonId)
  if (active?.phase === 'active') return active
  const tab = read('session', lessonId)
  return tab ?? active
}

export function saveQuiz(state: QuizState): void {
  const area = areaFor(state)
  try {
    storage(area)?.setItem(keyFor(state.lessonId), JSON.stringify(state))
  } catch {
    // quota or privacy mode: the quiz still works, it just won't survive a refresh
  }
  // never leave the other phase behind (e.g. a submitted quiz still "active" in localStorage)
  remove(area === 'local' ? 'session' : 'local', state.lessonId)
}

export function clearQuiz(lessonId: string): void {
  remove('local', lessonId)
  remove('session', lessonId)
}

/** True if there is an unfinished quiz for the lesson in this browser (e.g. for a "Resume quiz" button). */
export function hasActiveQuiz(lessonId: string): boolean {
  return loadQuiz(lessonId)?.phase === 'active'
}
