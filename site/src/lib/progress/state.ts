/**
 * Constructing, validating and trimming ProgressState values. Pure helpers
 * shared by the store, the merge and sync code.
 */
import type { AchievementCategory, Difficulty, GenericMistake, StudentResponse } from '../../engine/types'
import { uuid } from './ids'
import { MASTERY_LEVELS, MAX_REVIEW_STAGE, needsSchedule, recomputeSkills } from './mastery'
import {
  MAX_ATTEMPTS,
  type Attempt,
  type AttemptPart,
  type CategoryMarks,
  type MasteryLevel,
  type QuizMarks,
  type ProgressState,
  type SessionMode,
  type SessionRecord,
  type SkillProgress,
  type VideoProgress,
} from './types'

/** Correct attempts newer than this many keep their question snapshots; older ones are slimmed. */
export const KEEP_CORRECT_SNAPSHOTS = 500

export function createEmptyProgress(deviceId: string = uuid(), now: number = Date.now()): ProgressState {
  return { schemaVersion: 1, deviceId, updatedAt: now, videos: {}, attempts: [], sessions: [], skills: {} }
}

// ---------------------------------------------------------------------------
// Validation. Data comes from localStorage or the server, so treat it as untrusted.
// ---------------------------------------------------------------------------

type Rec = Record<string, unknown>

const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback = 0): number => (isFiniteNumber(v) ? v : fallback)

const MODES: readonly SessionMode[] = ['practice', 'quiz', 'review']
const isMode = (v: unknown): v is SessionMode => typeof v === 'string' && (MODES as readonly string[]).includes(v)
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
  if (typeof v.misconceptionId === 'string') part.misconceptionId = v.misconceptionId
  if (typeof v.misconceptionLabel === 'string') part.misconceptionLabel = v.misconceptionLabel
  if (isGeneric(v.generic)) part.generic = v.generic
  return part
}

function coerceDifficulty(v: unknown): Difficulty {
  return v === 2 || v === 3 ? v : 1
}

export function coerceAttempt(v: unknown): Attempt | null {
  if (!isRecord(v)) return null
  if (typeof v.id !== 'string' || !isFiniteNumber(v.ts) || typeof v.skillId !== 'string' || typeof v.correct !== 'boolean') return null
  const a: Attempt = {
    id: v.id,
    ts: v.ts,
    sessionId: str(v.sessionId),
    mode: isMode(v.mode) ? v.mode : 'practice',
    lessonId: str(v.lessonId),
    skillId: v.skillId,
    seed: num(v.seed),
    difficulty: coerceDifficulty(v.difficulty),
    correct: v.correct,
    timeSec: Math.max(0, num(v.timeSec)),
    parts: Array.isArray(v.parts) ? v.parts.map(coercePart).filter((p): p is AttemptPart => p !== null) : [],
    stemSnapshot: str(v.stemSnapshot),
  }
  if (typeof v.targetMisconception === 'string') a.targetMisconception = v.targetMisconception
  if (typeof v.usedHint === 'boolean') a.usedHint = v.usedHint
  return a
}

export const ACHIEVEMENT_CATEGORIES: readonly AchievementCategory[] = ['KU', 'APP', 'TH', 'COM']

function coerceCategoryMarks(v: unknown): CategoryMarks | null {
  if (!isRecord(v) || !isFiniteNumber(v.earned) || !isFiniteNumber(v.possible) || v.possible <= 0) return null
  return { earned: Math.min(v.possible, Math.max(0, v.earned)), possible: v.possible }
}

/** Validate quiz marks (from the quiz page or storage): positive totals, earned clamped to [0, possible]. */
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
  return { ...total, byCategory }
}

export function coerceSession(v: unknown): SessionRecord | null {
  if (!isRecord(v) || typeof v.id !== 'string' || !isMode(v.mode) || !isFiniteNumber(v.startedAt)) return null
  const attemptIds = Array.isArray(v.attemptIds) ? v.attemptIds.filter((x): x is string => typeof x === 'string') : []
  const s: SessionRecord = {
    id: v.id,
    mode: v.mode,
    lessonId: typeof v.lessonId === 'string' ? v.lessonId : null,
    startedAt: v.startedAt,
    finishedAt: isFiniteNumber(v.finishedAt) ? v.finishedAt : null,
    total: Math.max(0, Math.floor(num(v.total)), attemptIds.length),
    correct: Math.max(0, Math.floor(num(v.correct))),
    attemptIds,
  }
  if (isFiniteNumber(v.timeLimitSec)) s.timeLimitSec = v.timeLimitSec
  if (typeof v.timedOut === 'boolean') s.timedOut = v.timedOut
  const marks = v.marks === undefined ? null : coerceMarks(v.marks)
  if (marks) s.marks = marks
  if (v.bonusRedeemed === true) s.bonusRedeemed = true
  return s
}

export function coerceVideo(lessonId: string, v: unknown): VideoProgress | null {
  if (!isRecord(v)) return null
  const durationSec = Math.max(0, num(v.durationSec))
  const maxWatchedSec = Math.max(0, num(v.maxWatchedSec))
  return {
    lessonId,
    maxWatchedSec,
    watchedSec: Math.max(0, num(v.watchedSec)),
    lastPositionSec: Math.max(0, num(v.lastPositionSec)),
    durationSec,
    completed: v.completed === true,
    updatedAt: num(v.updatedAt),
  }
}

