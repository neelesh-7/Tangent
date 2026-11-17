/**
 * PUBLIC PROGRESS API (contract). Local-first: works with no account;
 * everything persists to localStorage under "tangent.progress.v1".
 *
 * - One in-memory ProgressState; every change produces a new object, so the
 *   snapshot handed to useSyncExternalStore keeps its identity between changes.
 * - Writes are coalesced (WRITE_DELAY_MS) and flushed on pagehide / tab hide.
 * - Other tabs' writes arrive through the 'storage' event and are adopted
 *   (or merged, if this tab has unwritten changes).
 * - Video progress is buffered and committed at most every VIDEO_COMMIT_MS
 *   per lesson (sooner for the first report and on completion), so a playing
 *   video doesn't re-render the app every few seconds.
 */
import { useSyncExternalStore } from 'react'
import { SAME_DURATION_SEC } from '../../content/videoOverride'
import { uuid } from './ids'
import { applyAttemptToSkills, applySessionEnd, bonusApplies } from './mastery'
import { mergeProgress } from './merge'
import { coerceMarks, createEmptyProgress, latestStamp, normalizeProgress, trimHistory } from './state'
import { parseJson, safeStorage } from './storage'
import type { Attempt, ProgressState, QuizMarks, SessionMode, SessionRecord, VideoProgress } from './types'

export const STORAGE_KEY = 'tangent.progress.v1'
/** Where an unreadable saved value is parked (once) before we start fresh, so nothing is silently destroyed. */
export const UNREADABLE_BACKUP_KEY = 'tangent.progress.v1.unreadable'
export const WRITE_DELAY_MS = 200
export const VIDEO_COMMIT_MS = 15_000
export const VIDEO_COMPLETE_RATIO = 0.9
export const MAX_PLAYED_DELTA_SEC = 30
/**
 * Unfinished sessions with no answers older than this are dropped when a new
 * session starts. Timed unit tests and the exam are kept: they record their
 * answers only when handed in, so an empty one may still be running (or due
 * to be handed in automatically when the learner comes back).
 */
export const ABANDONED_SESSION_MS = 6 * 60 * 60 * 1000

/** Why the state changed: this tab's own action, another tab, a whole-state replace (sync), or a reset. */
export type ChangeSource = 'local' | 'external' | 'replace' | 'reset'

let state: ProgressState | null = null
let lastStamp = 0
let writeTimer: ReturnType<typeof setTimeout> | null = null
let unwritten = false
let attached = false
const listeners = new Set<() => void>()
const changeListeners = new Set<(source: ChangeSource) => void>()

interface PendingVideo {
  /** furthest position reported while actually playing */
  maxPos: number
  lastPos: number
  durationSec: number
  playedSec: number
}
const pendingVideo = new Map<string, PendingVideo>()
const lastVideoCommit = new Map<string, number>()
let videoTimer: ReturnType<typeof setTimeout> | null = null

// ---------------------------------------------------------------------------
// Loading & persistence
// ---------------------------------------------------------------------------

function load(): ProgressState {
  const storage = safeStorage()
  const raw = storage.get(STORAGE_KEY)
  if (raw === null) return createEmptyProgress()
  const parsed = normalizeProgress(parseJson(raw))
  if (parsed) return parsed
  if (storage.get(UNREADABLE_BACKUP_KEY) === null) storage.set(UNREADABLE_BACKUP_KEY, raw)
  return createEmptyProgress()
}

function ensure(): ProgressState {
  if (state === null) {
    state = load()
    lastStamp = Math.max(lastStamp, latestStamp(state))
    attachGlobalListeners()
  }
  return state
}

function persist(s: ProgressState): void {
  const storage = safeStorage()
  if (storage.set(STORAGE_KEY, JSON.stringify(s))) return
  // Probably over quota: retry once without question snapshots on correct answers.
  const slim: ProgressState = {
    ...s,
    attempts: s.attempts.map((a) => (a.correct ? { ...a, stemSnapshot: '', parts: a.parts.map((p) => ({ ...p, promptSnapshot: '' })) } : a)),
  }
  storage.set(STORAGE_KEY, JSON.stringify(slim))
}

