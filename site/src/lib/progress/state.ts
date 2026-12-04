/**
 * Constructing, validating and trimming ProgressState values. Pure helpers
 * shared by the store, the merge and sync code.
 */
import type { AchievementCategory, Difficulty, GenericMistake, StudentResponse } from '../../engine/types'
import { uuid } from './ids'
import { MASTERY_LEVELS, MAX_REVIEW_STAGE, needsFirstProficient, needsSchedule, recomputeSkills, replayProgress } from './mastery'
import {
  MAX_ATTEMPTS,
  type Attempt,
  type AttemptPart,
  type CategoryMarks,
  type MasteryLevel,
  type ProgressBaseline,
  type QuizMarks,
  type ProgressState,
  type SessionMode,
  type SessionRecord,
  type SkillProgress,
  type VideoProgress,
} from './types'
import { coerceVideoDays, videoDays } from './videoDays'
import { boundedPlayedSec, isVideoWatched, savedWatchedStands } from './videoRule'

/** Correct attempts newer than this many keep their question snapshots; older ones are slimmed. */
export const KEEP_CORRECT_SNAPSHOTS = 500
/** A fold (`foldHistory`) leaves this much room under MAX_ATTEMPTS, so folds — and the replay each one runs — are rare. */
export const FOLD_HEADROOM = 500
/** Sessions kept at most. Past it, the oldest ones already folded into the baseline go first. */
export const MAX_SESSIONS = 2000
/** Answers one session may list (the longest real one, the exam, has about 40). */
export const MAX_SESSION_ATTEMPTS = 500
/** Accepted clock skew: a timestamp more than this far in the future is treated as corrupt. */
export const MAX_FUTURE_MS = 24 * 60 * 60 * 1000
/** Review dates are set up to 21 days after a success, so they may lie this far ahead. */
const MAX_REVIEW_AHEAD_MS = 60 * 24 * 60 * 60 * 1000
/** Moments kept for the weekly streak after folding (the ends of folded sets and tests). */
const MAX_BASELINE_UPS = 1500

export function createEmptyProgress(deviceId: string = uuid(), now: number = Date.now()): ProgressState {
  return { schemaVersion: 1, deviceId, updatedAt: now, videos: {}, attempts: [], sessions: [], skills: {} }
}

// ---------------------------------------------------------------------------
// Validation. Data comes from localStorage, the server or an imported file,
// so treat it as untrusted: no throwing, no prototype keys, no absurd times.
// ---------------------------------------------------------------------------

type Rec = Record<string, unknown>

const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback = 0): number => (isFiniteNumber(v) ? v : fallback)

/**
 * A string that is safe as a key of a plain object: not "__proto__",
 * "constructor", "toString" or any other Object.prototype name (those would
 * change the object's prototype or read inherited functions), and not huge.
 */
export function isSafeKey(v: unknown, max = 200): v is string {
  return typeof v === 'string' && v.length <= max && !(v in Object.prototype)
}

/** Ids of records: a non-empty safe string. */
const isId = (v: unknown): v is string => isSafeKey(v, 128) && v !== ''

/** Valid times are 1970 … now + MAX_FUTURE_MS (beyond ±8.64e15 a Date can't even be printed). */
interface Clock {
  latest: number
}
const clockAt = (now: number): Clock => ({ latest: (Number.isFinite(now) ? now : Date.now()) + MAX_FUTURE_MS })
const isTime = (v: unknown, c: Clock, ahead = 0): v is number => isFiniteNumber(v) && v >= 0 && v <= c.latest + ahead

export const SESSION_MODES: readonly SessionMode[] = ['practice', 'quiz', 'review', 'unit-test', 'exam', 'challenge']
export const isKnownMode = (v: unknown): v is SessionMode => typeof v === 'string' && (SESSION_MODES as readonly string[]).includes(v)
/**
 * A mode written by a newer version of the app. Such records are kept (so a
 * merge or sync on an older device never deletes them) but mastery ignores
 * their session ends and the UI skips them where it lists modes.
 */
