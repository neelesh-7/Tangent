/**
 * Mastery rules (docs/ARCHITECTURE.md → "Mastery rules"), as pure functions.
 *
 * - Any attempt moves `not-started` → `attempted`.
 * - Practice session finished: per skill, accuracy ≥ 70 % → at least `familiar`;
 *   100 % with ≥ 2 questions → at least `proficient`. Never lowers a level.
 * - Bonus question (Khan rule): a practice set finished with exactly one wrong
 *   answer and `bonusRedeemed` counts as 100 % for the practice rules.
 * - Quiz finished: per skill, all correct → up one level (max `mastered`);
 *   any wrong → down one level (never below `attempted`). If the quiz ended
 *   with unanswered questions (attempts < planned total) nobody moves up,
 *   because we can't tell which skill the blanks belonged to.
 * - Review (and every other mode): a wrong answer adds its misconceptions to
 *   `openMisconceptions`; a correct answer on a targeted misconception removes it.
 *
 * Spaced review (reports/MCV4U curriculum misconceptions mastery.md: about
 * 1 day, 1 week and 3 weeks):
 * - A skill joins the schedule at stage 1 (due 1 day later) when it reaches
 *   Proficient or Mastered, or when a complete quiz has it all correct.
 * - A successful review (a review session or a complete quiz with every
 *   answer on the skill right, while the skill is due) moves it one stage on:
 *   stage 2 → due 7 days later, stage 3 → due 21 days later. Stage 3 repeats.
 * - A wrong answer on a scheduled skill resets it to stage 1 (due 1 day
 *   later). In a review session it also drops one level (never below
 *   `attempted`); in a quiz the quiz rule has already dropped it.
 * - Practice sets never move an existing schedule, and a review before the
 *   due time doesn't advance it. Every time is the session's `finishedAt`.
 * - Unscheduled skills in a review session keep their level (as before).
 *
 * The store applies these incrementally; `recomputeSkills` replays the same
 * rules over attempts + finished sessions in time order (used after a merge),
 * so both paths agree, review schedules included.
 */
import {
  MASTERY_POINTS,
  type Attempt,
  type MasteryLevel,
  type ProgressState,
  type SessionRecord,
  type SkillProgress,
} from './types'

export const MASTERY_LEVELS: readonly MasteryLevel[] = ['not-started', 'attempted', 'familiar', 'proficient', 'mastered']

/** Practice accuracy needed for `familiar`, as a fraction (70 %). */
export const PRACTICE_FAMILIAR_RATIO = { num: 7, den: 10 } as const
/** Minimum questions on a skill for a perfect practice set to count as `proficient`. */
export const PRACTICE_PROFICIENT_MIN_QUESTIONS = 2

export const DAY_MS = 24 * 60 * 60 * 1000
/** Days from a success until the next spaced review, by stage (index 0 = stage 1). */
export const REVIEW_INTERVAL_DAYS: readonly number[] = [1, 7, 21]
export const MAX_REVIEW_STAGE = REVIEW_INTERVAL_DAYS.length

export function levelRank(level: MasteryLevel): number {
  return MASTERY_LEVELS.indexOf(level)
}

/** Raise `level` to `floor` if it is below it. */
export function atLeast(level: MasteryLevel, floor: MasteryLevel): MasteryLevel {
  return levelRank(level) < levelRank(floor) ? floor : level
}

/** Move `delta` steps along the scale, clamped to [min, max]. */
export function stepLevel(
  level: MasteryLevel,
  delta: number,
  bounds: { min?: MasteryLevel; max?: MasteryLevel } = {},
): MasteryLevel {
  const lo = levelRank(bounds.min ?? 'not-started')
  const hi = levelRank(bounds.max ?? 'mastered')
  const next = Math.min(hi, Math.max(lo, levelRank(level) + delta))
  return MASTERY_LEVELS[next]
}

/** Lowest level in the list ('not-started' for an empty list). */
export function lowestLevel(levels: readonly MasteryLevel[]): MasteryLevel {
  if (levels.length === 0) return 'not-started'
  let lowest = levels[0]
  for (const l of levels) if (levelRank(l) < levelRank(lowest)) lowest = l
  return lowest
}

/** Average mastery points (0..100) for the list (0 for an empty list). */
export function averagePoints(levels: readonly MasteryLevel[]): number {
  if (levels.length === 0) return 0
  const sum = levels.reduce((acc, l) => acc + MASTERY_POINTS[l], 0)
  return sum / levels.length
}

export function emptySkill(skillId: string): SkillProgress {
  return {
    skillId,
    level: 'not-started',
    correct: 0,
    total: 0,
    streak: 0,
    lastSeen: 0,
    misconceptions: {},
    openMisconceptions: [],
  }
}

