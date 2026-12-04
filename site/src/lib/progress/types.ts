import type { AchievementCategory, Difficulty, GenericMistake, StudentResponse } from '../../engine/types'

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
  /**
   * Older history folded away to keep `attempts` under MAX_ATTEMPTS (state.ts
   * `foldHistory`): replays start from these skills instead of from nothing,
   * so trimming old answers never changes a level. Absent until the first fold.
   */
  baseline?: ProgressBaseline
  /**
   * ms epoch of the earliest first visit known for this learner, on any of their devices: My
   * progress's Days active calendar starts there. Each browser keeps its own (preferences.ts); sync
   * puts it here and a merge keeps the earlier one, so a second device signed into the same account
   * starts its calendar on the same day (the API must keep the field: server/progress.ts,
   * sanitizeProgressState). Absent until the progress first syncs.
   */
  firstVisit?: number
}

/** What the folded-away history added up to. */
export interface ProgressBaseline {
  /** ms epoch: every answer at or before it, and every session that ended at or before it, is counted in `skills` */
  at: number
  /** every skill as it stood at `at` */
  skills: Record<string, SkillProgress>
  /** when folded sets and tests were finished (weekly streak; saved before Nov 2026: only those that moved a level up); two per day at most */
  ups: number[]
}

export interface VideoProgress {
  lessonId: string
  /**
   * how much of the video has been played, in seconds of the video (the name is from when it was the
   * furthest point): a jump ahead adds nothing; never more than watchedSec × MAX_PLAYBACK_RATE or the
   * length (videoRule.ts)
   */
  maxWatchedSec: number
  /** total seconds of real playback (for "time spent") */
  watchedSec: number
  /** where the player was at the last report (the resume point) */
  lastPositionSec: number
  durationSec: number
  /** at least 90 % of it played (videoRule.ts); kept once set, also through a replacement video */
  completed: boolean
  updatedAt: number
  /**
   * every local day it was played on ("YYYY-MM-DD" on the device that played it), with the last
   * time and the seconds played that day: Days active and the activity log count each one, so a day
   * spent only watching keeps its square when the video plays again later (videoDays.ts). Absent
   * while nothing was played; a record saved before Dec 2026 reads as played on its last day.
   */
  days?: Record<string, VideoDay>
}

/** One local day a lesson video was played on. */
export interface VideoDay {
  /** ms epoch of the last playback that day */
  at: number
  /** seconds of real playback that day (with `total`, up to the end of that day) */
  sec: number
  /**
   * Set when `sec` is all the video's time played up to that day, earlier days included: the one
   * day of a record saved before Dec 2026, or by an older version of the app, which kept only a
   * running total. That day's own share is what the days before it don't already count
   * (videoDays.ts videoDayShares), so a merge with a copy that has those days counts no minute twice.
   */
  total?: true
}

/** 'quiz' is legacy (lesson quizzes were removed) — still read for old saved data, never started. */
export type SessionMode = 'practice' | 'quiz' | 'review' | 'unit-test' | 'exam' | 'challenge'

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
  /** quizzes: Ontario-style marks, overall and per achievement-chart category */
  marks?: QuizMarks
  /** practice: the one missed question was redeemed by a correct bonus question (Khan rule) */
  bonusRedeemed?: boolean
  /** what the session covered when it isn't a single lesson (skill practice, unit test, exam, challenge) */
  scope?: { kind: 'lesson' | 'skill' | 'unit' | 'course'; id: string }
  /** unit tests can also be taken untimed for practice (no mastery effect) */
  variant?: 'timed' | 'untimed'
}

export interface CategoryMarks {
  earned: number
  possible: number
}

/** Marks for a finished quiz. Ontario level from percent: <50 R, 50–59 1, 60–69 2, 70–79 3, 80–100 4. */
export interface QuizMarks {
  earned: number
  possible: number
  byCategory: Partial<Record<AchievementCategory, CategoryMarks>>
  /** exam: marks per part (one part per unit) */
  byPart?: Record<string, CategoryMarks>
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
  /** spaced review: 0 = none scheduled; 1, 2, 3 = next review ~1 day, ~1 week, ~3 weeks after the last success */
  reviewStage?: number
  /** ms epoch when this skill is next due for spaced review */
  nextReviewAt?: number
  /** first time this skill reached Proficient or higher (weekly streak) */
  firstProficientAt?: number
}

export const MAX_ATTEMPTS = 3000

export interface Account {
  username: string
  createdAt: number
  /**
   * True only for an account that passes the server's admin gate (GET /api/me, sign-in and
   * change-password answer `account.admin: true`); absent for everyone else. Kept in the
   * 'tangent.account' hint so the account menu shows "Admin dashboard" straight away, and refreshed
   * from /api/me on start-up. Only a hint for the menu: the dashboard asks the admin API itself.
   */
  admin?: true
}

export type SyncStatus = 'local-only' | 'syncing' | 'synced' | 'offline' | 'error'