const FUTURE_MODE = /^[a-z][a-z0-9-]{1,31}$/
const isMode = (v: unknown): v is SessionMode => isKnownMode(v) || (typeof v === 'string' && FUTURE_MODE.test(v) && isSafeKey(v))
const isLevel = (v: unknown): v is MasteryLevel => typeof v === 'string' && (MASTERY_LEVELS as readonly string[]).includes(v)
const GENERIC: readonly GenericMistake[] = ['sign', 'factor', 'rounding', 'unsimplified', 'unparseable', 'blank', 'partial-set', 'wrong-order']
const isGeneric = (v: unknown): v is GenericMistake => typeof v === 'string' && (GENERIC as readonly string[]).includes(v)

function coerceResponse(v: unknown): StudentResponse | null {
  if (!isRecord(v)) return null
  switch (v.kind) {
    case 'numeric':
    case 'expression':
    case 'set':
      return typeof v.latex === 'string' ? { kind: v.kind, latex: v.latex } : null
    case 'choice':
      return typeof v.choiceId === 'string' ? { kind: 'choice', choiceId: v.choiceId } : null
    case 'tuple':
      return Array.isArray(v.latex) && v.latex.every((x) => typeof x === 'string') ? { kind: 'tuple', latex: v.latex as string[] } : null
    default:
      return null
  }
}

function coercePart(v: unknown): AttemptPart | null {
  if (!isRecord(v) || typeof v.partId !== 'string' || typeof v.correct !== 'boolean') return null
  const part: AttemptPart = {
    partId: v.partId,
    promptSnapshot: str(v.promptSnapshot),
    correct: v.correct,
    response: coerceResponse(v.response),
    responseLatex: str(v.responseLatex),
    correctLatex: str(v.correctLatex),
  }
  // misconception ids become object keys (counts per misconception)
  if (isId(v.misconceptionId)) part.misconceptionId = v.misconceptionId
  if (typeof v.misconceptionLabel === 'string') part.misconceptionLabel = v.misconceptionLabel
  if (isGeneric(v.generic)) part.generic = v.generic
  return part
}

function coerceDifficulty(v: unknown): Difficulty {
  return v === 2 || v === 3 ? v : 1
}

export function coerceAttempt(v: unknown, now: number = Date.now()): Attempt | null {
  if (!isRecord(v)) return null
  if (!isId(v.id) || !isTime(v.ts, clockAt(now)) || !isId(v.skillId) || typeof v.correct !== 'boolean') return null
  const a: Attempt = {
    id: v.id,
    ts: v.ts,
    sessionId: isSafeKey(v.sessionId) ? v.sessionId : '',
    mode: isMode(v.mode) ? v.mode : 'practice',
    lessonId: isSafeKey(v.lessonId) ? v.lessonId : '',
    skillId: v.skillId,
    seed: num(v.seed),
    difficulty: coerceDifficulty(v.difficulty),
    correct: v.correct,
    timeSec: Math.max(0, num(v.timeSec)),
    parts: Array.isArray(v.parts) ? v.parts.slice(0, 20).map(coercePart).filter((p): p is AttemptPart => p !== null) : [],
    stemSnapshot: str(v.stemSnapshot),
  }
  if (isId(v.targetMisconception)) a.targetMisconception = v.targetMisconception
  if (typeof v.usedHint === 'boolean') a.usedHint = v.usedHint
  return a
}

export const ACHIEVEMENT_CATEGORIES: readonly AchievementCategory[] = ['KU', 'APP', 'TH', 'COM']

function coerceCategoryMarks(v: unknown): CategoryMarks | null {
  if (!isRecord(v) || !isFiniteNumber(v.earned) || !isFiniteNumber(v.possible) || v.possible <= 0) return null
  return { earned: Math.min(v.possible, Math.max(0, v.earned)), possible: v.possible }
}

/** Most parts an exam's `byPart` may hold (one per unit; anything beyond is junk). */
const MAX_PARTS = 32