/** Misconception ids made in a wrong attempt, one entry per wrong part. */
export function attemptMisconceptions(a: Attempt): string[] {
  if (a.correct) return []
  const ids: string[] = []
  for (const p of a.parts) if (!p.correct && p.misconceptionId) ids.push(p.misconceptionId)
  return ids
}

/** Per-attempt update for one skill. */
export function applyAttempt(prev: SkillProgress | undefined, a: Attempt): SkillProgress {
  const base = prev ?? emptySkill(a.skillId)
  const misconceptions = { ...base.misconceptions }
  let open = base.openMisconceptions

  if (a.correct && a.targetMisconception && open.includes(a.targetMisconception)) {
    open = open.filter((id) => id !== a.targetMisconception)
  }
  const made = attemptMisconceptions(a)
  if (made.length > 0) {
    for (const id of made) misconceptions[id] = (misconceptions[id] ?? 0) + 1
    // most recent last, no duplicates
    const fresh = [...new Set(made)]
    open = [...open.filter((id) => !fresh.includes(id)), ...fresh]
  }

  const next: SkillProgress = {
    skillId: base.skillId,
    level: atLeast(base.level, 'attempted'),
    correct: base.correct + (a.correct ? 1 : 0),
    total: base.total + 1,
    streak: a.correct ? base.streak + 1 : 0,
    lastSeen: Math.max(base.lastSeen, a.ts),
    misconceptions,
    openMisconceptions: open,
  }
  // the review schedule only changes when a session ends
  if (isScheduled(base)) {
    next.reviewStage = base.reviewStage
    next.nextReviewAt = base.nextReviewAt
  }
  return next
}

export function applyAttemptToSkills(skills: Record<string, SkillProgress>, a: Attempt): Record<string, SkillProgress> {
  return { ...skills, [a.skillId]: applyAttempt(skills[a.skillId], a) }
}

interface Tally {
  correct: number
  total: number
}

function tallyBySkill(attempts: readonly Attempt[]): Map<string, Tally> {
  const out = new Map<string, Tally>()
  for (const a of attempts) {
    const t = out.get(a.skillId) ?? { correct: 0, total: 0 }
    t.total += 1
    if (a.correct) t.correct += 1
    out.set(a.skillId, t)
  }
  return out
}

function practiceLevel(level: MasteryLevel, t: Tally): MasteryLevel {
  let next = level
  if (t.correct * PRACTICE_FAMILIAR_RATIO.den >= t.total * PRACTICE_FAMILIAR_RATIO.num) next = atLeast(next, 'familiar')
  if (t.correct === t.total && t.total >= PRACTICE_PROFICIENT_MIN_QUESTIONS) next = atLeast(next, 'proficient')
  return next
}

function quizLevel(level: MasteryLevel, t: Tally, complete: boolean): MasteryLevel {
  if (t.correct < t.total) return stepLevel(level, -1, { min: 'attempted' })
  return complete ? stepLevel(level, 1, { min: 'attempted' }) : level
}

// ---------------------------------------------------------------------------
// Spaced review schedule
// ---------------------------------------------------------------------------

/** True when the skill is on the spaced-review schedule. */
export function isScheduled(sk: SkillProgress | undefined): sk is SkillProgress & { reviewStage: number; nextReviewAt: number } {
  return sk !== undefined && (sk.reviewStage ?? 0) >= 1 && typeof sk.nextReviewAt === 'number'
}

/** True when a scheduled skill's next review is due at `t`. */
export function isReviewDue(sk: SkillProgress | undefined, t: number): boolean {
  return isScheduled(sk) && sk.nextReviewAt <= t
}

/** When a review at `stage` (clamped to 1..MAX_REVIEW_STAGE) falls due after a success at `from`. */
export function reviewDueAt(stage: number, from: number): number {
  const s = Math.min(MAX_REVIEW_STAGE, Math.max(1, Math.floor(stage)))
  return from + REVIEW_INTERVAL_DAYS[s - 1] * DAY_MS
}

function withSchedule(sk: SkillProgress, stage: number, from: number): SkillProgress {
  const reviewStage = Math.min(MAX_REVIEW_STAGE, Math.max(1, stage))
  const nextReviewAt = reviewDueAt(reviewStage, from)
  if (sk.reviewStage === reviewStage && sk.nextReviewAt === nextReviewAt) return sk
  return { ...sk, reviewStage, nextReviewAt }
}

/** Put a Proficient/Mastered skill on the schedule (stage 1) if it isn't on it yet. */
function ensureScheduled(sk: SkillProgress, t: number): SkillProgress {
  if (isScheduled(sk) || levelRank(sk.level) < levelRank('proficient')) return sk
  return withSchedule(sk, 1, t)
}

