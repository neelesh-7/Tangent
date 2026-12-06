/**
 * Mastery rules (docs/ARCHITECTURE.md → "Mastery rules", PARITY_PLAN WP4.2
 * with the owner's decisions), as pure functions.
 *
 * - Any attempt moves `not-started` → `attempted`.
 * - Practice (lesson practice and 4-question skill practice) finished: per
 *   skill, accuracy ≥ 70 % → at least `familiar`; 100 % with ≥ 2 questions →
 *   at least `proficient`. Never lowers a level, never grants `mastered`.
 * - Bonus question (Khan rule): a practice set finished with exactly one wrong
 *   answer and `bonusRedeemed` counts as 100 % for the practice rules. The
 *   bonus answer (saved with the set's session id but not as one of its
 *   answers) joins its kind's tally, so a kind asked once, missed and
 *   redeemed ends 2 of 2 (endOfSessionAttempts). A missed one never counts.
 * - Timed unit test or course exam finished (and legacy lesson quizzes, which
 *   follow the same rule when old saved data is replayed), per skill
 *   (PARITY_PLAN §2.1, WP4.2): all correct → up one level (max `mastered`);
 *   all wrong → down one level (never below `attempted`); a split (e.g. 1 of
 *   2 on the exam) leaves the level alone. Unanswered questions are recorded
 *   as wrong answers; if the session still ended with fewer answers than
 *   planned, nobody moves up, because we can't tell which skill the blanks
 *   belonged to. An untimed unit test (or exam) has no end-of-session effect.
 * - Mastery challenge finished: the same rule — 2 of 2 → up one level (may
 *   reach `mastered`); 0 of 2 → down one (never below `attempted`); 1 of 2 →
 *   no change.
 * - Every mode: a wrong answer adds its misconceptions to
 *   `openMisconceptions`; a correct answer on a targeted misconception removes it.
 * - A session whose mode this code doesn't know (saved by a newer version)
 *   keeps its answers' effect but has no end-of-session effect.
 * - `firstProficientAt` is set once, at the end of the first session that
 *   leaves the skill at Proficient or higher.
 *
 * Spaced review (reports/MCV4U curriculum misconceptions mastery.md: about
 * 1 day, 1 week and 3 weeks):
 * - A skill joins the schedule at stage 1 (due 1 day later) when it reaches
 *   Proficient or Mastered, or when a complete timed test or a challenge has
 *   it all correct.
 * - A successful review (a review session, or a complete timed test or
 *   challenge with every answer on the skill right, while the skill is due)
 *   moves it one stage on: stage 2 → due 7 days later, stage 3 → due 21 days
 *   later. Stage 3 repeats.
 * - A wrong answer on a scheduled skill resets it to stage 1 (due 1 day
 *   later), split results included. In a review session it also drops one
 *   level (never below `attempted`); timed tests and challenges set the level
 *   by their own rule.
 * - Practice sets never move an existing schedule, and a review before the
 *   due time doesn't advance it. Every time is the session's `finishedAt`.
 * - Unscheduled skills in a review session keep their level (as before).
 *
 * The store applies these incrementally; `recomputeSkills` replays the same
 * rules over attempts + finished sessions in time order (used after a merge),
 * so both paths agree, review schedules and `firstProficientAt` included.
 * `replayProgress` also reports each finished session's before → after levels.
 * When old history has been folded into `state.baseline` (state.ts), replays
 * start from its skills and skip everything at or before `baseline.at`.
 */
import type { Attempt, MasteryLevel, ProgressBaseline, ProgressState, SessionRecord, SkillProgress } from './types'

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

/**
 * True when a skill really moved up: Not started → Attempted doesn't count
 * (answering, even wrongly, earns Attempted), anything above it does.
 */