/** Validate test/exam marks (from the page or storage): positive totals, earned clamped to [0, possible]. */
export function coerceMarks(v: unknown): QuizMarks | null {
  const total = coerceCategoryMarks(v)
  if (!total || !isRecord(v)) return null
  const byCategory: QuizMarks['byCategory'] = {}
  if (isRecord(v.byCategory)) {
    for (const cat of ACHIEVEMENT_CATEGORIES) {
      const m = coerceCategoryMarks(v.byCategory[cat])
      if (m) byCategory[cat] = m
    }
  }
  const marks: QuizMarks = { ...total, byCategory }
  if (isRecord(v.byPart)) {
    const byPart: Record<string, CategoryMarks> = {}
    let n = 0
    for (const [partId, raw] of Object.entries(v.byPart)) {
      const m = coerceCategoryMarks(raw)
      if (!m || !isId(partId) || partId.length > 64) continue
      byPart[partId] = m
      if (++n >= MAX_PARTS) break
    }
    if (n > 0) marks.byPart = byPart
  }
  return marks
}

const SCOPE_KINDS: readonly string[] = ['lesson', 'skill', 'unit', 'course']

function coerceScope(v: unknown): SessionRecord['scope'] | undefined {
  if (!isRecord(v) || typeof v.kind !== 'string' || !SCOPE_KINDS.includes(v.kind) || !isId(v.id)) return undefined
  return { kind: v.kind as NonNullable<SessionRecord['scope']>['kind'], id: v.id }
}

export function coerceSession(v: unknown, now: number = Date.now()): SessionRecord | null {
  const clock = clockAt(now)
  if (!isRecord(v) || !isId(v.id) || !isMode(v.mode) || !isTime(v.startedAt, clock)) return null
  // a finish time that is set but impossible means the record is corrupt
  if (v.finishedAt !== null && v.finishedAt !== undefined && !isTime(v.finishedAt, clock)) return null
  const attemptIds = Array.isArray(v.attemptIds) ? v.attemptIds.filter((x): x is string => typeof x === 'string').slice(0, MAX_SESSION_ATTEMPTS) : []
  const total = Math.min(MAX_SESSION_ATTEMPTS, Math.max(0, Math.floor(num(v.total)), attemptIds.length))
  const s: SessionRecord = {
    id: v.id,
    mode: v.mode,
    lessonId: isSafeKey(v.lessonId) ? v.lessonId : null,
    startedAt: v.startedAt,
    finishedAt: isTime(v.finishedAt, clock) ? v.finishedAt : null,
    total,
    correct: Math.min(total, Math.max(0, Math.floor(num(v.correct)))),
    attemptIds,
  }
  if (isFiniteNumber(v.timeLimitSec) && v.timeLimitSec > 0) s.timeLimitSec = v.timeLimitSec
  if (typeof v.timedOut === 'boolean') s.timedOut = v.timedOut
  const marks = v.marks === undefined ? null : coerceMarks(v.marks)
  if (marks) s.marks = marks
  if (v.bonusRedeemed === true) s.bonusRedeemed = true
  const scope = coerceScope(v.scope)
  if (scope) s.scope = scope
  if (v.variant === 'timed' || v.variant === 'untimed') s.variant = v.variant
  return s
}

/**
 * A saved video record, made to follow the video rule (videoRule.ts). `maxWatchedSec` is brought
 * within what the time played covers at the fastest speed and within the length: records saved
 * before Nov 2026 held the furthest point reached, which seeking moved, so one whose learner jumped
 * to the end and let it play reads as barely started rather than nearly done. A saved "watched"
 * stands unless it was earned that way (videoRule.ts savedWatchedStands), so one watched at 2x, or
 * finished before its video was replaced by a longer one, is kept; and numbers that meet the rule
 * count as watched. The days it was played on are checked (videoDays.ts); a record saved before
 * Dec 2026 has none and gets its last update's day, the one day it was counted on until then, with its
 * running total of time played (marked as one: VideoDay.total). Loading a
 * record saved this way (or merged, merge.ts) gives it back unchanged.
 */
export function coerceVideo(lessonId: string, v: unknown, now: number = Date.now()): VideoProgress | null {
  if (!isRecord(v)) return null
  const clock = clockAt(now)
  const durationSec = Math.max(0, num(v.durationSec))
  const watchedSec = Math.max(0, num(v.watchedSec))
  const saved = { maxWatchedSec: Math.max(0, num(v.maxWatchedSec)), watchedSec, durationSec }
  const maxWatchedSec = boundedPlayedSec(saved)
  const completed = (v.completed === true && savedWatchedStands(saved)) || isVideoWatched({ maxWatchedSec, watchedSec, durationSec })
  const out: VideoProgress = {
    lessonId,
    maxWatchedSec,
    watchedSec,
    lastPositionSec: Math.max(0, num(v.lastPositionSec)),
    durationSec,
    completed,
    updatedAt: isTime(v.updatedAt, clock) ? v.updatedAt : 0,
  }
  const days = coerceVideoDays(v.days, (t): t is number => isTime(t, clock)) ?? videoDays(out)
  if (v.days !== undefined || Object.keys(days).length > 0) out.days = days
  return out
}