function coerceSkill(skillId: string, v: unknown): SkillProgress | null {
  if (!isRecord(v) || !isLevel(v.level)) return null
  if (!isFiniteNumber(v.correct) || !isFiniteNumber(v.total) || !isFiniteNumber(v.streak) || !isFiniteNumber(v.lastSeen)) return null
  if (!isRecord(v.misconceptions) || !Array.isArray(v.openMisconceptions)) return null
  const misconceptions: Record<string, number> = {}
  for (const [k, n] of Object.entries(v.misconceptions)) if (isFiniteNumber(n)) misconceptions[k] = n
  const sk: SkillProgress = {
    skillId,
    level: v.level,
    correct: v.correct,
    total: v.total,
    streak: v.streak,
    lastSeen: v.lastSeen,
    misconceptions,
    openMisconceptions: v.openMisconceptions.filter((x): x is string => typeof x === 'string'),
  }
  const stage = v.reviewStage
  if (isFiniteNumber(stage) && Number.isInteger(stage) && stage >= 1 && stage <= MAX_REVIEW_STAGE && isFiniteNumber(v.nextReviewAt)) {
    sk.reviewStage = stage
    sk.nextReviewAt = v.nextReviewAt
  }
  return sk
}

const byTsThenId = (a: Attempt, b: Attempt) => a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * Validate an untrusted value into a ProgressState, or null if it isn't one
 * we understand (wrong schema, missing device id). Bad individual records are
 * dropped; skills are recomputed if their stored copy is unusable.
 */
export function normalizeProgress(raw: unknown): ProgressState | null {
  if (!isRecord(raw) || raw.schemaVersion !== 1 || typeof raw.deviceId !== 'string' || raw.deviceId === '') return null

  const seenAttempts = new Set<string>()
  const attempts: Attempt[] = []
  for (const v of Array.isArray(raw.attempts) ? raw.attempts : []) {
    const a = coerceAttempt(v)
    if (a && !seenAttempts.has(a.id)) {
      seenAttempts.add(a.id)
      attempts.push(a)
    }
  }
  attempts.sort(byTsThenId)

  const seenSessions = new Set<string>()
  const sessions: SessionRecord[] = []
  for (const v of Array.isArray(raw.sessions) ? raw.sessions : []) {
    const s = coerceSession(v)
    if (s && !seenSessions.has(s.id)) {
      seenSessions.add(s.id)
      sessions.push(s)
    }
  }

  const videos: Record<string, VideoProgress> = {}
  if (isRecord(raw.videos)) {
    for (const [lessonId, v] of Object.entries(raw.videos)) {
      const video = coerceVideo(lessonId, v)
      if (video) videos[lessonId] = video
    }
  }

  let skills: Record<string, SkillProgress> | null = isRecord(raw.skills) ? {} : null
  if (skills && isRecord(raw.skills)) {
    for (const [skillId, v] of Object.entries(raw.skills)) {
      const sk = coerceSkill(skillId, v)
      if (!sk) {
        skills = null
        break
      }
      skills[skillId] = sk
    }
  }
  if (skills && attempts.some((a) => !skills?.[a.skillId])) skills = null
  // saved before spaced review existed: rebuild so Proficient+ skills get their schedule
  if (skills && Object.values(skills).some(needsSchedule)) skills = null

  const base = { attempts: capAttempts(attempts), sessions }
  return {
    schemaVersion: 1,
    deviceId: raw.deviceId,
    updatedAt: num(raw.updatedAt),
    videos,
    attempts: compactSnapshots(base.attempts),
    sessions,
    skills: skills ?? recomputeSkills(base),
  }
}

// ---------------------------------------------------------------------------
// Size control
// ---------------------------------------------------------------------------

/**
 * Keep at most `max` attempts (order preserved), dropping the oldest correct
 * ones first, then the oldest wrong ones. Returns the input when under the cap.
 */
export function capAttempts(attempts: Attempt[], max: number = MAX_ATTEMPTS): Attempt[] {
  const excess = attempts.length - max
  if (excess <= 0) return attempts
  const drop = new Set<number>()
  for (let i = 0; i < attempts.length && drop.size < excess; i++) if (attempts[i].correct) drop.add(i)
  for (let i = 0; i < attempts.length && drop.size < excess; i++) drop.add(i)
  return attempts.filter((_, i) => !drop.has(i))
}

function hasSnapshots(a: Attempt): boolean {
  return a.stemSnapshot !== '' || a.parts.some((p) => p.promptSnapshot !== '')
}

/**
 * Question snapshots only matter for the mistakes log, so correct attempts
 * beyond the newest `keep` lose them (keeps the state well under the server's
 * body limit). Deterministic, so two devices compact identically.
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
      out[i] = { ...a, stemSnapshot: '', parts: a.parts.map((p) => ({ ...p, promptSnapshot: '' })) }
      changed = true
    }
  }
  return changed ? out : attempts
}

/** Cap + compact in one go. */
export function trimAttempts(attempts: Attempt[]): Attempt[] {
  return compactSnapshots(capAttempts(attempts))
}

/** Latest timestamp anywhere in the state (used to keep the store's clock monotonic). */
export function latestStamp(s: ProgressState): number {
  let t = 0
  for (const a of s.attempts) if (a.ts > t) t = a.ts
  for (const x of s.sessions) {
    if (x.startedAt > t) t = x.startedAt
    if (x.finishedAt !== null && x.finishedAt > t) t = x.finishedAt
  }
  return t
}
