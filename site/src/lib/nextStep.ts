/**
 * CONTRACT (WP3): the single "Up next" step shown on home, course, unit and
 * lesson pages and at the end of sessions. Order: video → practice → next
 * lesson → unit test (when every ready lesson of the unit is practiced) →
 * exam. Returns null for brand-new visitors (no nagging).
 *
 * Rules (pure, no clock except for the optional challenge check):
 * - Only ready lessons count. A course with none → null. No activity in the
 *   course yet (a watched video or a checked answer; opening a page or
 *   pressing Start doesn't count) → null.
 * - A lesson is done when its practice is done (a finished set, scoring 70 %+,
 *   or a second finished set), or every one of its skills is Proficient or
 *   higher. Until then: the video if it is under 90 % watched and no practice
 *   set is finished yet, else practice. A lesson nobody has opened yet is
 *   offered as a whole ("Lesson 1.7 · The Quotient Rule").
 * - Start from `from.lessonId`, else the most recently touched lesson of
 *   `from.unitId`, else the most recently touched ready lesson anywhere
 *   ("touched" = its video, or answers in its own practice or review; a unit
 *   test or the exam touches every lesson at once, so it doesn't count). Walk
 *   forward through that unit (wrapping to its earlier lessons), then the unit
 *   test once every ready lesson of the unit is done, until a timed attempt
 *   scores 70 % (Level 3) or two attempts are finished (WP3.1; like practice,
 *   so one hard unit never blocks the course), then the following units the
 *   same way.
 * - When every unit with ready lessons has its unit test done: the course
 *   exam, until one is finished. Then a mastery challenge if unlocked and not
 *   done today; otherwise null (nothing left to recommend).
 * - With `opts.challenge` (home page only), an unlocked, not-done-today
 *   challenge with at least one skill due for review wins over everything.
 */
import {
  CHALLENGE_QUESTIONS,
  assessmentMeta,
  challengeInfo,
  challengeMinutesLabel,
  examInfo,
  finishedExams,
  finishedUnitTests,
  readyLessonsOf,
  unitTestBest,
  unitTestInfo,
  unitsWithReadyLessons,
} from '../components/course/assessmentInfo'
import { formatClock, lessonNumber, paths } from '../components/course/courseHelpers'
import type { Course, Lesson, Unit } from '../content/types'
import { dueSkills, sessionScorePct, skillLevel } from './progress/selectors'
import type { ProgressState, SessionRecord } from './progress/types'

export type NextStep = {
  kind: 'video' | 'practice' | 'unit-test' | 'challenge' | 'lesson' | 'exam'
  /** self-contained label: "Practice · The Power Rule", "Unit 1 test", "Course exam" */
  label: string
  /** "11 questions · ~20 min", "4 min left", "19 questions · 35 min" */
  meta: string
  href: string
  lessonId?: string
  unitId?: string
  /** button text: "Watch", "Resume", "Start", "Try again", "Go" */
  action?: string
  /** label without the lesson title, for pages that already show it: "Practice", "Finish the video" */
  short?: string
}

export interface NextStepOptions {
  /** home page: let a due mastery challenge take precedence */
  challenge?: boolean
  /** clock for the challenge check (tests) */
  now?: number
}

/** Practice counts as done at this best score… */
export const PRACTICE_PASS_PCT = 70
/** …or after this many finished sets, so a hard lesson never blocks the course. */
export const PRACTICE_MAX_SETS = 2
/** A unit test counts as done at this best score (Ontario Level 3)… */
export const UNIT_TEST_PASS_PCT = 70
/** …or after this many finished timed attempts, so a hard unit never blocks the course. */
export const UNIT_TEST_MAX_ATTEMPTS = 2

/** Modes whose answers span several lessons: they don't say which lesson the learner is on. */
const CROSS_LESSON_MODES: ReadonlySet<string> = new Set(['unit-test', 'exam', 'challenge'])
const ownsLesson = (mode: string) => !CROSS_LESSON_MODES.has(mode)

const PROFICIENT = new Set(['proficient', 'mastered'])

// ---------------------------------------------------------------------------
// Facts about one lesson
// ---------------------------------------------------------------------------

/** Finished full practice sets for a lesson (4-question skill practice doesn't count). */
export function finishedPracticeSets(s: ProgressState, lesson: Lesson): SessionRecord[] {
  return s.sessions.filter((x) => x.mode === 'practice' && x.lessonId === lesson.id && x.finishedAt !== null && x.scope?.kind !== 'skill')
}

function practiceBest(sets: readonly SessionRecord[]): number | null {
  let top: number | null = null
  for (const x of sets) {
    const pct = sessionScorePct(x)
    if (pct !== null && (top === null || pct > top)) top = pct
  }
  return top
}

/** When the learner last worked on this lesson itself: its video, or answers in its practice/review (not tests). */
function lessonTouchedAt(s: ProgressState, lessonId: string): number {
  let t = s.videos[lessonId]?.updatedAt ?? 0
  for (const a of s.attempts) if (a.lessonId === lessonId && a.ts > t && ownsLesson(a.mode)) t = a.ts
  for (const x of s.sessions) if (x.lessonId === lessonId && x.attemptIds.length > 0 && ownsLesson(x.mode)) t = Math.max(t, x.finishedAt ?? x.startedAt)
  return t
}

