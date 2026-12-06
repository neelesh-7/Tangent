/**
 * Pure read-only helpers over ProgressState (contract). Owned by the progress builder.
 */
import type { Course, Lesson } from '../../content/types'
import type { AchievementCategory } from '../../engine/types'
// a session's time as Practice history says it: one formatter for both lists ("32 s", never "1 min")
import { formatDuration } from '../../components/progress/format'
import { addDays, dayKey, startOfDay } from './dates'
import { isLevelUp, isScheduled, levelRank, lowestLevel } from './mastery'
import type { Attempt, MasteryLevel, ProgressState, SessionRecord, VideoProgress } from './types'
import { videoDayShares, videoDays } from './videoDays'
import { VIDEO_COMPLETE_RATIO, playedReachSec } from './videoRule'

export interface LessonStatus {
  videoPct: number // 0..100
  videoCompleted: boolean
  practiceBest: number | null // best % on a finished lesson practice set (skill practice not included)
  /** a lesson practice set has at least one answer, finished or not (skill practice not included) */
  practiceStarted: boolean
  /** the engine's own record (never shown): above Not started once any question on the lesson was answered, in any mode */
  level: MasteryLevel
}

/** Whole-number percentage, 0 when there is nothing to count. */
export function percent(count: number, total: number): number {
  return total > 0 ? Math.round((count / total) * 100) : 0
}

/** The highest percent a video short of the rule's share can read (89). */
const SHORT_OF_WATCHED_PCT = Math.round(VIDEO_COMPLETE_RATIO * 100) - 1

/**
 * How much of a video not yet counted as watched has really been played (the measure the rule uses,
 * videoRule.ts playedReachSec), as a whole percent: under the rule's 90 % while short of it, and never
 * 100 %, which only a watched video reads.
 */
