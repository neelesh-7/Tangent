import type { Difficulty, GenericMistake, StudentResponse } from '../../engine/types'

/**
 * Everything we know about one learner. Lives in localStorage (no account
 * needed). If they create an account it is merged with the server copy and
 * kept in sync. Must stay JSON-serializable and reasonably small (cap
 * `attempts` at MAX_ATTEMPTS, dropping the oldest *correct* ones first).
 */
export interface ProgressState {
  schemaVersion: 1
  /** random id for this browser */
  deviceId: string
  /** ms epoch of the last local change */
  updatedAt: number
  videos: Record<string, VideoProgress> // by lessonId
  attempts: Attempt[] // newest last
  sessions: SessionRecord[] // practice sets, quizzes, reviews
  skills: Record<string, SkillProgress> // by skillId
}

export interface VideoProgress {
  lessonId: string
  /** furthest second watched (monotonic) */
  maxWatchedSec: number
  /** total seconds of real playback (for "time spent") */
  watchedSec: number
  lastPositionSec: number
  durationSec: number
  completed: boolean // watched >= 90%
  updatedAt: number
}

export type SessionMode = 'practice' | 'quiz' | 'review'

/** One answered problem. */
export interface Attempt {
  id: string // uuid
  ts: number
  sessionId: string
  mode: SessionMode
  lessonId: string
  skillId: string
  /** regeneration key */
  seed: number
  difficulty: Difficulty
  targetMisconception?: string
  correct: boolean
  /** seconds spent on this problem */
  timeSec: number
  /** used a hint (practice only) */
  usedHint?: boolean
  /** per-part detail, enough to show the mistakes log even if generator code changes */
  parts: AttemptPart[]
  /** snapshot of the problem stem for the mistakes log (markdown) */
  stemSnapshot: string
}

export interface AttemptPart {
  partId: string
  promptSnapshot: string
  correct: boolean
  response: StudentResponse | null
  /** human-readable version of the student's answer (latex or label) */
  responseLatex: string
  correctLatex: string
  misconceptionId?: string
  misconceptionLabel?: string
  generic?: GenericMistake
}

export interface SessionRecord {
  id: string
  mode: SessionMode
  lessonId: string | null // null for cross-lesson review sessions
  startedAt: number
  finishedAt: number | null
  /** quizzes only */
  timeLimitSec?: number
  timedOut?: boolean
  total: number
  correct: number
  attemptIds: string[]
}

/** Khan-style mastery levels. Points: 0, 0, 50, 80, 100. */
export type MasteryLevel = 'not-started' | 'attempted' | 'familiar' | 'proficient' | 'mastered'

export interface SkillProgress {
  skillId: string
  level: MasteryLevel
  correct: number
  total: number
  /** consecutive correct answers (any mode) */
  streak: number
  lastSeen: number
  /** how many times each misconception was made */
  misconceptions: Record<string, number>
  /** misconceptions made recently and not yet "fixed" by a correct targeted retry */
  openMisconceptions: string[]
}

export const MASTERY_POINTS: Record<MasteryLevel, number> = {
  'not-started': 0,
  attempted: 0,
  familiar: 50,
  proficient: 80,
  mastered: 100,
}

export const MAX_ATTEMPTS = 3000

export interface Account {
  username: string
  createdAt: number
}

export type SyncStatus = 'local-only' | 'syncing' | 'synced' | 'offline' | 'error'
