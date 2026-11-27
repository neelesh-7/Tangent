/**
 * Pure read-only helpers over ProgressState (contract). Owned by the progress builder.
 */
import type { Course, Lesson, Unit } from '../../content/types'
import type { AchievementCategory } from '../../engine/types'
import { addDays, dayKey, startOfDay } from './dates'
import { MASTERY_LEVELS, averagePoints, isLevelUp, isScheduled, levelRank, lowestLevel, replayProgress, type Replay, type SessionLevelChange } from './mastery'
import type { Attempt, MasteryLevel, ProgressState, SessionRecord } from './types'

export interface LessonStatus {
  videoPct: number // 0..100
  videoCompleted: boolean
  practiceBest: number | null // best % on a finished lesson practice set (skill practice not included)
  /** a lesson practice set has at least one answer, finished or not (skill practice not included) */
  practiceStarted: boolean
  level: MasteryLevel // lowest level across the lesson's skills (Khan-style)
  points: number // 0..100 average mastery points across the lesson's skills (for progress rings)
  /** skills at Proficient or higher, of `totalSkills` (the mastery % everywhere) */
  proficientOrHigher: number
  totalSkills: number
  /** 0..100: proficientOrHigher / totalSkills */
  pct: number
}

export interface MasterySummary {
  /** 0..100: skills at Proficient or higher / all skills in ready lessons ("X of Y skills Proficient or higher") */
  pct: number
  /** X in "X of Y skills Proficient or higher" */
  proficientOrHigher: number
  counts: Record<MasteryLevel, number>
  totalSkills: number
}

/** Whole-number percentage, 0 when there is nothing to count. */
export function percent(count: number, total: number): number {
  return total > 0 ? Math.round((count / total) * 100) : 0
}

const isProficientPlus = (level: MasteryLevel) => levelRank(level) >= levelRank('proficient')

export interface WeakSkill {
  skillId: string
  lessonId: string
  accuracy: number // 0..1 over recent attempts
  wrong: number
  topMisconceptions: { id: string; label: string; count: number }[]
}

/** How many of a skill's latest attempts count as "recent" for weak spots. */
export const RECENT_ATTEMPTS = 10
/** Recent accuracy below this makes a skill a weak spot (open misconceptions always do). */
export const WEAK_ACCURACY = 0.8

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/**
 * Score of a finished session as a whole percentage, or null if it had no
 * questions. Tests with Ontario-style marks score by marks (a [3] question
 * counts three times a [1]); everything else by questions right. A practice
 * set whose one miss was redeemed by the bonus question counts as perfect,
 * the same as the end-of-set summary shows.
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

function readySkillIds(lessons: readonly Lesson[]): string[] {
  const ids = new Set<string>()
  for (const l of lessons) if (l.status === 'ready') for (const id of l.skills) ids.add(id)
  return [...ids]
}

function summarize(s: ProgressState, skillIds: readonly string[]): MasterySummary {
  const counts = Object.fromEntries(MASTERY_LEVELS.map((l) => [l, 0])) as Record<MasteryLevel, number>
  for (const id of skillIds) counts[skillLevel(s, id)] += 1
  const proficientOrHigher = counts.proficient + counts.mastered
  return { pct: percent(proficientOrHigher, skillIds.length), proficientOrHigher, counts, totalSkills: skillIds.length }
}

/** Skills of the ready lessons in a course, unit or single lesson. */
export function scopeSkillIds(scope: Course | Unit | Lesson): string[] {
  if ('units' in scope) return readySkillIds(scope.units.flatMap((u) => u.lessons))
  if ('lessons' in scope) return readySkillIds(scope.lessons)
  return readySkillIds([scope])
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
  const videoPct = videoCompleted ? 100 : video && duration > 0 ? Math.min(100, Math.round((video.maxWatchedSec / duration) * 100)) : 0

  // lesson practice sets, finished or left part-way (one only opened has no answers and doesn't count)
  const sets = s.sessions.filter((x) => x.lessonId === lesson.id && x.mode === 'practice' && x.scope?.kind !== 'skill')
  const levels = lesson.skills.map((id) => skillLevel(s, id))
  const proficientOrHigher = levels.filter(isProficientPlus).length

  return {
    videoPct,
    videoCompleted,
    practiceBest: bestScore(sets.filter((x) => x.finishedAt !== null)),
    practiceStarted: sets.some((x) => x.finishedAt !== null || x.attemptIds.length > 0),
    level: lowestLevel(levels),
    points: Math.round(averagePoints(levels)),
    proficientOrHigher,
    totalSkills: levels.length,
    pct: percent(proficientOrHigher, levels.length),
  }
}