function cancelWrite(): void {
  if (writeTimer !== null) {
    clearTimeout(writeTimer)
    writeTimer = null
  }
  unwritten = false
}

function writeNow(): void {
  if (writeTimer !== null) {
    clearTimeout(writeTimer)
    writeTimer = null
  }
  if (!unwritten || state === null) return
  unwritten = false
  persist(state)
}

function scheduleWrite(): void {
  unwritten = true
  if (writeTimer === null) writeTimer = setTimeout(writeNow, WRITE_DELAY_MS)
}

function commit(next: ProgressState, source: ChangeSource): void {
  state = next
  if (source === 'external') {
    // another tab already wrote this exact value
  } else if (source === 'reset' || source === 'replace') {
    unwritten = true
    writeNow()
  } else {
    scheduleWrite()
  }
  for (const l of [...listeners]) l()
  for (const l of [...changeListeners]) l(source)
}

/** Monotonic ms clock: never repeats a value, so replay order is unambiguous. */
function stamp(): number {
  const now = Date.now()
  lastStamp = now > lastStamp ? now : lastStamp + 1
  return lastStamp
}

// ---------------------------------------------------------------------------
// Cross-tab + page lifecycle
// ---------------------------------------------------------------------------

function onStorage(e: StorageEvent): void {
  if (e.key !== null && e.key !== STORAGE_KEY) return
  if (state === null) return
  if (e.key === null || e.newValue === null) {
    // storage cleared elsewhere (e.g. site data wiped in another tab)
    pendingVideo.clear()
    cancelWrite()
    commit(createEmptyProgress(), 'external')
    return
  }
  const incoming = normalizeProgress(parseJson(e.newValue))
  if (!incoming) return
  lastStamp = Math.max(lastStamp, latestStamp(incoming))
  if (unwritten && incoming.deviceId === state.deviceId) {
    // both tabs changed things; keep both
    commit(mergeProgress(state, incoming), 'external')
    scheduleWrite()
  } else {
    // storage already holds exactly this value; nothing of ours left to write
    cancelWrite()
    commit(incoming, 'external')
  }
}

function attachGlobalListeners(): void {
  if (attached || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
  attached = true
  window.addEventListener('storage', onStorage)
  window.addEventListener('pagehide', flushProgress)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushProgress()
    })
  }
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

/** Reactive snapshot (useSyncExternalStore). Re-renders on any change. */
export function useProgress(): ProgressState {
  return useSyncExternalStore(subscribe, getProgress, getProgress)
}

/** Non-reactive snapshot. */
export function getProgress(): ProgressState {
  return ensure()
}