function coerceSkill(skillId: string, v: unknown, clock: Clock): SkillProgress | null {
  if (!isRecord(v) || !isLevel(v.level)) return null
  if (!isFiniteNumber(v.correct) || !isFiniteNumber(v.total) || !isFiniteNumber(v.streak) || !isTime(v.lastSeen, clock)) return null
  if (!isRecord(v.misconceptions) || !Array.isArray(v.openMisconceptions)) return null
  const misconceptions: Record<string, number> = {}
  for (const [k, n] of Object.entries(v.misconceptions)) if (isId(k) && isFiniteNumber(n)) misconceptions[k] = n
  const sk: SkillProgress = {
    skillId,
    level: v.level,
    correct: v.correct,
    total: v.total,
    streak: v.streak,
    lastSeen: v.lastSeen,
    misconceptions,
    openMisconceptions: v.openMisconceptions.filter((x): x is string => isId(x)).slice(0, 50),
  }
  const stage = v.reviewStage
  if (isFiniteNumber(stage) && Number.isInteger(stage) && stage >= 1 && stage <= MAX_REVIEW_STAGE && isTime(v.nextReviewAt, clock, MAX_REVIEW_AHEAD_MS)) {
    sk.reviewStage = stage
    sk.nextReviewAt = v.nextReviewAt
  }
  if (isTime(v.firstProficientAt, clock)) sk.firstProficientAt = v.firstProficientAt
  return sk
}

/** Skills keyed by id; null when any record is unusable (the caller then recomputes them). */
function coerceSkills(raw: unknown, clock: Clock): Record<string, SkillProgress> | null {
  if (!isRecord(raw)) return null
  const skills: Record<string, SkillProgress> = {}
  for (const [skillId, v] of Object.entries(raw)) {
    if (!isId(skillId)) return null
    const sk = coerceSkill(skillId, v, clock)
    if (!sk) return null
    skills[skillId] = sk
  }
  return skills
}

function coerceBaseline(v: unknown, clock: Clock): ProgressBaseline | undefined {
  if (!isRecord(v) || !isTime(v.at, clock)) return undefined
  const skills = coerceSkills(v.skills, clock)
  if (!skills) return undefined
  const ups = Array.isArray(v.ups) ? v.ups.filter((t): t is number => isTime(t, clock)) : []
  return { at: v.at, skills, ups: compactUps(ups) }
}

const byTsThenId = (a: Attempt, b: Attempt) => a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/** Drop sessions past MAX_SESSIONS: empty unfinished ones first, then those already folded into the baseline, then the oldest. */
function capSessions(sessions: SessionRecord[], baseline: ProgressBaseline | undefined, max = MAX_SESSIONS): SessionRecord[] {
  const excess = sessions.length - max
  if (excess <= 0) return sessions
  const at = baseline?.at ?? Number.NEGATIVE_INFINITY
  const rank = (x: SessionRecord) => (x.finishedAt === null && x.attemptIds.length === 0 ? 0 : x.finishedAt !== null && x.finishedAt <= at ? 1 : 2)
  const order = sessions.map((_, i) => i).sort((i, j) => rank(sessions[i]) - rank(sessions[j]) || sessions[i].startedAt - sessions[j].startedAt || i - j)
  const drop = new Set(order.slice(0, excess))
  return sessions.filter((_, i) => !drop.has(i))
}

/**
 * Validate an untrusted value into a ProgressState, or null if it isn't one
 * we understand (wrong schema, missing device id). Bad individual records are
 * dropped — including records stamped in the future (more than a day of clock
 * skew) or before 1970, and ids that are Object.prototype names; skills are
 * recomputed if their stored copy is unusable. Never throws.
 */
