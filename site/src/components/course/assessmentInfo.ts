/**
 * Read-only facts about unit tests, the course exam, mastery challenges and
 * skill counts, for cards, the skill grid and `nextStep`.
 *
 * The assessment blueprints (`unitTestBlueprint`, `examBlueprint`, engine) and
 * the progress selectors (`proficientOrHigher`, `challengeStatus`) are the
 * source of truth; this module only shapes their numbers for the course pages.
 * (It imports engine/assessments directly, not engine/api, so the answer
 * checker stays out of the course-page bundles.)
 */
import type { Course, Lesson, Unit } from '../../content/types'
import { challengeEstimateMinutes, EXAM_TARGET_MINUTES, examBlueprint, UNIT_TEST_TARGET_MINUTES, unitTestBlueprint } from '../../engine/assessments'
import { challengeStatus, ontarioLevel, proficientOrHigher, sessionScorePct, type OntarioLevel } from '../../lib/progress/selectors'
import type { ProgressState, SessionRecord } from '../../lib/progress/types'

export { EXAM_TARGET_MINUTES, UNIT_TEST_TARGET_MINUTES }
/** Mastery challenge: 6 questions on 3 skills (WP1.3). */
export const CHALLENGE_QUESTIONS = 6

// ---------------------------------------------------------------------------
// Scope helpers
// ---------------------------------------------------------------------------

export const isReady = (lesson: Lesson): boolean => lesson.status === 'ready'

export function readyLessonsOf(scope: Course | Unit): Lesson[] {
  const lessons = 'units' in scope ? scope.units.flatMap((u) => u.lessons) : scope.lessons
  return lessons.filter(isReady)
}

/** Distinct skill ids of the ready lessons in a course, unit or lesson, in lesson order. */
export function readySkillIdsOf(scope: Course | Unit | Lesson): string[] {
  const lessons = 'units' in scope ? readyLessonsOf(scope) : 'lessons' in scope ? readyLessonsOf(scope) : isReady(scope) ? [scope] : []
  const out: string[] = []
  const seen = new Set<string>()
  for (const l of lessons)
    for (const id of l.skills)
      if (!seen.has(id)) {
        seen.add(id)
        out.push(id)
      }
  return out
}

/** Units that have at least one ready lesson. */
export function unitsWithReadyLessons(course: Course): Unit[] {
  return course.units.filter((u) => u.lessons.some(isReady))
}

// ---------------------------------------------------------------------------
// "X of Y skills Proficient or higher"
// ---------------------------------------------------------------------------

export interface SkillStats {
  count: number
  total: number
  pct: number
}

/** "X of Y skills Proficient or higher" over the ready lessons of a course, unit or lesson. */
export function skillStats(s: ProgressState, scope: Course | Unit | Lesson): SkillStats {
  return proficientOrHigher(s, scope)
}

/**
 * True once any skill of the scope's ready lessons has a checked answer (level above Not started).
 * Until then mastery numbers stay hidden: a new visitor sees no "0%" (no-nagging rule).
 */
export function hasSkillActivity(s: ProgressState, scope: Course | Unit | Lesson): boolean {
  return readySkillIdsOf(scope).some((id) => (s.skills[id]?.level ?? 'not-started') !== 'not-started')
}

export function skillStatsLine(stats: SkillStats): string {
  if (stats.total === 0) return 'No skills yet'
  return `${stats.count} of ${stats.total} ${stats.total === 1 ? 'skill' : 'skills'} Proficient or higher`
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

/** Questions, time and coverage of a unit's test (every skill of every ready lesson at least once). */
export function unitTestInfo(unit: Unit): AssessmentInfo {
  const hit = unitCache.get(unit.id)
  if (hit) return hit
  const info = fromBlueprint(unit, unitTestBlueprint(unit))
  unitCache.set(unit.id, info)
  return info
}

/** Questions, time and coverage of the course exam (one sitting, ~90 min, every skill of every ready lesson). */
export function examInfo(course: Course): AssessmentInfo {
  const hit = examCache.get(course.id)
  if (hit) return hit
  const info = fromBlueprint(course, examBlueprint(course))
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

// ---------------------------------------------------------------------------
// Mastery challenge
// ---------------------------------------------------------------------------

export interface ChallengeInfo {
  unlocked: boolean
  familiarOrHigher: number
  proficientOrHigher: number
  doneToday: boolean
}

/** Unlocks at 3 skills Familiar or higher and 1 Proficient or higher (Khan's rule); at most one per 12 hours. */
export function challengeInfo(s: ProgressState, course: Course, now: number = Date.now()): ChallengeInfo {
  return challengeStatus(s, course, now)
}

/**
 * "about 14 min": the expected length of the challenge the learner would get
 * now (its 3 skills at their last practised difficulty and one above), the
 * same number the challenge intro shows.
 */
export function challengeMinutesLabel(s: ProgressState, course: Course, now: number = Date.now()): string {
  const minutes = challengeEstimateMinutes(s, course, now)
  return minutes > 0 ? `about ${Math.max(1, Math.round(minutes))} min` : 'untimed'
}