export function isLevelUp(before: MasteryLevel, after: MasteryLevel): boolean {
  const floor = levelRank('attempted')
  return Math.max(floor, levelRank(after)) > Math.max(floor, levelRank(before))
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
  if (base.firstProficientAt !== undefined) next.firstProficientAt = base.firstProficientAt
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

/**
 * Timed unit test / exam / legacy quiz and mastery challenge, per skill: all
 * right → +1 (may reach mastered; only when every planned question was
 * answered), all wrong → −1 (floor attempted), a split → the same level.
 */
function assessedLevel(level: MasteryLevel, t: Tally, complete: boolean): MasteryLevel {
  if (t.total > 0 && t.correct === 0) return stepLevel(level, -1, { min: 'attempted' })
  if (t.correct === t.total && complete) return stepLevel(level, 1, { min: 'attempted' })
  return level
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

/** Which end-of-session rule a session follows. */
export type SessionRule = 'practice' | 'timed' | 'challenge' | 'review' | 'none'

export function sessionRule(session: Pick<SessionRecord, 'mode' | 'variant'>): SessionRule {
  switch (session.mode) {
    case 'practice':
      return 'practice'
    case 'quiz': // legacy lesson quiz (old saved data keeps its effect)
      return 'timed'
    case 'unit-test':
    case 'exam':
      return session.variant === 'untimed' ? 'none' : 'timed'
    case 'challenge':
      return 'challenge'
    case 'review':
      return 'review'
    default:
      return 'none' // a mode saved by a newer version of the app
  }
}

function endSkill(cur: SkillProgress, rule: Exclude<SessionRule, 'none'>, t: Tally, complete: boolean, at: number): SkillProgress {
  const from = setLevel(cur, atLeast(cur.level, 'attempted'))
  const allRight = t.correct === t.total
  let next: SkillProgress
  if (rule === 'practice') {
    next = setLevel(from, practiceLevel(from.level, t))
  } else if (rule === 'timed' || rule === 'challenge') {
    next = setLevel(from, assessedLevel(from.level, t, complete))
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
  next = ensureScheduled(next, at)
  if (next.firstProficientAt === undefined && levelRank(next.level) >= levelRank('proficient')) next = { ...next, firstProficientAt: at }
  return next
}

/**
 * The answers a session's end-of-session rule counts: its own (`sessionAttempts`), plus, when its
 * bonus question erased its one miss (bonusApplies), the right answers saved with its session id but
 * not as its own and given before it ended (`apart`): the bonus question's, which store.ts
 * recordAttempt saves outside the set. So the bonus answer joins its kind's tally, as it did when it
 * was saved in the set: a kind asked once, missed, then redeemed ends the set 2 of 2 (proficient),
 * not 1 of 1. A missed bonus answer never counts, so it can't lower anything.
 */
export function endOfSessionAttempts(session: SessionRecord, sessionAttempts: readonly Attempt[], apart: readonly Attempt[] = []): readonly Attempt[] {
  if (apart.length === 0 || !bonusApplies(session, sessionAttempts)) return sessionAttempts
  const end = session.finishedAt ?? Number.POSITIVE_INFINITY
  const own = new Set(sessionAttempts.map((a) => a.id))
  const right = apart.filter((a) => a.correct && a.sessionId === session.id && a.ts <= end && !own.has(a.id))
  return right.length === 0 ? sessionAttempts : [...sessionAttempts, ...right]
}

/**
 * End-of-session rules. `sessionAttempts` are the attempts recorded in the
 * session (the caller resolves `session.attemptIds`); `apart` the answers
 * saved with its session id that no session lists (a practice set's bonus
 * answer, see endOfSessionAttempts). Returns `skills` itself when nothing
 * changed.
 */
export function applySessionEnd(
  skills: Record<string, SkillProgress>,
  session: SessionRecord,
  sessionAttempts: readonly Attempt[],
  apart: readonly Attempt[] = [],
): Record<string, SkillProgress> {
  if (sessionAttempts.length === 0) return skills
  const rule = sessionRule(session)
  if (rule === 'none') return skills
  const complete = session.attemptIds.length >= session.total
  const bonus = bonusApplies(session, sessionAttempts)
  const counted = endOfSessionAttempts(session, sessionAttempts, apart)
  let at = session.finishedAt ?? 0
  if (session.finishedAt === null) for (const a of counted) at = Math.max(at, a.ts)

  let next: Record<string, SkillProgress> | null = null
  for (const [skillId, tally] of tallyBySkill(counted)) {
    const cur = skills[skillId] ?? emptySkill(skillId)
    const t = bonus ? { correct: tally.total, total: tally.total } : tally
    const out = endSkill(cur, rule, t, complete, at)
    if (out !== cur) {
      next ??= { ...skills }
      next[skillId] = out
    }
  }
  return next ?? skills
}

type ReplayEvent = { t: number; order: 0; id: string; attempt: Attempt } | { t: number; order: 1; id: string; session: SessionRecord }

/** One skill's level just before the session's first answer on it, and right after the session ended. */
export interface SessionLevelChange {
  skillId: string
  before: MasteryLevel
  after: MasteryLevel
}

export interface Replay {
  skills: Record<string, SkillProgress>
  /** finished session id → its skills' before → after levels, in the order the skills first came up */
  changes: Map<string, SessionLevelChange[]>
}

/** What a replay needs: the history, and the folded-away part of it if there is one. */
export type ReplayInput = Pick<ProgressState, 'attempts' | 'sessions'> & { baseline?: ProgressBaseline }

/**
 * Rebuild every skill by replaying attempts and finished sessions in time
 * order (attempts before session ends at the same instant, then by id), so
 * the result is deterministic — from nothing, or from `baseline.skills`,
 * skipping what the baseline already counts. Also records what each replayed
 * session did to its skills' levels.
 */
export function replayProgress(state: ReplayInput): Replay {
  const from = state.baseline?.at ?? Number.NEGATIVE_INFINITY
  const byId = new Map(state.attempts.map((a) => [a.id, a]))
  const events: ReplayEvent[] = []
  for (const a of state.attempts) if (a.ts > from) events.push({ t: a.ts, order: 0, id: a.id, attempt: a })
  const finished = new Set<string>()
  for (const s of state.sessions) {
    if (s.finishedAt === null || s.finishedAt <= from) continue
    events.push({ t: s.finishedAt, order: 1, id: s.id, session: s })
    finished.add(s.id)
  }
  events.sort((x, y) => x.t - y.t || x.order - y.order || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
  // a redeemed practice set's bonus answer: saved with its session id, but no session lists it
  const apart = new Map<string, Attempt[]>()
  const redeemed = new Set(state.sessions.filter((s) => s.bonusRedeemed === true && finished.has(s.id)).map((s) => s.id))
  if (redeemed.size > 0) {
    const listed = new Set(state.sessions.flatMap((s) => s.attemptIds))
    for (const a of state.attempts) {
      if (!redeemed.has(a.sessionId) || listed.has(a.id)) continue
      const list = apart.get(a.sessionId)
      if (list) list.push(a)
      else apart.set(a.sessionId, [a])
    }
  }

  let skills: Record<string, SkillProgress> = state.baseline ? { ...state.baseline.skills } : {}
  const before = new Map<string, Map<string, MasteryLevel>>()
  const changes = new Map<string, SessionLevelChange[]>()
  for (const e of events) {
    if (e.order === 0) {
      const a = e.attempt
      if (finished.has(a.sessionId)) {
        let seen = before.get(a.sessionId)
        if (!seen) before.set(a.sessionId, (seen = new Map()))
        if (!seen.has(a.skillId)) seen.set(a.skillId, skills[a.skillId]?.level ?? 'not-started')
      }
      skills = applyAttemptToSkills(skills, a)
    } else {
      const own = e.session.attemptIds.map((id) => byId.get(id)).filter((a): a is Attempt => a !== undefined)
      const extra = apart.get(e.session.id) ?? []
      const pre = skills
      skills = applySessionEnd(skills, e.session, own, extra)
      const was = before.get(e.session.id)
      const list: SessionLevelChange[] = []
      const listed = new Set<string>()
      for (const a of endOfSessionAttempts(e.session, own, extra)) {
        if (listed.has(a.skillId)) continue
        listed.add(a.skillId)
        list.push({
          skillId: a.skillId,
          before: was?.get(a.skillId) ?? pre[a.skillId]?.level ?? 'not-started',
          after: skills[a.skillId]?.level ?? 'not-started',
        })
      }
      changes.set(e.session.id, list)
      before.delete(e.session.id)
    }
  }
  return { skills, changes }
}

/** Rebuild every skill from the history (see replayProgress). */
export function recomputeSkills(state: ReplayInput): Record<string, SkillProgress> {
  return replayProgress(state).skills
}

/** True when a stored skill breaks the "Proficient or better is on the review schedule" rule (data saved before schedules existed). */
export function needsSchedule(sk: SkillProgress): boolean {
  return levelRank(sk.level) >= levelRank('proficient') && !isScheduled(sk)
}

/** True when a stored Proficient+ skill has no `firstProficientAt` (data saved before it existed). */
export function needsFirstProficient(sk: SkillProgress): boolean {
  return levelRank(sk.level) >= levelRank('proficient') && sk.firstProficientAt === undefined
}