function watchedPct(v: Pick<VideoProgress, 'maxWatchedSec' | 'watchedSec'>, durationSec: number): number {
  if (!(durationSec > 0)) return 0
  const share = playedReachSec(v) / durationSec
  return Math.min(Math.round(share * 100), share >= VIDEO_COMPLETE_RATIO ? 99 : SHORT_OF_WATCHED_PCT)
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/**
 * Score of a finished session as a whole percentage, or null if it had no
 * questions. Tests with Ontario-style marks score by marks (a [3] question
 * counts three times a [1]); everything else by questions right. A practice
 * set whose one miss was redeemed by the bonus question counts as perfect,
 * the same as the end-of-set summary shows; a missed bonus question leaves the
 * score as it was, since its answer isn't one of the set's (store.ts
 * BONUS_APART_PREFIX: sets saved before that are read that way too).
 */
export function sessionScorePct(session: SessionRecord): number | null {
  if (session.marks && session.marks.possible > 0) return Math.round((session.marks.earned / session.marks.possible) * 100)
  if (session.total <= 0) return null
  if (session.mode === 'practice' && session.bonusRedeemed === true) return 100
  return Math.round((session.correct / session.total) * 100)
}

/** Ontario achievement level (Growing Success): below 50 % R, 50–59 1, 60–69 2, 70–79 3, 80–100 4. */
export type OntarioLevel = 'R' | '1' | '2' | '3' | '4'

/** Level for a percentage, judged on the whole-number percentage the student is shown. */
export function ontarioLevel(pct: number): OntarioLevel {
  const p = Math.round(pct)
  if (p >= 80) return '4'
  if (p >= 70) return '3'
  if (p >= 60) return '2'
  if (p >= 50) return '1'
  return 'R'
}

/** Achievement-chart categories in the order Ontario tests list them. */
export const CATEGORY_ORDER: readonly AchievementCategory[] = ['KU', 'APP', 'TH', 'COM']

export interface MarksLine {
  earned: number
  possible: number
  pct: number
  level: OntarioLevel
}

export interface QuizResult extends MarksLine {
  /** true when scored by marks; false for quizzes saved before marks existed (1 mark per question) */
  byMarks: boolean
  categories: ({ category: AchievementCategory } & MarksLine)[]
  /** exam: marks per part, in the order they were saved */
  parts: ({ partId: string } & MarksLine)[]
}

const marksLine = (earned: number, possible: number): MarksLine => {
  const pct = possible > 0 ? Math.round((earned / possible) * 100) : 0
  return { earned, possible, pct, level: ontarioLevel(pct) }
}

/**
 * Marks, % and Ontario level for a finished unit test, exam or (old) quiz,
 * with the per-category and per-part breakdowns when known. Null if it had
 * no questions.
 */
export function quizResult(session: SessionRecord): QuizResult | null {
  const m = session.marks
  if (m && m.possible > 0) {
    const categories = CATEGORY_ORDER.flatMap((category) => {
      const c = m.byCategory[category]
      return c && c.possible > 0 ? [{ category, ...marksLine(c.earned, c.possible) }] : []
    })
    const parts = Object.entries(m.byPart ?? {}).flatMap(([partId, c]) => (c.possible > 0 ? [{ partId, ...marksLine(c.earned, c.possible) }] : []))
    return { ...marksLine(m.earned, m.possible), byMarks: true, categories, parts }
  }
  if (session.total <= 0) return null
  return { ...marksLine(session.correct, session.total), byMarks: false, categories: [], parts: [] }
}

/** The same result shape applies to unit tests and the exam. */
export const assessmentResult = quizResult

function bestScore(sessions: readonly SessionRecord[]): number | null {
  let best: number | null = null
  for (const x of sessions) {
    const pct = sessionScorePct(x)
    if (pct !== null && (best === null || pct > best)) best = pct
  }
  return best
}

const newestFirst = (a: SessionRecord, b: SessionRecord) => b.startedAt - a.startedAt || (a.id < b.id ? 1 : -1)

/** "forgot-chain-rule" → "Forgot chain rule" (used when no label was stored). */
export function humanizeId(id: string): string {
  const words = id.replace(/[-_.]+/g, ' ').trim()
  return words ? words[0].toUpperCase() + words.slice(1) : id
}

/** Latest stored label for each misconception id seen in the attempts. */
export function misconceptionLabels(s: ProgressState): Map<string, string> {
  const labels = new Map<string, string>()
  for (const a of s.attempts) {
    for (const p of a.parts) if (p.misconceptionId && p.misconceptionLabel) labels.set(p.misconceptionId, p.misconceptionLabel)
  }
  return labels
}

/** Last time anything happened in each lesson (attempts, sessions, video). */
export function lessonTouchTimes(s: ProgressState): Map<string, number> {
  const out = new Map<string, number>()
  const bump = (id: string | null, t: number) => {
    if (id && t > (out.get(id) ?? 0)) out.set(id, t)
  }
  for (const a of s.attempts) bump(a.lessonId, a.ts)
  for (const x of s.sessions) bump(x.lessonId, x.finishedAt ?? x.startedAt)
  for (const v of Object.values(s.videos)) bump(v.lessonId, v.updatedAt)
  return out
}

// ---------------------------------------------------------------------------
// Contract
// ---------------------------------------------------------------------------

export function skillLevel(s: ProgressState, skillId: string): MasteryLevel {
  return s.skills[skillId]?.level ?? 'not-started'
}

export function lessonStatus(s: ProgressState, lesson: Lesson): LessonStatus {
  const video = s.videos[lesson.id]
  const duration = video && video.durationSec > 0 ? video.durationSec : (lesson.video?.durationSec ?? 0)
  const videoCompleted = video?.completed ?? false
  const videoPct = videoCompleted ? 100 : video ? watchedPct(video, duration) : 0

  // lesson practice sets, finished or left part-way (one only opened has no answers and doesn't count)
  const sets = s.sessions.filter((x) => x.lessonId === lesson.id && x.mode === 'practice' && x.scope?.kind !== 'skill')
  const levels = lesson.skills.map((id) => skillLevel(s, id))

  return {
    videoPct,
    videoCompleted,
    practiceBest: bestScore(sets.filter((x) => x.finishedAt !== null)),
    practiceStarted: sets.some((x) => x.finishedAt !== null || x.attemptIds.length > 0),
    level: lowestLevel(levels),
  }
}

/** Wrong attempts, newest first. */
export function mistakes(s: ProgressState, filter?: { lessonId?: string; skillId?: string; limit?: number }): Attempt[] {
  const limit = filter?.limit ?? Infinity
  const out: Attempt[] = []
  for (let i = s.attempts.length - 1; i >= 0 && out.length < limit; i--) {
    const a = s.attempts[i]
    if (a.correct) continue
    if (filter?.lessonId && a.lessonId !== filter.lessonId) continue
    if (filter?.skillId && a.skillId !== filter.skillId) continue
    out.push(a)
  }
  // attempts are stored oldest-first, but be robust to hand-edited/merged input
  return out.sort((a, b) => b.ts - a.ts)
}

/** Sessions for a lesson (optionally one mode), newest first. Includes unfinished ones. */
export function sessionsFor(s: ProgressState, lessonId: string, mode?: SessionRecord['mode']): SessionRecord[] {
  return s.sessions.filter((x) => x.lessonId === lessonId && (mode === undefined || x.mode === mode)).sort(newestFirst)
}

/** Finished sessions across all lessons (optionally one mode), newest first. */
export function finishedSessions(s: ProgressState, mode?: SessionRecord['mode']): SessionRecord[] {
  return s.sessions.filter((x) => x.finishedAt !== null && (mode === undefined || x.mode === mode)).sort(newestFirst)
}

/**
 * A lesson is complete when every part it has is done: video watched (most of it really played,
 * videoRule.ts) and a practice set finished (lesson quizzes were removed). A lesson with
 * neither counts as complete once all its skills are at least proficient.
 */
export function isLessonComplete(s: ProgressState, lesson: Lesson): boolean {
  const checks: boolean[] = []
  if (lesson.video) checks.push(s.videos[lesson.id]?.completed ?? false)
  if (lesson.practice) {
    checks.push(s.sessions.some((x) => x.lessonId === lesson.id && x.mode === 'practice' && x.scope?.kind !== 'skill' && x.finishedAt !== null))
  }
  if (checks.length === 0) return lesson.skills.length > 0 && lesson.skills.every((id) => levelRank(skillLevel(s, id)) >= levelRank('proficient'))
  return checks.every(Boolean)
}

/** The lesson to suggest on "Continue learning". */
export function continueLesson(s: ProgressState, course: Course): Lesson | null {
  const ready = course.units.flatMap((u) => u.lessons).filter((l) => l.status === 'ready')
  if (ready.length === 0) return null
  const touched = lessonTouchTimes(s)
  let recent: Lesson | null = null
  let recentAt = 0
  for (const l of ready) {
    const t = touched.get(l.id) ?? 0
    if (t > recentAt) {
      recent = l
      recentAt = t
    }
  }
  if (recent && !isLessonComplete(s, recent)) return recent
  return ready.find((l) => !isLessonComplete(s, l)) ?? null
}

export interface DayActivity {
  /** questions answered; one left blank wasn't answered (the same rule as `totals`) */
  questions: number
  /** questions left blank: "Show me how" before answering, or a timed test ran out */
  blank: number
  /** lessons whose video was played that day */
  videos: number
}

/**
 * Activity per local day. A day with any of the three is an active day (the calendar and the
 * streak); only `questions` counts as answered. A video counts on every day it was played
 * (videoDays.ts), not only its latest.
 */
export function dailyActivity(s: ProgressState): Map<string, DayActivity> {
  const out = new Map<string, DayActivity>()
  const entry = (key: string) => {
    let e = out.get(key)
    if (!e) {
      e = { questions: 0, blank: 0, videos: 0 }
      out.set(key, e)
    }
    return e
  }
  for (const a of s.attempts) {
    const e = entry(dayKey(a.ts))
    if (isBlankAttempt(a)) e.blank += 1
    else e.questions += 1
  }
  for (const v of Object.values(s.videos)) {
    for (const [key, d] of Object.entries(videoDays(v))) if (d.sec > 0) entry(key).videos += 1
  }
  return out
}

function streakDays(s: ProgressState, now: number): number {
  const active = dailyActivity(s)
  let day = startOfDay(now)
  if (!active.has(dayKey(day.getTime()))) day = addDays(day, -1)
  let streak = 0
  while (active.has(dayKey(day.getTime()))) {
    streak += 1
    day = addDays(day, -1)
  }
  return streak
}

/** Every part left blank: a timed test ran out, or "Show me how" before answering. */
export function isBlankAttempt(a: Attempt): boolean {
  return a.parts.length > 0 && a.parts.every((p) => p.generic === 'blank' || (!p.correct && p.response === null))
}

export function totals(s: ProgressState): { questions: number; correct: number; minutesWatched: number; minutesPracticed: number; streakDays: number } {
  let questions = 0
  let correct = 0
  for (const sk of Object.values(s.skills)) {
    questions += sk.total
    correct += sk.correct
  }
  // "questions answered": a question left blank wasn't answered (skill totals count it as a miss)
  for (const a of s.attempts) if (isBlankAttempt(a)) questions -= 1
  questions = Math.max(0, questions)
  const watchedSec = Object.values(s.videos).reduce((n, v) => n + v.watchedSec, 0)
  const practicedSec = s.attempts.reduce((n, a) => n + a.timeSec, 0)
  return {
    questions,
    correct,
    minutesWatched: Math.round(watchedSec / 60),
    minutesPracticed: Math.round(practicedSec / 60),
    streakDays: streakDays(s, Date.now()),
  }
}

/** True once the learner has done anything at all. */
export function hasActivity(s: ProgressState): boolean {
  return s.attempts.length > 0 || s.sessions.some((x) => x.finishedAt !== null) || Object.keys(s.videos).length > 0
}

/**
 * The earliest moment the progress records anything (an answer, a set started, a day a video was
 * played), or null for a new learner. Old answers folded into the baseline are gone, but the fold's
 * time is after them, so it still bounds the start. With the first visits (this browser's,
 * preferences.ts, and the synced `firstVisit`), where the Days active calendar begins.
 */
export function firstActivityAt(s: ProgressState): number | null {
  let first = Number.POSITIVE_INFINITY
  for (const a of s.attempts) if (a.ts > 0 && a.ts < first) first = a.ts
  for (const x of s.sessions) if (x.startedAt > 0 && x.startedAt < first) first = x.startedAt
  for (const v of Object.values(s.videos)) {
    for (const d of Object.values(videoDays(v))) if (d.sec > 0 && d.at > 0 && d.at < first) first = d.at
  }
  if (s.baseline && s.baseline.at > 0 && s.baseline.at < first) first = s.baseline.at
  return Number.isFinite(first) ? first : null
}

/** True if the learner has touched any lesson in the course. */
export function courseStarted(s: ProgressState, course: Course): boolean {
  const touched = lessonTouchTimes(s)
  return course.units.some((u) => u.lessons.some((l) => touched.has(l.id) || l.skills.some((id) => skillLevel(s, id) !== 'not-started')))
}

export interface ScheduledReview {
  skillId: string
  /** lesson of the skill's latest attempt (null if none is stored any more) */
  lessonId: string | null
  /** ms epoch the review is (or was) due */
  dueAt: number
  /** 1, 2 or 3 (about 1 day, 1 week, 3 weeks after the last success) */
  stage: number
}

function scheduledReviews(s: ProgressState): ScheduledReview[] {
  const lessonOf = new Map<string, string>()
  for (const a of s.attempts) if (a.lessonId) lessonOf.set(a.skillId, a.lessonId)
  const out: ScheduledReview[] = []
  for (const k of Object.values(s.skills)) {
    if (isScheduled(k)) out.push({ skillId: k.skillId, lessonId: lessonOf.get(k.skillId) ?? null, dueAt: k.nextReviewAt, stage: k.reviewStage })
  }
  return out.sort((a, b) => a.dueAt - b.dueAt || (a.skillId < b.skillId ? -1 : a.skillId > b.skillId ? 1 : 0))
}

/**
 * CONTRACT (implemented by the progress builder): skills due for spaced
 * review at `now`, most overdue first. A skill is due when nextReviewAt <= now.
 */
export function dueSkills(s: ProgressState, now: number = Date.now()): { skillId: string; lessonId: string | null; dueSince: number }[] {
  return scheduledReviews(s)
    .filter((r) => r.dueAt <= now)
    .map((r) => ({ skillId: r.skillId, lessonId: r.lessonId, dueSince: r.dueAt }))
}

/** Scheduled reviews that aren't due yet at `now`, soonest first. */
export function upcomingReviews(s: ProgressState, now: number = Date.now()): ScheduledReview[] {
  return scheduledReviews(s).filter((r) => r.dueAt > now)
}

// ---------------------------------------------------------------------------
// CONTRACT additions (WP4): the weekly streak and the activity log
// ---------------------------------------------------------------------------

/**
 * Whether a level change counts as up, down or the same. Not started →
 * Attempted is "the same": answering (even wrongly) moves a skill to
 * Attempted, which earns nothing, so it shouldn't read as progress.
 */
export function changeDirection(before: MasteryLevel, after: MasteryLevel): 'up' | 'down' | 'same' {
  if (isLevelUp(before, after)) return 'up'
  return isLevelUp(after, before) ? 'down' : 'same'
}

// ---------------------------------------------------------------------------
// Weekly streak (Monday 00:00 to Sunday 23:59:59, device's local time)
// ---------------------------------------------------------------------------

/** Local Monday 00:00 (ms) of the week containing `ts`. DST-safe. */
export function weekStart(ts: number): number {
  const d = startOfDay(ts)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

/** The week start `n` weeks after (or before) a week start. DST-safe (calendar days, not 7 × 24 h). */
export function shiftWeeks(weekStartMs: number, n: number): number {
  const d = new Date(weekStartMs)
  d.setDate(d.getDate() + 7 * n)
  return d.getTime()
}

/**
 * When the learner finished something that counts for the weekly streak: a practice set, a review
 * set, a unit test or the exam (old saved lesson quizzes and mixed sets count as the sets and tests
 * they were). Opening a page records nothing; a set left part-way doesn't count. Plus the moments
 * kept with folded-away history (`baseline.ups`: the ends of finished sessions), in case the oldest
 * sessions themselves were dropped.
 */
export function streakMoments(s: ProgressState): number[] {
  const out: number[] = []
  for (const x of s.sessions) if (x.finishedAt !== null && x.attemptIds.length > 0) out.push(x.finishedAt)
  for (const t of s.baseline?.ups ?? []) out.push(t)
  return out
}

export interface WeeklyStreak {
  /** consecutive counted weeks up to this week (or last week, while this one isn't done yet) */
  weeks: number
  /** longest run ever; 0 until the first counted week (show nothing until then) */
  best: number
  thisWeekDone: boolean
  /** last ms of this week: Sunday 23:59:59.999 local */
  weekEndsAt: number
}

/**
 * A week counts when the learner finished at least one practice set, review set, unit test or the
 * exam in it (`streakMoments`; a video alone doesn't count). The current week never breaks the
 * streak before it ends. Quiet by design: `best === 0` means show nothing.
 */
export function weeklyStreak(s: ProgressState, now: number = Date.now()): WeeklyStreak {
  const cur = weekStart(now)
  const next = shiftWeeks(cur, 1)
  const weeks = new Set<number>()
  for (const t of streakMoments(s)) if (t < next) weeks.add(weekStart(t))

  const thisWeekDone = weeks.has(cur)
  let streak = 0
  for (let w = thisWeekDone ? cur : shiftWeeks(cur, -1); weeks.has(w); w = shiftWeeks(w, -1)) streak += 1

  let best = 0
  let run = 0
  let prev = Number.NaN
  for (const w of [...weeks].sort((a, b) => a - b)) {
    run = Number.isFinite(prev) && w === shiftWeeks(prev, 1) ? run + 1 : 1
    best = Math.max(best, run)
    prev = w
  }
  return { weeks: streak, best, thisWeekDone, weekEndsAt: next - 1 }
}

// ---------------------------------------------------------------------------
// Activity log
// ---------------------------------------------------------------------------

/**
 * 'quiz' rows are lesson quizzes saved before quizzes were removed ("Lesson quiz (old)"). Sets saved
 * by the removed mastery challenge have no row (their answers still count everywhere else).
 */
export type ActivityType = 'video' | 'practice' | 'review' | 'unit-test' | 'exam' | 'quiz'

export const ACTIVITY_TYPES: readonly ActivityType[] = ['practice', 'review', 'unit-test', 'exam', 'video', 'quiz']

export interface ActivityRow {
  /** stable key: the session id, or "video:<lessonId>:<YYYY-MM-DD>" (one row per day a video was played) */
  id: string
  ts: number
  type: ActivityType
  title: string
  href?: string
  /** one line, e.g. "9/11 · 14 min" or "1/8 · 32 s" ('' for an earlier day of a video) */
  detail: string
  sessionId?: string
  lessonId?: string | null
  scope?: SessionRecord['scope']
  variant?: SessionRecord['variant']
  /** time spent: answering (sessions) or real playback (videos) */
  seconds: number
  /** false for a practice set left part-way (its answers still count) */
  finished: boolean
  score?: { correct: number; total: number; pct: number | null; marks?: { earned: number; possible: number }; level?: OntarioLevel }
}

/** Display names for ids (the UI passes content lookups; ids are humanized otherwise). */
export interface ActivityNames {
  lesson?: (lessonId: string) => string
  unit?: (unitId: string) => string
  course?: (courseId: string) => string
  /** the course exam's own name ("Calculus Final Exam", EXAM_NAME in components/assessment/copy.ts) */
  exam?: (courseId: string | null) => string
  href?: (row: ActivityRow) => string | undefined
}

export interface ActivityFilter {
  /** inclusive ms bounds */
  from?: number
  to?: number
  /** omit (or pass []) for every type */
  types?: readonly ActivityType[]
}

const lastSegment = (id: string) => humanizeId(id.split('.').pop() ?? id)

/** Activity type of a session (null for a removed mode, or one saved by a newer app version). */
const SESSION_ACTIVITY: readonly string[] = ['practice', 'review', 'unit-test', 'exam', 'quiz']

export function activityTypeOf(session: Pick<SessionRecord, 'mode'>): ActivityType | null {
  return SESSION_ACTIVITY.includes(session.mode) ? (session.mode as ActivityType) : null
}

/** "Practice · The Power Rule", "Unit test · Derivatives", "Calculus Final Exam", "Lesson quiz (old) · …". */
export function sessionTitle(x: SessionRecord, names: ActivityNames = {}): string {
  const lesson = x.lessonId ? (names.lesson?.(x.lessonId) ?? lastSegment(x.lessonId)) : null
  const scopeName = (kind: 'unit' | 'course', fallback: string) => {
    if (!x.scope || x.scope.kind !== kind) return fallback
    const fn = kind === 'unit' ? names.unit : names.course
    return fn?.(x.scope.id) ?? lastSegment(x.scope.id)
  }
  switch (x.mode) {
    case 'practice':
      // a short set saved by the removed per-topic practice reads as practice on its lesson
      return `Practice · ${lesson ?? 'Mixed'}`
    case 'review':
      return `Review · ${lesson ?? 'Mixed'}`
    case 'unit-test':
      return `Unit test${x.variant === 'untimed' ? ' (untimed)' : ''} · ${scopeName('unit', lesson ?? 'Unit')}`
    case 'exam':
      // the exam's own name from the UI (owner, Nov 28); without one, the course it covered
      return names.exam?.(x.scope?.kind === 'course' ? x.scope.id : null) ?? `Final exam · ${scopeName('course', 'Course')}`
    case 'challenge':
      // saved by the removed mastery challenge: a mixed set of questions
      return 'Mixed practice'
    case 'quiz':
      return `Lesson quiz (old) · ${lesson ?? 'Lesson'}`
    default:
      return humanizeId(x.mode)
  }
}

/**
 * For each session, the seconds of the answers saved with it (their session id) but not as its own
 * answers: a practice set's bonus question (store.ts recordAttempt). Sessions without one are left out.
 */
function bonusSecondsBySession(s: Pick<ProgressState, 'attempts' | 'sessions'>): Map<string, number> {
  const listed = new Set(s.sessions.flatMap((x) => x.attemptIds))
  const out = new Map<string, number>()
  for (const a of s.attempts) if (!listed.has(a.id)) out.set(a.sessionId, (out.get(a.sessionId) ?? 0) + a.timeSec)
  return out
}

/**
 * Each session's answer time (seconds, by session id): its own answers' and its bonus question's, as
 * the end-of-set summary and the activity log count it. No clock time (sessionSeconds adds that).
 * My progress's Practice history reads it through components/progress/practiceTime.ts.
 */
export function answerSecondsBySession(s: Pick<ProgressState, 'attempts' | 'sessions'>): Map<string, number> {
  const timeById = new Map(s.attempts.map((a) => [a.id, a.timeSec]))
  const bonus = bonusSecondsBySession(s)
  return new Map(s.sessions.map((x) => [x.id, x.attemptIds.reduce((n, id) => n + (timeById.get(id) ?? 0), bonus.get(x.id) ?? 0)]))
}

/**
 * Seconds spent on a session: its answers' time, else the clock time (capped at the limit).
 * `extraSec`: answers saved with the session but not as its own, a practice set's bonus question
 * (store.ts recordAttempt), which the end-of-set summary counts in the set's time.
 */
export function sessionSeconds(x: SessionRecord, attemptsById: ReadonlyMap<string, Attempt>, extraSec = 0): number {
  let sec = extraSec
  for (const id of x.attemptIds) sec += attemptsById.get(id)?.timeSec ?? 0
  if (sec > 0 || x.finishedAt === null) return sec
  const used = Math.max(0, (x.finishedAt - x.startedAt) / 1000)
  return x.timeLimitSec ? Math.min(used, x.timeLimitSec) : used
}

/** "14 min", "< 1 min", "1 h 5 min". */
export function minutesLabel(seconds: number): string {
  const min = Math.round(seconds / 60)
  if (min < 1) return '< 1 min'
  if (min < 60) return `${min} min`
  const rest = min % 60
  return rest ? `${Math.floor(min / 60)} h ${rest} min` : `${Math.floor(min / 60)} h`
}

/**
 * What the learner actually did, newest first: every session with at least
 * one checked answer (opening a page logs nothing), and, for every lesson
 * video with at least a minute of real playback, one row for each day it was
 * played on (videoDays.ts), with that day's time. The latest day's row says how
 * far the video got; an earlier day's row has no detail.
 */
export function activityLog(s: ProgressState, f: ActivityFilter = {}, names: ActivityNames = {}): ActivityRow[] {
  const types = f.types && f.types.length > 0 ? new Set(f.types) : null
  const inRange = (ts: number) => (f.from === undefined || ts >= f.from) && (f.to === undefined || ts <= f.to)
  const byId = new Map(s.attempts.map((a) => [a.id, a]))
  const rows: ActivityRow[] = []
  // a practice set's bonus answer is saved with the set but not as one of its answers: its time still counts
  const extraSec = bonusSecondsBySession(s)

  for (const x of s.sessions) {
    const type = activityTypeOf(x)
    if (!type || (types && !types.has(type))) continue
    // a session with no answers was only opened; one whose answers were folded away (old history) still counts
    if (x.attemptIds.length === 0) continue
    const own = x.attemptIds.map((id) => byId.get(id)).filter((a): a is Attempt => a !== undefined)
    const finished = x.finishedAt !== null
    const ts = x.finishedAt ?? own.reduce((t, a) => Math.max(t, a.ts), x.startedAt)
    if (!inRange(ts)) continue

    const seconds = sessionSeconds(x, byId, extraSec.get(x.id))
    // a set left part-way is scored on what was answered, not on the planned length
    const answered = finished ? x : { ...x, total: x.attemptIds.length, correct: Math.min(x.correct, x.attemptIds.length) }
    const pct = sessionScorePct(answered)
    const score: NonNullable<ActivityRow['score']> = { correct: answered.correct, total: answered.total, pct }
    if (x.marks && x.marks.possible > 0) {
      score.marks = { earned: x.marks.earned, possible: x.marks.possible }
      if (pct !== null) score.level = ontarioLevel(pct)
    }
    const row: ActivityRow = {
      id: x.id,
      ts,
      type,
      title: sessionTitle(x, names),
      detail: '',
      sessionId: x.id,
      lessonId: x.lessonId,
      seconds,
      finished,
      score,
    }
    if (x.scope) row.scope = x.scope
    if (x.variant) row.variant = x.variant

    const bits: string[] = []
    if (!finished) bits.push('Not finished')
    if (score.marks) bits.push(`${score.marks.earned}/${score.marks.possible} marks${score.level ? ` · Level ${score.level}` : ''}`)
    else bits.push(`${score.correct}/${score.total}`)
    bits.push(formatDuration(seconds))
    row.detail = bits.join(' · ')
    const href = names.href?.(row)
    if (href) row.href = href
    rows.push(row)
  }

  if (!types || types.has('video')) {
    for (const v of Object.values(s.videos)) {
      if (v.watchedSec < 60) continue
      // each day's own seconds: a running total kept from before Dec 2026 counts no earlier day again
      const days = videoDayShares(videoDays(v)).filter(([, d]) => d.sec > 0 && d.at > 0)
      const lastDay = days.at(-1)?.[0]
      const lesson = names.lesson?.(v.lessonId) ?? lastSegment(v.lessonId)
      const pct = v.completed ? 100 : v.durationSec > 0 ? watchedPct(v, v.durationSec) : null
      for (const [key, d, sec] of days) {
        if (!inRange(d.at)) continue
        const latest = key === lastDay
        const row: ActivityRow = {
          id: `video:${v.lessonId}:${key}`,
          ts: d.at,
          type: 'video',
          title: `Watched ${minutesLabel(sec)} of ${lesson}`,
          // how far the video got is known for now only: the latest day says it
          detail: !latest ? '' : v.completed ? 'Video finished' : pct !== null ? `${pct}% of the video` : 'Video',
          lessonId: v.lessonId,
          seconds: sec,
          finished: latest && v.completed,
        }
        const href = names.href?.(row)
        if (href) row.href = href
        rows.push(row)
      }
    }
  }

  return rows.sort((a, b) => b.ts - a.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** Totals for an activity range: answering time (practice, review, tests) and everything incl. video. */
export function activityTotals(rows: readonly ActivityRow[]): { practiceSec: number; totalSec: number } {
  let practiceSec = 0
  let totalSec = 0
  for (const r of rows) {
    totalSec += r.seconds
    if (r.type !== 'video') practiceSec += r.seconds
  }
  return { practiceSec, totalSec }
}

/** Finished unit tests, exams and old lesson quizzes, newest first (sets of the removed mastery challenge are left out). */
export function assessmentHistory(s: ProgressState): SessionRecord[] {
  return s.sessions.filter((x) => x.finishedAt !== null && (x.mode === 'unit-test' || x.mode === 'exam' || x.mode === 'quiz')).sort(newestFirst)
}

/** Finished practice and review sets, newest first. */
export function practiceHistory(s: ProgressState): SessionRecord[] {
  return s.sessions.filter((x) => x.finishedAt !== null && (x.mode === 'practice' || x.mode === 'review')).sort(newestFirst)
}