export function normalizeProgress(raw: unknown, now: number = Date.now()): ProgressState | null {
  if (!isRecord(raw) || raw.schemaVersion !== 1 || !isId(raw.deviceId)) return null
  const clock = clockAt(now)

  const seenAttempts = new Set<string>()
  const attempts: Attempt[] = []
  for (const v of Array.isArray(raw.attempts) ? raw.attempts : []) {
    const a = coerceAttempt(v, now)
    if (a && !seenAttempts.has(a.id)) {
      seenAttempts.add(a.id)
      attempts.push(a)
    }
  }
  attempts.sort(byTsThenId)

  const seenSessions = new Set<string>()
  const sessions: SessionRecord[] = []
  for (const v of Array.isArray(raw.sessions) ? raw.sessions : []) {
    const s = coerceSession(v, now)
    if (s && !seenSessions.has(s.id)) {
      seenSessions.add(s.id)
      sessions.push(s)
    }
  }

  const videos: Record<string, VideoProgress> = {}
  if (isRecord(raw.videos)) {
    for (const [lessonId, v] of Object.entries(raw.videos)) {
      if (!isId(lessonId)) continue
      const video = coerceVideo(lessonId, v, now)
      if (video) videos[lessonId] = video
    }
  }

  let skills = coerceSkills(raw.skills, clock)
  if (skills && attempts.some((a) => !Object.hasOwn(skills as object, a.skillId))) skills = null
  // saved before spaced review / firstProficientAt existed: rebuild so Proficient+ skills get them
  if (skills && Object.values(skills).some((sk) => needsSchedule(sk) || needsFirstProficient(sk))) skills = null

  const baseline = coerceBaseline(raw.baseline, clock)
  const history = trimHistory({ attempts, sessions: capSessions(sessions, baseline), baseline })
  const out: ProgressState = {
    schemaVersion: 1,
    deviceId: raw.deviceId,
    updatedAt: isTime(raw.updatedAt, clock) ? raw.updatedAt : 0,
    videos,
    attempts: history.attempts,
    sessions: history.sessions,
    skills: skills ?? recomputeSkills(history),
  }
  if (history.baseline) out.baseline = history.baseline
  if (isTime(raw.firstVisit, clock) && raw.firstVisit > 0) out.firstVisit = raw.firstVisit
  return out
}

/**
 * `s` carrying the earlier of its first visit and `visit` (this browser's, preferences.ts; null when
 * none is known). The same object when nothing changes.
 */
export function withFirstVisit(s: ProgressState, visit: number | null): ProgressState {
  if (visit === null || !(visit > 0) || (s.firstVisit !== undefined && s.firstVisit <= visit)) return s
  return { ...s, firstVisit: visit }
}

// ---------------------------------------------------------------------------
// Size control
// ---------------------------------------------------------------------------

/** Answers, sessions and the folded-away part of them: everything a replay reads. */
export interface History {
  attempts: Attempt[]
  sessions: SessionRecord[]
  baseline?: ProgressBaseline
}

/** Sorted, de-duplicated streak moments: the first and last of each UTC day (enough for local weeks), newest kept. */
export function compactUps(ups: readonly number[]): number[] {
  const byDay = new Map<number, [number, number]>()
  for (const t of ups) {
    if (!Number.isFinite(t)) continue
    const day = Math.floor(t / 86_400_000)
    const cur = byDay.get(day)
    byDay.set(day, cur ? [Math.min(cur[0], t), Math.max(cur[1], t)] : [t, t])
  }
  const out = [...new Set([...byDay.values()].flat())].sort((a, b) => a - b)
  return out.length > MAX_BASELINE_UPS ? out.slice(-MAX_BASELINE_UPS) : out
}

/**
 * Keeps `attempts` under `max` without changing what replays compute
 * (levels, level changes) or the weekly streak. Instead of forgetting the
 * oldest answers, it folds them into `baseline`: the skills as they stood at
 * a cut-off time, plus when the folded sets and tests were finished. The cut-off
 * never falls inside a finished session, so a session's end is always folded
 * (or replayed) together with every one of its answers. Wrong answers older
 * than the cut-off stay while there is room (the mistakes log reads them;
 * replays skip them). Returns the input unchanged when it is under the cap.
 */