/** A successful review: one stage on if due (stage 3 repeats), or join the schedule at stage 1. */
function reviewSucceeded(sk: SkillProgress, t: number): SkillProgress {
  if (!isScheduled(sk)) return withSchedule(sk, 1, t)
  return isReviewDue(sk, t) ? withSchedule(sk, sk.reviewStage + 1, t) : sk
}

function setLevel(sk: SkillProgress, level: MasteryLevel): SkillProgress {
  return sk.level === level ? sk : { ...sk, level }
}

// ---------------------------------------------------------------------------
// Session end
// ---------------------------------------------------------------------------

/**
 * True when a practice session's bonus question erased its one miss: the
 * session says so and exactly one of its answers was wrong. (If the bonus
 * question itself was recorded it was right, so the count is still one.)
 */
export function bonusApplies(session: Pick<SessionRecord, 'mode' | 'bonusRedeemed'>, sessionAttempts: readonly Attempt[]): boolean {
  if (session.mode !== 'practice' || session.bonusRedeemed !== true) return false
  let wrong = 0
  for (const a of sessionAttempts) if (!a.correct) wrong += 1
  return wrong === 1
}

function endSkill(cur: SkillProgress, mode: SessionRecord['mode'], t: Tally, complete: boolean, at: number): SkillProgress {
  const from = setLevel(cur, atLeast(cur.level, 'attempted'))
  const allRight = t.correct === t.total
  let next: SkillProgress
  if (mode === 'practice') {
    next = setLevel(from, practiceLevel(from.level, t))
  } else if (mode === 'quiz') {
    next = setLevel(from, quizLevel(from.level, t, complete))
    if (!allRight) {
      if (isScheduled(next)) next = withSchedule(next, 1, at)
    } else if (complete) {
      next = reviewSucceeded(next, at)
    }
  } else if (!isScheduled(from)) {
    next = from
  } else if (!allRight) {
    next = withSchedule(setLevel(from, stepLevel(from.level, -1, { min: 'attempted' })), 1, at)
  } else {
    next = reviewSucceeded(from, at)
  }
  return ensureScheduled(next, at)
}

/**
 * End-of-session rules. `sessionAttempts` are the attempts recorded in the
 * session (the caller resolves `session.attemptIds`). Returns `skills`
 * itself when nothing changed.
 */
export function applySessionEnd(
  skills: Record<string, SkillProgress>,
  session: SessionRecord,
  sessionAttempts: readonly Attempt[],
): Record<string, SkillProgress> {
  if (sessionAttempts.length === 0) return skills
  const complete = session.attemptIds.length >= session.total
  const bonus = bonusApplies(session, sessionAttempts)
  let at = session.finishedAt ?? 0
  if (session.finishedAt === null) for (const a of sessionAttempts) at = Math.max(at, a.ts)

  let next: Record<string, SkillProgress> | null = null
  for (const [skillId, tally] of tallyBySkill(sessionAttempts)) {
    const cur = skills[skillId] ?? emptySkill(skillId)
    const t = bonus ? { correct: tally.total, total: tally.total } : tally
    const out = endSkill(cur, session.mode, t, complete, at)
    if (out !== cur) {
      next ??= { ...skills }
      next[skillId] = out
    }
  }
  return next ?? skills
}

type ReplayEvent = { t: number; order: 0; id: string; attempt: Attempt } | { t: number; order: 1; id: string; session: SessionRecord }

/**
 * Rebuild every skill from scratch by replaying attempts and finished
 * sessions in time order (attempts before session ends at the same instant,
 * then by id), so the result is deterministic.
 */
export function recomputeSkills(state: Pick<ProgressState, 'attempts' | 'sessions'>): Record<string, SkillProgress> {
  const byId = new Map(state.attempts.map((a) => [a.id, a]))
  const events: ReplayEvent[] = state.attempts.map((a) => ({ t: a.ts, order: 0, id: a.id, attempt: a }))
  for (const s of state.sessions) {
    if (s.finishedAt !== null) events.push({ t: s.finishedAt, order: 1, id: s.id, session: s })
  }
  events.sort((x, y) => x.t - y.t || x.order - y.order || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))

  let skills: Record<string, SkillProgress> = {}
  for (const e of events) {
    if (e.order === 0) {
      skills = applyAttemptToSkills(skills, e.attempt)
    } else {
      const own = e.session.attemptIds.map((id) => byId.get(id)).filter((a): a is Attempt => a !== undefined)
      skills = applySessionEnd(skills, e.session, own)
    }
  }
  return skills
}

/** True when a stored skill breaks the "Proficient or better is on the review schedule" rule (data saved before schedules existed). */
export function needsSchedule(sk: SkillProgress): boolean {
  return levelRank(sk.level) >= levelRank('proficient') && !isScheduled(sk)
}