function lessonTouched(s: ProgressState, lesson: Lesson): boolean {
  return (
    Boolean(s.videos[lesson.id]) ||
    s.attempts.some((a) => a.lessonId === lesson.id && ownsLesson(a.mode)) ||
    s.sessions.some((x) => x.lessonId === lesson.id && x.attemptIds.length > 0 && ownsLesson(x.mode))
  )
}

/** True when the lesson needs nothing more before the learner moves on. */
export function isLessonDone(s: ProgressState, lesson: Lesson): boolean {
  if (lesson.status !== 'ready') return true
  if (lesson.skills.length > 0 && lesson.skills.every((id) => PROFICIENT.has(skillLevel(s, id)))) return true
  if (lesson.practice) {
    const sets = finishedPracticeSets(s, lesson)
    if (sets.length === 0) return false
    const top = practiceBest(sets)
    return sets.length >= PRACTICE_MAX_SETS || (top !== null && top >= PRACTICE_PASS_PCT)
  }
  return !lesson.video || (s.videos[lesson.id]?.completed ?? false)
}

function practiceMeta(lesson: Lesson): string {
  const q = lesson.practice ? lesson.practice.items.reduce((n, i) => n + i.count, 0) : 0
  const min = lesson.practice?.targetMinutes
  return [q > 0 ? `${q} questions` : null, min ? `~${min} min` : null].filter(Boolean).join(' · ') || 'Practice set'
}

/**
 * The Up next bar under a lesson's video: always that lesson's practice (owner, Nov 6), not the
 * course-wide next step. "Try again" with the best score once a set is finished.
 */
export function practiceStepFor(s: ProgressState, unit: Unit, lesson: Lesson): NextStep | null {
  if (!lesson.practice) return null
  const sets = finishedPracticeSets(s, lesson)
  const top = practiceBest(sets)
  const retry = sets.length > 0
  return {
    lessonId: lesson.id,
    unitId: unit.id,
    kind: 'practice',
    label: `Practice · ${lesson.title}`,
    short: 'Practice',
    meta: retry && top !== null ? `Best ${top}% · aim for ${PRACTICE_PASS_PCT}% on a new set` : practiceMeta(lesson),
    href: paths.practice(lesson.id),
    action: retry ? 'Try again' : 'Start',
  }
}