/** Mastery over the skills of the unit's ready lessons. */
export function unitMastery(s: ProgressState, unit: Unit): MasterySummary {
  return summarize(s, readySkillIds(unit.lessons))
}

/** Mastery over the skills of all ready lessons in the course. */
export function courseMastery(s: ProgressState, course: Course): MasterySummary {
  return summarize(s, readySkillIds(course.units.flatMap((u) => u.lessons)))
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

/**
 * Skills that need work: recent accuracy (last RECENT_ATTEMPTS answers) below
 * WEAK_ACCURACY, or any open misconception. Worst first.
 */
export function weakSkills(s: ProgressState, limit = 5): WeakSkill[] {
  const bySkill = new Map<string, Attempt[]>()
  for (const a of s.attempts) {
    const list = bySkill.get(a.skillId)
    if (list) list.push(a)
    else bySkill.set(a.skillId, [a])
  }
  const labels = misconceptionLabels(s)

  const scored: { weak: WeakSkill; score: number; lastSeen: number }[] = []
  for (const [skillId, list] of bySkill) {
    const recent = list.slice(-RECENT_ATTEMPTS)
    const accuracy = recent.filter((a) => a.correct).length / recent.length
    const sk = s.skills[skillId]
    const open = sk?.openMisconceptions ?? []
    if (accuracy >= WEAK_ACCURACY && open.length === 0) continue

    const counts: Record<string, number> = { ...(sk?.misconceptions ?? {}) }
    if (!sk) {
      for (const a of list) for (const p of a.parts) if (!p.correct && p.misconceptionId) counts[p.misconceptionId] = (counts[p.misconceptionId] ?? 0) + 1
    }
    const topMisconceptions = Object.entries(counts)
      .filter(([, n]) => n > 0)
      .sort(([a, na], [b, nb]) => Number(open.includes(b)) - Number(open.includes(a)) || nb - na || (a < b ? -1 : 1))
      .slice(0, 3)
      .map(([id, count]) => ({ id, label: labels.get(id) ?? humanizeId(id), count }))

    const last = list[list.length - 1]
    scored.push({
      weak: {
        skillId,
        lessonId: last.lessonId,
        accuracy,
        wrong: sk ? sk.total - sk.correct : list.filter((a) => !a.correct).length,
        topMisconceptions,
      },
      score: 1 - accuracy + 0.1 * open.length,
      lastSeen: last.ts,
    })
  }
  scored.sort((a, b) => b.score - a.score || b.lastSeen - a.lastSeen || (a.weak.skillId < b.weak.skillId ? -1 : 1))
  return scored.slice(0, Math.max(0, limit)).map((x) => x.weak)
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
 * A lesson is complete when every part it has is done: video watched (>= 90 %)
 * and a practice set finished (lesson quizzes were removed). A lesson with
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
  /** lessons whose video was watched */
  videos: number
}

/**
 * Activity per local day. A day with any of the three is an active day (the calendar and the
 * streak); only `questions` counts as answered.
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
  for (const v of Object.values(s.videos)) if (v.watchedSec > 0 && v.updatedAt > 0) entry(dayKey(v.updatedAt)).videos += 1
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

/** Number of distinct open misconceptions across all skills. */
export function openMisconceptionCount(s: ProgressState): number {
  return Object.values(s.skills).reduce((n, sk) => n + sk.openMisconceptions.length, 0)
}

/** True once the learner has done anything at all. */
export function hasActivity(s: ProgressState): boolean {
  return s.attempts.length > 0 || s.sessions.some((x) => x.finishedAt !== null) || Object.keys(s.videos).length > 0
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
// CONTRACT additions (WP4): "X of Y", level changes, mastery challenges,
// the weekly streak and the activity log
// ---------------------------------------------------------------------------

/**
 * A replay is a pure function of (attempts, sessions, baseline), and they
 * keep their identity until they change (a video update makes a new state but
 * reuses them), so cache by identity.
 */
const replayCache = new WeakMap<readonly Attempt[], { sessions: readonly SessionRecord[]; baseline: ProgressState['baseline']; replay: Replay }>()

function replayOf(s: Pick<ProgressState, 'attempts' | 'sessions' | 'baseline'>): Replay {
  const hit = replayCache.get(s.attempts)
  if (hit && hit.sessions === s.sessions && hit.baseline === s.baseline) return hit.replay
  const replay = replayProgress(s)
  replayCache.set(s.attempts, { sessions: s.sessions, baseline: s.baseline, replay })
  return replay
}

/** "X of Y skills Proficient or higher" for a course, unit or lesson (ready lessons only). */
export function proficientOrHigher(s: ProgressState, scope: Course | Unit | Lesson): { count: number; total: number; pct: number } {
  const ids = scopeSkillIds(scope)
  let count = 0
  for (const id of ids) if (isProficientPlus(skillLevel(s, id))) count += 1
  return { count, total: ids.length, pct: percent(count, ids.length) }
}

/**
 * Level of each skill in a finished session: `before` = just before the
 * session's first answer on it, `after` = right after the session ended.
 * Skills in the order they first came up. [] for unknown or unfinished sessions.
 */
export function levelChanges(s: ProgressState, sessionId: string): { skillId: string; before: MasteryLevel; after: MasteryLevel }[] {
  return replayOf(s).changes.get(sessionId) ?? []
}

export interface LevelChangeSummary {
  up: number
  down: number
  same: number
}

/**
 * Whether a level change counts as up, down or the same. Not started →
 * Attempted is "the same": answering (even wrongly) moves a skill to
 * Attempted, which earns nothing, so it shouldn't read as progress.
 */
export function changeDirection(before: MasteryLevel, after: MasteryLevel): 'up' | 'down' | 'same' {
  if (isLevelUp(before, after)) return 'up'
  return isLevelUp(after, before) ? 'down' : 'same'
}

export function summarizeLevelChanges(list: readonly SessionLevelChange[]): LevelChangeSummary {
  const out = { up: 0, down: 0, same: 0 }
  for (const c of list) out[changeDirection(c.before, c.after)] += 1
  return out
}

/** Khan's unlock rule for mastery challenges. */
export const CHALLENGE_MIN_FAMILIAR = 3
export const CHALLENGE_MIN_PROFICIENT = 1
/** A challenge finished within this long counts as "done today". */
export const CHALLENGE_DONE_MS = 12 * 60 * 60 * 1000

export interface ChallengeStatus {
  /** at least 3 skills Familiar or higher and at least 1 Proficient or higher (ready lessons of the course) */
  unlocked: boolean
  familiarOrHigher: number
  proficientOrHigher: number
  /** a challenge on this course was finished in the last 12 hours */
  doneToday: boolean
  /** the most recent finished challenge on this course, if any (for "Done today: 2 skills up, 1 the same") */
  lastSessionId?: string
}

export function challengeStatus(s: ProgressState, course: Course, now: number = Date.now()): ChallengeStatus {
  let familiarOrHigher = 0
  let proficient = 0
  for (const id of scopeSkillIds(course)) {
    const rank = levelRank(skillLevel(s, id))
    if (rank >= levelRank('familiar')) familiarOrHigher += 1
    if (rank >= levelRank('proficient')) proficient += 1
  }
  let last: SessionRecord | null = null
  for (const x of s.sessions) {
    if (x.mode !== 'challenge' || x.finishedAt === null) continue
    if (x.scope && x.scope.id !== course.id) continue
    if (!last || x.finishedAt > (last.finishedAt ?? 0)) last = x
  }
  const out: ChallengeStatus = {
    unlocked: familiarOrHigher >= CHALLENGE_MIN_FAMILIAR && proficient >= CHALLENGE_MIN_PROFICIENT,
    familiarOrHigher,
    proficientOrHigher: proficient,
    doneToday: last !== null && (last.finishedAt ?? 0) > now - CHALLENGE_DONE_MS,
  }
  if (last) out.lastSessionId = last.id
  return out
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
 * When a skill moved up a level (WP4.3: any level, by any mode; Not started →
 * Attempted doesn't count, see `changeDirection`): the end of every finished
 * session with such a move, plus each stored skill's `firstProficientAt` and
 * the moments kept with folded-away history (`baseline.ups`), which survive
 * the answers behind them being trimmed.
 */
export function levelUpMoments(s: ProgressState): number[] {
  const out: number[] = []
  const finishedAt = new Map(s.sessions.map((x) => [x.id, x.finishedAt]))
  for (const [id, list] of replayOf(s).changes) {
    const at = finishedAt.get(id)
    if (at === null || at === undefined) continue
    if (list.some((c) => changeDirection(c.before, c.after) === 'up')) out.push(at)
  }
  for (const sk of Object.values(s.skills)) if (sk.firstProficientAt !== undefined) out.push(sk.firstProficientAt)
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
 * A week counts when any skill moved up a level in it (effort alone — a
 * video, a wrong-only set — doesn't count). The current week never breaks the
 * streak before it ends. Quiet by design: `best === 0` means show nothing.
 */
export function weeklyStreak(s: ProgressState, now: number = Date.now()): WeeklyStreak {
  const cur = weekStart(now)
  const next = shiftWeeks(cur, 1)
  const weeks = new Set<number>()
  for (const t of levelUpMoments(s)) if (t < next) weeks.add(weekStart(t))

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

/** 'quiz' rows are lesson quizzes saved before quizzes were removed ("Lesson quiz (old)"). */
export type ActivityType = 'video' | 'practice' | 'review' | 'unit-test' | 'exam' | 'challenge' | 'quiz'

export const ACTIVITY_TYPES: readonly ActivityType[] = ['practice', 'review', 'unit-test', 'exam', 'challenge', 'video', 'quiz']

export interface ActivityRow {
  /** stable key: the session id, or "video:<lessonId>" */
  id: string
  ts: number
  type: ActivityType
  title: string
  href?: string
  /** one line, e.g. "9/11 · 2 up · 1 same · 14 min" */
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
  levels?: LevelChangeSummary
}

/** Display names for ids (the UI passes content lookups; ids are humanized otherwise). */
export interface ActivityNames {
  lesson?: (lessonId: string) => string
  unit?: (unitId: string) => string
  course?: (courseId: string) => string
  skill?: (skillId: string) => string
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

/** Activity type of a session (null for a mode saved by a newer app version). */
const SESSION_ACTIVITY: readonly string[] = ['practice', 'review', 'unit-test', 'exam', 'challenge', 'quiz']

export function activityTypeOf(session: Pick<SessionRecord, 'mode'>): ActivityType | null {
  return SESSION_ACTIVITY.includes(session.mode) ? (session.mode as ActivityType) : null
}

/** "Practice · The Power Rule", "Unit test · Derivatives", "Mastery challenge", "Lesson quiz (old) · …". */
export function sessionTitle(x: SessionRecord, names: ActivityNames = {}): string {
  const lesson = x.lessonId ? (names.lesson?.(x.lessonId) ?? lastSegment(x.lessonId)) : null
  const scopeName = (kind: 'unit' | 'course' | 'skill', fallback: string) => {
    if (!x.scope || x.scope.kind !== kind) return fallback
    const fn = kind === 'unit' ? names.unit : kind === 'course' ? names.course : names.skill
    return fn?.(x.scope.id) ?? lastSegment(x.scope.id)
  }
  switch (x.mode) {
    case 'practice':
      return x.scope?.kind === 'skill' ? `Skill practice · ${scopeName('skill', lesson ?? 'One skill')}` : `Practice · ${lesson ?? 'Mixed'}`
    case 'review':
      return `Review · ${lesson ?? 'Mixed'}`
    case 'unit-test':
      return `Unit test${x.variant === 'untimed' ? ' (untimed)' : ''} · ${scopeName('unit', lesson ?? 'Unit')}`
    case 'exam':
      return `Course exam · ${scopeName('course', 'Course')}`
    case 'challenge':
      return 'Mastery challenge'
    case 'quiz':
      return `Lesson quiz (old) · ${lesson ?? 'Lesson'}`
    default:
      return humanizeId(x.mode)
  }
}

/** Seconds spent on a session: its answers' time, else the clock time (capped at the limit). */
export function sessionSeconds(x: SessionRecord, attemptsById: ReadonlyMap<string, Attempt>): number {
  let sec = 0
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

/** "2 up · 1 same" (zeros left out). */
export function levelSummaryLabel(l: LevelChangeSummary): string {
  const bits: string[] = []
  if (l.up) bits.push(`${l.up} up`)
  if (l.down) bits.push(`${l.down} down`)
  if (l.same) bits.push(`${l.same} same`)
  return bits.join(' · ')
}

/**
 * What the learner actually did, newest first: every session with at least
 * one checked answer (opening a page logs nothing), and every lesson video
 * with at least a minute of real playback (dated by its last update; videos
 * keep one running total, not a per-day history).
 */
export function activityLog(s: ProgressState, f: ActivityFilter = {}, names: ActivityNames = {}): ActivityRow[] {
  const types = f.types && f.types.length > 0 ? new Set(f.types) : null
  const inRange = (ts: number) => (f.from === undefined || ts >= f.from) && (f.to === undefined || ts <= f.to)
  const byId = new Map(s.attempts.map((a) => [a.id, a]))
  const rows: ActivityRow[] = []

  for (const x of s.sessions) {
    const type = activityTypeOf(x)
    if (!type || (types && !types.has(type))) continue
    // a session with no answers was only opened; one whose answers were folded away (old history) still counts
    if (x.attemptIds.length === 0) continue
    const own = x.attemptIds.map((id) => byId.get(id)).filter((a): a is Attempt => a !== undefined)
    const finished = x.finishedAt !== null
    const ts = x.finishedAt ?? own.reduce((t, a) => Math.max(t, a.ts), x.startedAt)
    if (!inRange(ts)) continue

    const seconds = sessionSeconds(x, byId)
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
    if (finished) row.levels = summarizeLevelChanges(levelChanges(s, x.id))

    const bits: string[] = []
    if (!finished) bits.push('Not finished')
    if (score.marks) bits.push(`${score.marks.earned}/${score.marks.possible} marks${score.level ? ` · Level ${score.level}` : ''}`)
    else bits.push(`${score.correct}/${score.total}`)
    const lv = row.levels ? levelSummaryLabel(row.levels) : ''
    if (lv) bits.push(lv)
    bits.push(minutesLabel(seconds))
    row.detail = bits.join(' · ')
    const href = names.href?.(row)
    if (href) row.href = href
    rows.push(row)
  }

  if (!types || types.has('video')) {
    for (const v of Object.values(s.videos)) {
      if (v.watchedSec < 60 || v.updatedAt <= 0 || !inRange(v.updatedAt)) continue
      const lesson = names.lesson?.(v.lessonId) ?? lastSegment(v.lessonId)
      const pct = v.completed ? 100 : v.durationSec > 0 ? Math.min(100, Math.round((v.maxWatchedSec / v.durationSec) * 100)) : null
      const row: ActivityRow = {
        id: `video:${v.lessonId}`,
        ts: v.updatedAt,
        type: 'video',
        title: `Watched ${minutesLabel(v.watchedSec)} of ${lesson}`,
        detail: v.completed ? 'Video finished' : pct !== null ? `${pct}% of the video` : 'Video',
        lessonId: v.lessonId,
        seconds: v.watchedSec,
        finished: v.completed,
      }
      const href = names.href?.(row)
      if (href) row.href = href
      rows.push(row)
    }
  }

  return rows.sort((a, b) => b.ts - a.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** Totals for an activity range: answering time (practice, review, tests, challenges) and everything incl. video. */
export function activityTotals(rows: readonly ActivityRow[]): { practiceSec: number; totalSec: number } {
  let practiceSec = 0
  let totalSec = 0
  for (const r of rows) {
    totalSec += r.seconds
    if (r.type !== 'video') practiceSec += r.seconds
  }
  return { practiceSec, totalSec }
}

/** Finished unit tests, exams, challenges and old lesson quizzes, newest first. */
export function assessmentHistory(s: ProgressState): SessionRecord[] {
  return s.sessions
    .filter((x) => x.finishedAt !== null && (x.mode === 'unit-test' || x.mode === 'exam' || x.mode === 'challenge' || x.mode === 'quiz'))
    .sort(newestFirst)
}

/** Finished lesson practice, skill practice and review sets, newest first. */
export function practiceHistory(s: ProgressState): SessionRecord[] {
  return s.sessions.filter((x) => x.finishedAt !== null && (x.mode === 'practice' || x.mode === 'review')).sort(newestFirst)
}