export function subscribe(listener: () => void): () => void {
  ensure()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Like subscribe, but tells you where the change came from (sync uses this to ignore other tabs' writes). */
export function subscribeChanges(listener: (source: ChangeSource) => void): () => void {
  ensure()
  changeListeners.add(listener)
  return () => {
    changeListeners.delete(listener)
  }
}

/** Commit buffered video progress and write to storage immediately. */
export function flushProgress(): void {
  if (state === null) return
  commitPendingVideo()
  writeNow()
}

/** False when the browser won't let us save (private mode, storage disabled, quota). */
export function isProgressPersistent(): boolean {
  return safeStorage().persistent
}

/**
 * Video progress for a lesson including anything still buffered, e.g. for
 * the player's resume point. Falls back to the committed value.
 */
export function peekVideoProgress(lessonId: string): VideoProgress | undefined {
  const s = ensure()
  const pend = pendingVideo.get(lessonId)
  return pend ? applyPendingVideo(s.videos[lessonId], lessonId, pend, s.updatedAt) : s.videos[lessonId]
}

// ---------------------------------------------------------------------------
// Video
// ---------------------------------------------------------------------------

const finiteNonNeg = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)
const round1 = (n: number) => Math.round(n * 10) / 10

/**
 * A lesson's video can be replaced by one of another length (src/content/videoOverride.ts). The
 * furthest point watched on the old video is then carried over as the same share of the new one,
 * so it never mixes two timelines. Lengths within SAME_DURATION_SEC are the same video.
 */
export const VIDEO_RESCALE_SEC = SAME_DURATION_SEC

function applyPendingVideo(cur: VideoProgress | undefined, lessonId: string, p: PendingVideo, now: number): VideoProgress {
  const durationSec = p.durationSec > 0 ? p.durationSec : (cur?.durationSec ?? 0)
  const cap = (x: number) => round1(durationSec > 0 ? Math.min(x, durationSec) : x)
  const oldDuration = cur?.durationSec ?? 0
  const carried =
    cur && oldDuration > 0 && durationSec > 0 && Math.abs(durationSec - oldDuration) > VIDEO_RESCALE_SEC
      ? cap((cur.maxWatchedSec * durationSec) / oldDuration)
      : (cur?.maxWatchedSec ?? 0)
  // `completed` below is kept once set: a learner who finished the old video stays finished
  const maxWatchedSec = Math.max(carried, cap(p.maxPos))
  return {
    lessonId,
    maxWatchedSec,
    watchedSec: round1((cur?.watchedSec ?? 0) + p.playedSec),
    lastPositionSec: cap(p.lastPos),
    durationSec,
    completed: (cur?.completed ?? false) || (durationSec > 0 && maxWatchedSec >= VIDEO_COMPLETE_RATIO * durationSec),
    updatedAt: now,
  }
}

function commitPendingVideo(): void {
  if (videoTimer !== null) {
    clearTimeout(videoTimer)
    videoTimer = null
  }
  if (pendingVideo.size === 0 || state === null) return
  const now = stamp()
  const videos = { ...state.videos }
  for (const [lessonId, p] of pendingVideo) {
    videos[lessonId] = applyPendingVideo(videos[lessonId], lessonId, p, now)
    lastVideoCommit.set(lessonId, now)
  }
  pendingVideo.clear()
  commit({ ...state, videos, updatedAt: now }, 'local')
}

function scheduleVideoCommit(): void {
  if (videoTimer !== null) return
  let due = Infinity
  for (const lessonId of pendingVideo.keys()) due = Math.min(due, (lastVideoCommit.get(lessonId) ?? 0) + VIDEO_COMMIT_MS)
  videoTimer = setTimeout(commitPendingVideo, Math.max(0, due - Date.now()))
}

/** Called by the video player roughly every 5 s while playing, and on pause/end. */
export function recordVideoProgress(lessonId: string, p: { positionSec: number; durationSec: number; playedDeltaSec: number }): void {
  if (!lessonId) return
  const s = ensure()
  const position = finiteNonNeg(p.positionSec)
  const duration = finiteNonNeg(p.durationSec)
  const played = Math.min(MAX_PLAYED_DELTA_SEC, finiteNonNeg(p.playedDeltaSec))

  const pend = pendingVideo.get(lessonId) ?? { maxPos: 0, lastPos: position, durationSec: 0, playedSec: 0 }
  pend.lastPos = position
  if (duration > 0) pend.durationSec = duration
  pend.playedSec += played
  // Seeking ahead without playing doesn't count as "watched".
  if (played > 0) pend.maxPos = Math.max(pend.maxPos, position)
  pendingVideo.set(lessonId, pend)

  const cur = s.videos[lessonId]
  const preview = applyPendingVideo(cur, lessonId, pend, 0)
  const justCompleted = preview.completed && !(cur?.completed ?? false)
  const lastCommit = lastVideoCommit.get(lessonId) ?? 0
  if (!cur || justCompleted || Date.now() - lastCommit >= VIDEO_COMMIT_MS) commitPendingVideo()
  else scheduleVideoCommit()
}

// ---------------------------------------------------------------------------
// Sessions & attempts
// ---------------------------------------------------------------------------

/** Modes that run against a clock and record whether they timed out. */
const TIMED_MODES: readonly SessionMode[] = ['quiz', 'unit-test', 'exam']

export interface StartSessionOptions {
  /** timed unit tests and the exam: the time limit in seconds */
  timeLimitSec?: number
  /** planned number of questions (unanswered ones count as missing) */
  total?: number
  /** what the session covers when it isn't a single lesson: skill practice, unit test, exam, challenge */
  scope?: NonNullable<SessionRecord['scope']>
  /** unit tests: 'untimed' is the practice version (no mastery effect) */
  variant?: NonNullable<SessionRecord['variant']>
}

/**
 * Starts a session. Lesson practice and review pass the lessonId (null for
 * cross-lesson review); unit tests, the exam and challenges pass null plus a
 * `scope` ({ kind: 'unit' | 'course', id }), skill practice its lesson plus
 * `scope: { kind: 'skill', id: skillId }`.
 */
export function startSession(mode: SessionMode, lessonId: string | null, opts?: StartSessionOptions): SessionRecord {
  const s = ensure()
  const startedAt = stamp()
  const record: SessionRecord = {
    id: uuid(),
    mode,
    lessonId,
    startedAt,
    finishedAt: null,
    total: Math.max(0, Math.floor(opts?.total ?? 0)),
    correct: 0,
    attemptIds: [],
  }
  if (opts?.timeLimitSec !== undefined && Number.isFinite(opts.timeLimitSec)) record.timeLimitSec = opts.timeLimitSec
  if (opts?.scope && opts.scope.id) record.scope = { kind: opts.scope.kind, id: opts.scope.id }
  if (opts?.variant === 'timed' || opts?.variant === 'untimed') record.variant = opts.variant
  const cutoff = startedAt - ABANDONED_SESSION_MS
  const runningTimed = (x: SessionRecord) => TIMED_MODES.includes(x.mode) && x.variant !== 'untimed'
  const abandoned = (x: SessionRecord) => x.finishedAt === null && x.attemptIds.length === 0 && x.startedAt < cutoff && !runningTimed(x)
  const kept = s.sessions.filter((x) => !abandoned(x))
  commit({ ...s, sessions: [...kept, record], updatedAt: startedAt }, 'local')
  return record
}

/** Records one answered problem and updates skill stats/mastery. Returns the stored attempt. */
export function recordAttempt(a: Omit<Attempt, 'id' | 'ts'>): Attempt {
  const s = ensure()
  const attempt: Attempt = { ...a, id: uuid(), ts: stamp() }
  const sessions = s.sessions.map((x) =>
    x.id === attempt.sessionId && x.finishedAt === null
      ? {
          ...x,
          attemptIds: [...x.attemptIds, attempt.id],
          correct: x.correct + (attempt.correct ? 1 : 0),
          total: Math.max(x.total, x.attemptIds.length + 1),
        }
      : x,
  )
  // past MAX_ATTEMPTS the oldest answers are folded into `baseline` (levels unchanged)
  const history = trimHistory({ attempts: [...s.attempts, attempt], sessions, baseline: s.baseline })
  const next: ProgressState = {
    ...s,
    attempts: history.attempts,
    sessions,
    skills: applyAttemptToSkills(s.skills, attempt),
    updatedAt: attempt.ts,
  }
  if (history.baseline) next.baseline = history.baseline
  commit(next, 'local')
  return attempt
}

export interface FinishSessionOptions {
  timedOut?: boolean
  marks?: QuizMarks
  bonusRedeemed?: boolean
  /**
   * What the page knows about the session, used only if the stored record has
   * vanished and has to be rebuilt from its answers (e.g. progress was reset
   * or merged away in another tab), so a unit test still counts as one.
   */
  scope?: SessionRecord['scope']
  variant?: SessionRecord['variant']
  timeLimitSec?: number
  startedAt?: number
  total?: number
}

/**
 * Closes a session; applies end-of-session mastery rules (mastery.ts). Timed
 * tests and the exam pass `timedOut` and their Ontario `marks` (with
 * `byPart` for the exam). Call it only when the learner submits or the time
 * runs out: an assessment that is never finished changes no levels.
 */
export function finishSession(sessionId: string, opts?: FinishSessionOptions): SessionRecord {
  const s = ensure()
  let session = s.sessions.find((x) => x.id === sessionId)
  if (session && session.finishedAt !== null) return session

  const byId = new Map(s.attempts.map((a) => [a.id, a]))
  if (!session) {
    // The record vanished (e.g. progress was reset in another tab mid-session).
    // Rebuild it from its attempts if there are any; otherwise hand back an unsaved stub.
    const own = s.attempts.filter((a) => a.sessionId === sessionId)
    const scope = opts?.scope && opts.scope.id ? { kind: opts.scope.kind, id: opts.scope.id } : undefined
    // a unit test, the exam or a challenge spans lessons; skill practice keeps its lesson
    const crossLesson = scope !== undefined && scope.kind !== 'skill' && scope.kind !== 'lesson'
    const startedAt = opts?.startedAt !== undefined && Number.isFinite(opts.startedAt) ? Math.min(opts.startedAt, own[0]?.ts ?? opts.startedAt) : (own[0]?.ts ?? Date.now())
    session = {
      id: sessionId,
      mode: own[0]?.mode ?? 'practice',
      lessonId: crossLesson ? null : (own[0]?.lessonId ?? null),
      startedAt,
      finishedAt: null,
      total: Math.max(own.length, Math.floor(opts?.total ?? 0)),
      correct: own.filter((a) => a.correct).length,
      attemptIds: own.map((a) => a.id),
    }
    if (scope) session.scope = scope
    if (opts?.variant === 'timed' || opts?.variant === 'untimed') session.variant = opts.variant
    if (opts?.timeLimitSec !== undefined && Number.isFinite(opts.timeLimitSec)) session.timeLimitSec = opts.timeLimitSec
    if (own.length === 0) return { ...session, finishedAt: Date.now() }
  }

  const finishedAt = stamp()
  const finished: SessionRecord = { ...session, finishedAt, total: Math.max(session.total, session.attemptIds.length) }
  if (TIMED_MODES.includes(finished.mode) && finished.variant !== 'untimed') finished.timedOut = opts?.timedOut ?? false
  const own = finished.attemptIds.map((id) => byId.get(id)).filter((a): a is Attempt => a !== undefined)
  const marks = opts?.marks === undefined ? null : coerceMarks(opts.marks)
  if (marks) finished.marks = marks
  // Only a practice set with exactly one miss can be redeemed (mastery.ts → bonusApplies).
  if (opts?.bonusRedeemed === true && bonusApplies({ mode: finished.mode, bonusRedeemed: true }, own)) finished.bonusRedeemed = true
  const exists = s.sessions.some((x) => x.id === sessionId)
  commit(
    {
      ...s,
      sessions: exists ? s.sessions.map((x) => (x.id === sessionId ? finished : x)) : [...s.sessions, finished],
      skills: applySessionEnd(s.skills, finished, own),
      updatedAt: finishedAt,
    },
    'local',
  )
  return finished
}

// ---------------------------------------------------------------------------
// Whole-state operations
// ---------------------------------------------------------------------------

/** Replace the whole state (used by sync after a merge). Throws on a value that isn't a ProgressState. */
export function replaceProgress(next: ProgressState): void {
  ensure()
  const normalized = normalizeProgress(next)
  if (!normalized) throw new TypeError('replaceProgress: not a valid ProgressState')
  lastStamp = Math.max(lastStamp, latestStamp(normalized))
  commit(normalized, 'replace')
}

export function resetProgress(): void {
  ensure()
  pendingVideo.clear()
  lastVideoCommit.clear()
  if (videoTimer !== null) {
    clearTimeout(videoTimer)
    videoTimer = null
  }
  safeStorage().remove(UNREADABLE_BACKUP_KEY)
  commit(createEmptyProgress(), 'reset')
}
