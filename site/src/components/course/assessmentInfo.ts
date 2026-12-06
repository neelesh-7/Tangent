/**
 * Read-only facts about unit tests and the course exam, for cards, the home page's test rows and
 * `nextStep`.
 *
 * The assessment blueprints (`unitTestBlueprint`, `examBlueprint`, engine) and the progress
 * selectors are the source of truth; this module only shapes their numbers for the course pages.
 * It reads the blueprints through content/assessmentFacts.ts, which has them worked out ahead of
 * time for the published course, so no page plans a test while it renders (that sampled hundreds
 * of generated questions on the main thread).
 */
import { examFacts, unitTestFacts } from '../../content/assessmentFacts'
import type { Course, Lesson, Unit } from '../../content/types'
import { ontarioLevel, sessionScorePct, type OntarioLevel } from '../../lib/progress/selectors'
import type { ProgressState, SessionRecord } from '../../lib/progress/types'

// ---------------------------------------------------------------------------
// Scope helpers
// ---------------------------------------------------------------------------

const isReady = (lesson: Lesson): boolean => lesson.status === 'ready'

export function readyLessonsOf(scope: Course | Unit): Lesson[] {
  const lessons = 'units' in scope ? scope.units.flatMap((u) => u.lessons) : scope.lessons
  return lessons.filter(isReady)
}

/** Units that have at least one ready lesson. */
export function unitsWithReadyLessons(course: Course): Unit[] {
  return course.units.filter((u) => u.lessons.some(isReady))
}

// ---------------------------------------------------------------------------
// Unit test and course exam
// ---------------------------------------------------------------------------

export interface AssessmentInfo {
  questions: number
  /** time limit in minutes (derived from item estimates, near the target) */
  minutes: number
  /** total marks, when known */
  marks: number | null
  /** the ready lessons it covers, in course order */
  lessons: Lesson[]
  /** true when only some of the scope's lessons are recorded */
  partial: boolean
}

const unitCache = new Map<string, AssessmentInfo>()
const examCache = new Map<string, AssessmentInfo>()

function lessonsById(scope: Course | Unit, ids: readonly string[]): Lesson[] {
  const ready = readyLessonsOf(scope)
  const wanted = new Set(ids)
  const picked = ready.filter((l) => wanted.has(l.id))
  return picked.length > 0 || ids.length === 0 ? picked : ready
}

function fromBlueprint(scope: Course | Unit, b: { questions: number; minutes: number; marks: number; lessonIds: string[]; partial: boolean }): AssessmentInfo {
  if (readyLessonsOf(scope).length === 0 || b.questions === 0) return { questions: 0, minutes: 0, marks: null, lessons: [], partial: true }
  return {
    questions: b.questions,
    minutes: b.minutes,
    marks: b.marks > 0 ? b.marks : null,
    lessons: lessonsById(scope, b.lessonIds),
    partial: b.partial,
  }
}

/** Questions, time and coverage of a unit's test (every ready lesson, at least one question each). */
export function unitTestInfo(unit: Unit): AssessmentInfo {
  const hit = unitCache.get(unit.id)
  if (hit) return hit
  const info = fromBlueprint(unit, unitTestFacts(unit))
  unitCache.set(unit.id, info)
  return info
}

/** Questions, time and coverage of the course exam (one sitting, ~90 min, every ready lesson). */
export function examInfo(course: Course): AssessmentInfo {
  const hit = examCache.get(course.id)
  if (hit) return hit
  const info = fromBlueprint(course, examFacts(course))
  examCache.set(course.id, info)
  return info
}

/** Tests only: forget cached blueprints. */
export function clearAssessmentCache(): void {
  unitCache.clear()
  examCache.clear()
}

/** 90 → "1 h 30 min", 30 → "30 min", 60 → "1 h". */
export function formatDuration(minutes: number): string {
  const m = Math.max(1, Math.round(minutes))
  const h = Math.floor(m / 60)
  const rest = m % 60
  if (h === 0) return `${m} min`
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`
}

/** "19 questions · 35 min" ("· 51 marks" with `marks`). */
export function assessmentMeta(info: AssessmentInfo, opts: { marks?: boolean } = {}): string {
  const parts = [`${info.questions} ${info.questions === 1 ? 'question' : 'questions'}`, formatDuration(info.minutes)]
  if (opts.marks && info.marks) parts.push(`${info.marks} marks`)
  return parts.join(' · ')
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export interface BestResult {
  pct: number
  level: OntarioLevel
  /** when the best attempt was handed in (ms epoch) */
  at: number
  attempts: number
}

function best(sessions: readonly SessionRecord[]): BestResult | null {
  let top: { pct: number; at: number } | null = null
  for (const x of sessions) {
    const pct = sessionScorePct(x)
    if (pct === null) continue
    if (!top || pct > top.pct) top = { pct, at: x.finishedAt ?? x.startedAt }
  }
  return top ? { ...top, level: ontarioLevel(top.pct), attempts: sessions.length } : null
}

/** Finished, timed unit tests for this unit (the untimed practice version doesn't count). */
export function finishedUnitTests(s: ProgressState, unit: Unit): SessionRecord[] {
  return s.sessions.filter(
    (x) => x.mode === 'unit-test' && x.finishedAt !== null && x.variant !== 'untimed' && (x.scope?.id === unit.id || (!x.scope && x.lessonId === unit.id)),
  )
}

export function finishedExams(s: ProgressState, course: Course): SessionRecord[] {
  return s.sessions.filter((x) => x.mode === 'exam' && x.finishedAt !== null && (!x.scope || x.scope.id === course.id))
}

export const unitTestBest = (s: ProgressState, unit: Unit): BestResult | null => best(finishedUnitTests(s, unit))
export const examBest = (s: ProgressState, course: Course): BestResult | null => best(finishedExams(s, course))

/** "Level 3 (74%)"; "R" reads as "Below Level 1". */
export function levelLabel(r: Pick<BestResult, 'pct' | 'level'>): string {
  return `${r.level === 'R' ? 'Below Level 1' : `Level ${r.level}`} (${r.pct}%)`
}

const SHORT_DATE = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' })
export const shortDate = (t: number): string => SHORT_DATE.format(new Date(t))