/** The pending step inside one lesson, or null when it's done. */
function lessonStep(s: ProgressState, course: Course, unit: Unit, lesson: Lesson, isStart: boolean): NextStep | null {
  if (isLessonDone(s, lesson)) return null
  const base = { lessonId: lesson.id, unitId: unit.id }
  const lessonHref = paths.lesson(course, unit, lesson)

  if (!isStart && !lessonTouched(s, lesson)) {
    const label = `Lesson ${lessonNumber(unit, lesson)} · ${lesson.title}`
    const bits = [lesson.video ? `Video ${formatClock(lesson.video.durationSec)}` : null, lesson.practice ? `practice ~${lesson.practice.targetMinutes} min` : null]
    return { ...base, kind: 'lesson', label, short: label, meta: bits.filter(Boolean).join(' · ') || lesson.summary, href: lessonHref, action: 'Go' }
  }

  const sets = lesson.practice ? finishedPracticeSets(s, lesson) : []
  const video = s.videos[lesson.id]
  if (lesson.video && !(video?.completed ?? false) && sets.length === 0) {
    const duration = video && video.durationSec > 0 ? video.durationSec : lesson.video.durationSec
    const watched = video?.maxWatchedSec ?? 0
    if (watched > 0) {
      const left = Math.max(1, Math.round((duration - watched) / 60))
      return { ...base, kind: 'video', label: `Finish the video · ${lesson.title}`, short: 'Finish the video', meta: `${left} min left`, href: lessonHref, action: 'Resume' }
    }
    return { ...base, kind: 'video', label: `Video · ${lesson.title}`, short: 'Watch the video', meta: formatClock(lesson.video.durationSec), href: lessonHref, action: 'Watch' }
  }

  if (lesson.practice) {
    const top = practiceBest(sets)
    const retry = sets.length > 0
    return {
      ...base,
      kind: 'practice',
      label: `Practice · ${lesson.title}`,
      short: 'Practice',
      meta: retry && top !== null ? `Best ${top}% · aim for ${PRACTICE_PASS_PCT}% on a new set` : practiceMeta(lesson),
      href: paths.practice(lesson.id),
      action: retry ? 'Try again' : 'Start',
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Unit test, exam, challenge
// ---------------------------------------------------------------------------

/** True when the unit's test needs nothing more: a timed attempt at Level 3 (70 %) or better, or two finished attempts. */
export function isUnitTestDone(s: ProgressState, unit: Unit): boolean {
  if (finishedUnitTests(s, unit).length >= UNIT_TEST_MAX_ATTEMPTS) return true
  const best = unitTestBest(s, unit)
  return best !== null && best.pct >= UNIT_TEST_PASS_PCT
}

function unitTestStep(s: ProgressState, unit: Unit): NextStep {
  const label = `Unit ${unit.number} test`
  const best = unitTestBest(s, unit)
  const base = { kind: 'unit-test' as const, label, short: label, href: paths.unitTest(unit.id), unitId: unit.id }
  if (best) return { ...base, meta: `Best ${best.pct}% · aim for ${UNIT_TEST_PASS_PCT}% (Level 3) with new questions`, action: 'Retake' }
  return { ...base, meta: assessmentMeta(unitTestInfo(unit)), action: 'Start' }
}

function examStep(course: Course): NextStep {
  return { kind: 'exam', label: 'Course exam', short: 'Course exam', meta: `${assessmentMeta(examInfo(course))} · timed`, href: paths.exam(course.id), action: 'Start' }
}

function challengeStep(s: ProgressState, course: Course, now: number): NextStep {
  return {
    kind: 'challenge',
    label: 'Mastery challenge',
    short: 'Mastery challenge',
    meta: `${CHALLENGE_QUESTIONS} questions · ${challengeMinutesLabel(s, course, now)}`,
    href: paths.challenge(course.id),
    action: 'Start',
  }
}

function challengeAvailable(s: ProgressState, course: Course, now: number): boolean {
  const c = challengeInfo(s, course, now)
  return c.unlocked && !c.doneToday
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

/**
 * True once something real has happened in this course: a video watched or
 * an answer checked. A session with no answers yet (a practice page that was
 * only opened, a test whose Start was pressed) doesn't count (PARITY_PLAN §2.3).
 */
export function hasCourseActivity(s: ProgressState, course: Course): boolean {
  const lessonIds = new Set(course.units.flatMap((u) => u.lessons.map((l) => l.id)))
  const scopeIds = new Set([course.id, ...course.units.map((u) => u.id), ...lessonIds])
  return (
    Object.keys(s.videos).some((id) => lessonIds.has(id)) ||
    s.attempts.some((a) => lessonIds.has(a.lessonId)) ||
    s.sessions.some(
      (x) => x.attemptIds.length > 0 && ((x.lessonId !== null && lessonIds.has(x.lessonId)) || (x.scope !== undefined && scopeIds.has(x.scope.id))),
    )
  )
}

// ---------------------------------------------------------------------------
// Contract
// ---------------------------------------------------------------------------

export function nextStep(s: ProgressState, course: Course, from?: { lessonId?: string; unitId?: string }, opts: NextStepOptions = {}): NextStep | null {
  const units = unitsWithReadyLessons(course)
  if (units.length === 0) return null
  if (!hasCourseActivity(s, course)) return null

  const now = opts.now ?? Date.now()
  if (opts.challenge && challengeAvailable(s, course, now) && dueSkills(s, now).length > 0) return challengeStep(s, course, now)

  // Where to start walking.
  let startUnit = 0
  let startLesson = -1
  const locate = (lessonId: string): boolean => {
    for (let u = 0; u < units.length; u++) {
      const i = readyLessonsOf(units[u]).findIndex((l) => l.id === lessonId)
      if (i >= 0) {
        startUnit = u
        startLesson = i
        return true
      }
    }
    return false
  }
  const mostRecent = (lessons: readonly Lesson[], unfinishedOnly: boolean): Lesson | null => {
    let pick: Lesson | null = null
    let at = 0
    for (const l of lessons) {
      if (unfinishedOnly && isLessonDone(s, l)) continue
      const t = lessonTouchedAt(s, l.id)
      if (t > at) {
        pick = l
        at = t
      }
    }
    return pick
  }

  const explicit = Boolean(from?.lessonId && locate(from.lessonId))
  if (!explicit) {
    const u = from?.unitId ? units.findIndex((x) => x.id === from.unitId) : -1
    if (u >= 0) {
      startUnit = u
      const lessons = readyLessonsOf(units[u])
      const recent = mostRecent(lessons, true)
      startLesson = recent ? lessons.indexOf(recent) : 0
    } else {
      const all = units.flatMap((x) => readyLessonsOf(x))
      const recent = mostRecent(all, true) ?? mostRecent(all, false)
      if (!(recent && locate(recent.id))) startLesson = 0
    }
  }

  for (let k = 0; k < units.length; k++) {
    const unit = units[(startUnit + k) % units.length]
    const lessons = readyLessonsOf(unit)
    const order = k === 0 && startLesson > 0 ? [...lessons.slice(startLesson), ...lessons.slice(0, startLesson)] : lessons
    for (const lesson of order) {
      // the lesson the learner is on (lesson page) gets its own steps even before they've touched it
      const step = lessonStep(s, course, unit, lesson, explicit && k === 0 && lesson === lessons[startLesson])
      if (step) return step
    }
    if (!isUnitTestDone(s, unit)) return unitTestStep(s, unit)
  }

  if (finishedExams(s, course).length === 0) return examStep(course)
  if (challengeAvailable(s, course, now)) return challengeStep(s, course, now)
  return null
}
