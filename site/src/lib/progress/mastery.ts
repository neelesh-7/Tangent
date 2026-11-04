/**
 * Mastery rules (docs/ARCHITECTURE.md → "Mastery rules"), as pure functions.
 *
 * - Any attempt moves `not-started` → `attempted`.
 * - Practice session finished: per skill, accuracy ≥ 70 % → at least `familiar`;
 *   100 % with ≥ 2 questions → at least `proficient`. Never lowers a level.
 * - Quiz finished: per skill, all correct → up one level (max `mastered`);
 *   any wrong → down one level (never below `attempted`). If the quiz ended
 *   with unanswered questions (attempts < planned total) nobody moves up,
 *   because we can't tell which skill the blanks belonged to.
 * - Review (and every other mode): a wrong answer adds its misconceptions to
 *   `openMisconceptions`; a correct answer on a targeted misconception removes it.
 *
 * The store applies these incrementally; `recomputeSkills` replays the same
 * rules over attempts + finished sessions in time order (used after a merge),
 * so both paths agree.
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

  return {
    skillId: base.skillId,
    level: atLeast(base.level, 'attempted'),
    correct: base.correct + (a.correct ? 1 : 0),
    total: base.total + 1,
    streak: a.correct ? base.streak + 1 : 0,
    lastSeen: Math.max(base.lastSeen, a.ts),
    misconceptions,
    openMisconceptions: open,
  }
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

/**
 * End-of-session rules. `sessionAttempts` are the attempts recorded in the
 * session (the caller resolves `session.attemptIds`). Review sessions don't
 * change levels.
 */
export function applySessionEnd(
  skills: Record<string, SkillProgress>,
  session: SessionRecord,
  sessionAttempts: readonly Attempt[],
): Record<string, SkillProgress> {
  if (session.mode === 'review' || sessionAttempts.length === 0) return skills
  const complete = session.attemptIds.length >= session.total
  const next = { ...skills }
  for (const [skillId, t] of tallyBySkill(sessionAttempts)) {
    const cur = next[skillId] ?? emptySkill(skillId)
    const from = atLeast(cur.level, 'attempted')
    const level = session.mode === 'practice' ? practiceLevel(from, t) : quizLevel(from, t, complete)
    if (level !== cur.level) next[skillId] = { ...cur, level }
  }
  return next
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
    if (s.finishedAt !== null && s.mode !== 'review') events.push({ t: s.finishedAt, order: 1, id: s.id, session: s })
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