export function foldHistory(h: History, max: number = MAX_ATTEMPTS): History {
  if (h.attempts.length <= max) return h
  const target = Math.max(1, max - Math.min(FOLD_HEADROOM, Math.floor(max / 2)))
  const attempts = [...h.attempts].sort(byTsThenId)
  const prevAt = h.baseline?.at ?? Number.NEGATIVE_INFINITY
  const live = attempts.filter((a) => a.ts > prevAt)

  let cut = prevAt
  const excess = live.length - target
  if (excess > 0) {
    let t = live[excess - 1].ts
    // each finished session spans [its first answer, its end); the cut may not fall inside one
    const first = new Map<string, number>()
    for (const a of live) if (!first.has(a.sessionId)) first.set(a.sessionId, a.ts)
    const spans: [number, number][] = []
    for (const x of h.sessions) {
      const start = first.get(x.id)
      if (start !== undefined && x.finishedAt !== null && x.finishedAt > start) spans.push([start, x.finishedAt])
    }
    for (let moved = true; moved; ) {
      moved = false
      for (const [start, end] of spans) {
        if (start <= t && t < end) {
          t = end
          moved = true
        }
      }
    }
    cut = t
  }

  let baseline = h.baseline
  if (cut > prevAt) {
    const folded = h.sessions.filter((x) => x.finishedAt !== null && x.finishedAt <= cut)
    const r = replayProgress({ attempts: attempts.filter((a) => a.ts <= cut), sessions: folded, baseline: h.baseline })
    // the ends of the newly folded sets and tests, for the weekly streak (selectors.ts streakMoments)
    const ups = [...(h.baseline?.ups ?? [])]
    for (const x of folded) if ((x.finishedAt as number) > prevAt && x.attemptIds.length > 0) ups.push(x.finishedAt as number)
    baseline = { at: cut, skills: r.skills, ups: compactUps(ups) }
  }

  const after = attempts.filter((a) => a.ts > cut)
  const room = Math.max(0, target - after.length)
  const oldWrong = room > 0 ? attempts.filter((a) => a.ts <= cut && !a.correct).slice(-room) : []
  const out: History = { attempts: [...oldWrong, ...after], sessions: h.sessions }
  if (baseline) out.baseline = baseline
  return out
}

function hasSnapshots(a: Attempt): boolean {
  return a.stemSnapshot !== '' || a.parts.some((p) => p.promptSnapshot !== '' || p.response !== null || p.responseLatex !== '' || p.correctLatex !== '')
}

/**
 * Question snapshots and typed answers only matter for the mistakes log, so
 * correct attempts beyond the newest `keep` lose them (keeps the state well
 * under the server's body limit). Deterministic, so two devices compact
 * identically.
 */
export function compactSnapshots(attempts: Attempt[], keep: number = KEEP_CORRECT_SNAPSHOTS): Attempt[] {
  let seenCorrect = 0
  let changed = false
  const out = attempts.slice()
  for (let i = out.length - 1; i >= 0; i--) {
    const a = out[i]
    if (!a.correct) continue
    seenCorrect += 1
    if (seenCorrect > keep && hasSnapshots(a)) {
      out[i] = { ...a, stemSnapshot: '', parts: a.parts.map((p) => ({ ...p, promptSnapshot: '', response: null, responseLatex: '', correctLatex: '' })) }
      changed = true
    }
  }
  return changed ? out : attempts
}

/** Fold + compact in one go (the store after every answer, merges, loading). */
export function trimHistory(h: History): History {
  const folded = foldHistory(h)
  const attempts = compactSnapshots(folded.attempts)
  return attempts === folded.attempts ? folded : { ...folded, attempts }
}

/** Latest timestamp anywhere in the state (used to keep the store's clock monotonic). */
export function latestStamp(s: ProgressState): number {
  let t = 0
  for (const a of s.attempts) if (a.ts > t) t = a.ts
  for (const x of s.sessions) {
    if (x.startedAt > t) t = x.startedAt
    if (x.finishedAt !== null && x.finishedAt > t) t = x.finishedAt
  }
  if (s.baseline && s.baseline.at > t) t = s.baseline.at
  return t
}
