/**
 * Pure read-only helpers over ProgressState (contract). Owned by the progress builder.
 */
import type { Course, Lesson, Unit } from '../../content/types'
import type { AchievementCategory } from '../../engine/types'
import { addDays, dayKey, startOfDay } from './dates'
import { MASTERY_LEVELS, averagePoints, isScheduled, levelRank, lowestLevel } from './mastery'
import type { Attempt, MasteryLevel, ProgressState, SessionRecord } from './types'

export interface LessonStatus {
  videoPct: number // 0..100
  videoCompleted: boolean
  practiceBest: number | null // best % on a finished practice set
  quizBest: number | null // best % on a finished quiz
  quizAttempts: number
  level: MasteryLevel // lowest level across the lesson's skills (Khan-style)
  points: number // 0..100 average mastery points across the lesson's skills
}

export interface MasterySummary {
  pct: number // 0..100
  counts: Record<MasteryLevel, number>
  totalSkills: number
}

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
 * questions. Quizzes with Ontario-style marks score by marks (a [3] question
 * counts three times a [1]); everything else by questions right.
 */
export function sessionScorePct(session: SessionRecord): number | null {
  if (session.marks && session.marks.possible > 0) return Math.round((session.marks.earned / session.marks.possible) * 100)
  if (session.total <= 0) return null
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
}

const marksLine = (earned: number, possible: number): MarksLine => {
  const pct = possible > 0 ? Math.round((earned / possible) * 100) : 0
  return { earned, possible, pct, level: ontarioLevel(pct) }
}

/** Marks, % and Ontario level for a finished quiz, with the per-category breakdown when known. Null if it had no questions. */
export function quizResult(session: SessionRecord): QuizResult | null {
  const m = session.marks
  if (m && m.possible > 0) {
    const categories = CATEGORY_ORDER.flatMap((category) => {
      const c = m.byCategory[category]
      return c && c.possible > 0 ? [{ category, ...marksLine(c.earned, c.possible) }] : []
    })
    return { ...marksLine(m.earned, m.possible), byMarks: true, categories }
  }
  if (session.total <= 0) return null
  return { ...marksLine(session.correct, session.total), byMarks: false, categories: [] }
}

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
  const levels = skillIds.map((id) => skillLevel(s, id))
  for (const l of levels) counts[l] += 1
  return { pct: Math.round(averagePoints(levels)), counts, totalSkills: skillIds.length }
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

  const finished = s.sessions.filter((x) => x.lessonId === lesson.id && x.finishedAt !== null)
  const practice = finished.filter((x) => x.mode === 'practice')
  const quizzes = finished.filter((x) => x.mode === 'quiz')
  const levels = lesson.skills.map((id) => skillLevel(s, id))

  return {
    videoPct,
    videoCompleted,
    practiceBest: bestScore(practice),
    quizBest: bestScore(quizzes),
    quizAttempts: quizzes.length,
    level: lowestLevel(levels),
    points: Math.round(averagePoints(levels)),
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
 * A lesson is complete when every part it has is done: video watched (≥ 90 %),
 * a practice set finished and a quiz finished. A lesson with none of those
 * counts as complete once all its skills are at least proficient.
 */
export function isLessonComplete(s: ProgressState, lesson: Lesson): boolean {
  const checks: boolean[] = []
  if (lesson.video) checks.push(s.videos[lesson.id]?.completed ?? false)
  const finished = (mode: SessionRecord['mode']) => s.sessions.some((x) => x.lessonId === lesson.id && x.mode === mode && x.finishedAt !== null)
  if (lesson.practice) checks.push(finished('practice'))
  if (lesson.quiz) checks.push(finished('quiz'))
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

/** Activity per local day: questions answered and lessons whose video was watched. */
export function dailyActivity(s: ProgressState): Map<string, { questions: number; videos: number }> {
  const out = new Map<string, { questions: number; videos: number }>()
  const entry = (key: string) => {
    let e = out.get(key)
    if (!e) {
      e = { questions: 0, videos: 0 }
      out.set(key, e)
    }
    return e
  }
  for (const a of s.attempts) entry(dayKey(a.ts)).questions += 1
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

export function totals(s: ProgressState): { questions: number; correct: number; minutesWatched: number; minutesPracticed: number; streakDays: number } {
  let questions = 0
  let correct = 0
  for (const sk of Object.values(s.skills)) {
    questions += sk.total
    correct += sk.correct
  }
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
// CONTRACT additions (WP4) — stubs, implemented by the progress package
// ---------------------------------------------------------------------------

export type ActivityType = 'video' | 'practice' | 'review' | 'unit-test' | 'exam' | 'challenge'
export interface ActivityRow {
  ts: number
  type: ActivityType
  title: string
  href?: string
  detail: string
}

const todoWp4 = (name: string): never => {
  throw new Error(`selectors.${name} not implemented yet`)
}

/** "X of Y skills Proficient or higher" for a course, unit or lesson (ready lessons only). */
export function proficientOrHigher(_s: ProgressState, _scope: Course | Unit | Lesson): { count: number; total: number; pct: number } { return todoWp4('proficientOrHigher') }
/** level of each skill before and after a finished session */
export function levelChanges(_s: ProgressState, _sessionId: string): { skillId: string; before: MasteryLevel; after: MasteryLevel }[] { return todoWp4('levelChanges') }
export function challengeStatus(_s: ProgressState, _course: Course, _now?: number): { unlocked: boolean; familiarOrHigher: number; proficientOrHigher: number; doneToday: boolean } { return todoWp4('challengeStatus') }
export function weeklyStreak(_s: ProgressState, _now?: number): { weeks: number; best: number; thisWeekDone: boolean; weekEndsAt: number } { return todoWp4('weeklyStreak') }
export function activityLog(_s: ProgressState, _f: { from?: number; to?: number; types?: ActivityType[] }): ActivityRow[] { return todoWp4('activityLog') }
