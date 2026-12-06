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
 *   video doesn't re-render the app every few seconds. A video counts as
 *   watched only once most of it was really played (videoRule.ts); the parts
 *   this browser has seen played are kept beside the progress (PLAYED_KEY).
 */
import { useSyncExternalStore } from 'react'
import { SAME_DURATION_SEC } from '../../content/videoOverride'
import { uuid } from './ids'
import { applyAttemptToSkills, applySessionEnd, bonusApplies, PRACTICE_PROFICIENT_MIN_QUESTIONS, recomputeSkills } from './mastery'
import { mergeProgress } from './merge'
import { coerceMarks, createEmptyProgress, latestStamp, normalizeProgress, trimHistory } from './state'
import { parseJson, safeStorage } from './storage'
import type { Attempt, ProgressState, QuizMarks, SessionMode, SessionRecord, VideoProgress } from './types'
import { addVideoDay, videoDays } from './videoDays'
import {
  MAX_PLAYBACK_RATE,
  VIDEO_COMPLETE_RATIO,
  addSpan,
  boundedPlayedSec,
  compactSpans,
  coveredSec,
  isVideoWatched,
  joinSpans,
  playedReachSec,
  reportPart,
  reportRate,
  scaleSpans,
  seedSpan,
  uncoveredSec,
  type Speed,
  type Spans,
} from './videoRule'

export const STORAGE_KEY = 'tangent.progress.v1'
/** Where an unreadable saved value is parked (once) before we start fresh, so nothing is silently destroyed. */
export const UNREADABLE_BACKUP_KEY = 'tangent.progress.v1.unreadable'
/**
 * The parts of each lesson video this browser has seen played (videoRule.ts), so a part played again
 * after a reload, in another tab or on another day is not counted twice. Kept apart from the progress,
 * which is synced and keeps its own format: `{ deviceId, videos: { [lessonId]: [durationSec, from, to,
 * from, to, ...] } }`, for the progress with that deviceId (a reset gives a new one).
 */
export const PLAYED_KEY = 'tangent.progress.v1.played'
export const WRITE_DELAY_MS = 200
export const VIDEO_COMMIT_MS = 15_000
export { MAX_PLAYBACK_RATE, VIDEO_COMPLETE_RATIO } from './videoRule'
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
  /** seconds of the video these reports played that this browser had not counted yet (videoRule.ts) */
  newPlayedSec: number
  lastPos: number
  durationSec: number
  playedSec: number
  /** how much of the video this browser has now seen played, on this length */
  coveredSec: number
}
const pendingVideo = new Map<string, PendingVideo>()
const lastVideoCommit = new Map<string, number>()
/** The parts of a lesson's video this browser has seen played, on a video of this length (0: not known). */
interface SeenVideo {
  spans: Spans
  durationSec: number
}
/** What this browser has seen played (PLAYED_KEY), with this page's reports since. */
let seenVideo = new Map<string, SeenVideo>()
/** `seenVideo` as of the last video commit, which is what gets saved: a part played since is not in the progress yet. */
let savedSeen = new Map<string, SeenVideo>()
let seenUnwritten = false
/** Where the last report on this page left off, per lesson. */
const reportPos = new Map<string, number>()
/**
 * The speed of the video playing on the page, from its 'playing' and 'ratechange' events (null until
 * one is seen), and the highest it was since the last report. Without it, the speed reports that ran
 * on were played at (the player's speed is the same for every lesson).
 */
let mediaRate: number | null = null
let rateHigh = 0
let learnedRate = 1
let videoTimer: ReturnType<typeof setTimeout> | null = null

// ---------------------------------------------------------------------------
// Loading & persistence
// ---------------------------------------------------------------------------

function load(): ProgressState {
  const storage = safeStorage()
  const raw = storage.get(STORAGE_KEY)
  if (raw === null) return createEmptyProgress()
  const parsed = normalizeProgress(parseJson(raw))
  if (parsed) {
    const settled = settleBonusAnswers(parsed)
    // a set saved the old way is read the new way: saved so, once (ensure sets `state` before the write runs)
    if (settled !== parsed) scheduleWrite()
    return settled
  }
  if (storage.get(UNREADABLE_BACKUP_KEY) === null) storage.set(UNREADABLE_BACKUP_KEY, raw)
  return createEmptyProgress()
}

function ensure(): ProgressState {
  if (state === null) {
    state = load()
    lastStamp = Math.max(lastStamp, latestStamp(state))
    seenVideo = readPlayed(parseJson(safeStorage().get(PLAYED_KEY)), state.deviceId)
    savedSeen = new Map(seenVideo)
    attachGlobalListeners()
  }
  return state
}

// ---------------------------------------------------------------------------
// The bonus question's answer
// ---------------------------------------------------------------------------

/**
 * Before this version the practice runner saved the bonus question's answer as one more of the set's
 * answers, so the saved set disagreed with the summary the learner saw: a missed bonus lowered the
 * score (7 of 9, where the summary said 7 of 8 and "your score stays as it was") and a redeemed one
 * read 8 of 9. Now the bonus answer is saved with the set's session id (review and the mistakes list
 * count it like any answer) but not as one of the set's answers (recordAttempt's `bonus`), and a
 * redeemed set counts its forgiven miss as right (finishSession). Skills follow the set's own answers
 * too (mastery.ts applySessionEnd and its replay read `attemptIds`), plus a redeemed set's right bonus
 * answer, which joins its kind's tally as it did in the set (mastery.ts endOfSessionAttempts). A set
 * saved the old way is read the new way where that can't change a skill's level (settleBonusAnswers).
 *
 * Every practice set started since has an id that begins with this (startSession), so it is never
 * read the old way; a practice set without it was saved by an older version. The mark is in the id
 * because the id is the one part of a session every copy keeps as it is: the server stores sessions
 * whole, but the app's own reading (state.ts coerceSession, in this version and in older ones still
 * open in a tab) keeps only the fields it knows, so an older tab would drop a new field when it saves.
 * Old ids are plain uuids (hex digits), which never begin with it.
 */
export const BONUS_APART_PREFIX = 'p2-'

/** The practice set was started by a version that saves its bonus answer apart (BONUS_APART_PREFIX). */
const savesBonusApart = (x: SessionRecord): boolean => x.id.startsWith(BONUS_APART_PREFIX)

/**
 * The bonus answer a practice set saved the old way holds (its last answer), or null for none.
 * The bonus came only after a set with every question answered and exactly one of them missed, and
 * asked the same kind of question (skill) at the same difficulty as the missed one (PracticeRunner
 * buildBonus). So the last answer is the bonus when it is like the set's one miss and:
 * - the set says the bonus was redeemed and still has fewer right than answers (the old way counted
 *   the forgiven miss as wrong), and the set asked the missed kind of question at least twice. The
 *   old way counted the bonus answer in that kind's end-of-set tally too, and a perfect set makes a
 *   kind proficient only with 2 or more questions on it (mastery.ts practiceLevel). This version's
 *   replay still counts a redeemed bonus answer saved apart (mastery.ts endOfSessionAttempts), but an
 *   older version (a tab or device not yet reloaded) replays a set by its own answers only: with one
 *   question in the set, reading it the new way could let that version take back the level it
 *   reached, so it stays as saved (its score is already 100 %, sessionScorePct);
 * - or it is wrong too, in a lesson's set. A set that ended with two misses of the same kind at the
 *   same difficulty, and so had no bonus, reads the same: only a lesson with two such questions can
 *   give one, and only in sets saved before the change.
 * `outside`: the session has an answer saved outside the set, which only the new way saves.
 */
function legacyBonusAnswer(x: SessionRecord, byId: ReadonlyMap<string, Attempt>, outside: boolean): Attempt | null {
  if (x.mode !== 'practice' || x.finishedAt === null || savesBonusApart(x) || outside || x.attemptIds.length < 3) return null
  const own = x.attemptIds.map((id) => byId.get(id))
  // some answers were folded into the baseline (old history): nothing to tell from
  if (own.some((a) => a === undefined)) return null
  const set = own.slice(0, -1) as Attempt[]
  const last = own[own.length - 1] as Attempt
  const missed = set.filter((a) => !a.correct)
  if (missed.length !== 1) return null
  const [one] = missed as [Attempt]
  if (one.skillId !== last.skillId || one.difficulty !== last.difficulty) return null
  if (x.bonusRedeemed === true) {
    const asked = set.filter((a) => a.skillId === one.skillId).length
    return last.correct && x.correct < x.total && asked >= PRACTICE_PROFICIENT_MIN_QUESTIONS ? last : null
  }
  // the per-skill sets (since removed) asked one skill throughout, so a second miss like the first was common
  if (last.correct || (x.scope !== undefined && x.scope.kind !== 'lesson')) return null
  return last
}

/**
 * `s` with every practice set saved the old way (BONUS_APART_PREFIX) read the new way: the bonus
 * answer stays in `attempts` with the set's session id, but leaves the set's answers, so the set
 * scores its own questions (a redeemed one counts its miss as right). Skills are replayed when a set
 * changes, so they follow the sets as saved now. The same object when nothing changes, and reading
 * a settled state again changes nothing (its bonus answers are now outside their sets).
 */
function settleBonusAnswers(s: ProgressState): ProgressState {
  if (!s.sessions.some((x) => x.mode === 'practice' && x.finishedAt !== null && x.attemptIds.length >= 3 && !savesBonusApart(x))) return s
  const byId = new Map(s.attempts.map((a) => [a.id, a]))
  const listed = new Set(s.sessions.flatMap((x) => x.attemptIds))
  const outside = new Set<string>()
  for (const a of s.attempts) if (!listed.has(a.id)) outside.add(a.sessionId)
  let changed = false
  const sessions = s.sessions.map((x) => {
    const bonus = legacyBonusAnswer(x, byId, outside.has(x.id))
    if (!bonus) return x
    changed = true
    const attemptIds = x.attemptIds.filter((id) => id !== bonus.id)
    const total = Math.max(attemptIds.length, x.total - 1)
    return { ...x, attemptIds, total, correct: x.bonusRedeemed === true ? total : Math.min(x.correct, total) }
  })
  if (!changed) return s
  const next: ProgressState = { ...s, sessions }
  next.skills = recomputeSkills(next)
  return next
}

/** Returns false when the progress could only be kept in memory. */
function persist(s: ProgressState): boolean {
  const storage = safeStorage()
  if (storage.set(STORAGE_KEY, JSON.stringify(s))) return true
  // Probably over quota: retry once without question snapshots on correct answers.
  const slim: ProgressState = {
    ...s,
    attempts: s.attempts.map((a) => (a.correct ? { ...a, stemSnapshot: '', parts: a.parts.map((p) => ({ ...p, promptSnapshot: '' })) } : a)),
  }
  return storage.set(STORAGE_KEY, JSON.stringify(slim))
}

/** The saved parts played (PLAYED_KEY) that belong to the progress with this deviceId. */
function readPlayed(raw: unknown, deviceId: string): Map<string, SeenVideo> {
  const out = new Map<string, SeenVideo>()
  if (typeof raw !== 'object' || raw === null) return out
  const r = raw as { deviceId?: unknown; videos?: unknown }
  if (r.deviceId !== deviceId || typeof r.videos !== 'object' || r.videos === null) return out
  for (const [lessonId, v] of Object.entries(r.videos).slice(0, 2_000)) {
    if (!Array.isArray(v) || v.length === 0 || !v.every((n) => typeof n === 'number' && Number.isFinite(n))) continue
    const [durationSec, ...ends] = v as number[]
    let spans: Spans = []
    for (let i = 0; i + 1 < ends.length; i += 2) spans = addSpan(spans, Math.max(0, ends[i]), ends[i + 1])
    out.set(lessonId, { spans: compactSpans(spans), durationSec: Math.max(0, durationSec) })
  }
  return out
}

/** Saves the parts played as of the last video commit, for the lessons the progress has. */
function writePlayed(s: ProgressState): void {
  const down = (n: number) => Math.floor(n * 10) / 10
  const up = (n: number) => Math.ceil(n * 10) / 10
  const videos: Record<string, number[]> = {}
  for (const [lessonId, seen] of savedSeen) {
    if (s.videos[lessonId] && seen.spans.length > 0) videos[lessonId] = [down(seen.durationSec), ...seen.spans.flatMap(([a, b]) => [down(a), up(b)])]
  }
  safeStorage().set(PLAYED_KEY, JSON.stringify({ deviceId: s.deviceId, videos }))
}

/** Forgets this browser's parts played (progress reset, here or in another tab). */
function forgetPlayed(): void {
  seenVideo = new Map()
  savedSeen = new Map()
  seenUnwritten = false
  reportPos.clear()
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
  // the parts played go with the progress that counts them, never ahead of it
  if (persist(state) && seenUnwritten) {
    seenUnwritten = false
    writePlayed(state)
  }
}

function scheduleWrite(): void {
  unwritten = true
  if (writeTimer === null) writeTimer = setTimeout(writeNow, WRITE_DELAY_MS)
}

function commit(next: ProgressState, source: ChangeSource): void {
  // another device id is progress started over (a reset): the parts played belonged to the old one
  if (state !== null && next.deviceId !== state.deviceId) forgetPlayed()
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

/** `seen` on a video of `length` (0: not known): after a replacement of another length, the same share of it. */
function seenOn(seen: SeenVideo, length: number): SeenVideo {
  if (isNewLength(seen.durationSec, length)) return { spans: scaleSpans(seen.spans, length / seen.durationSec), durationSec: length }
  return length > 0 && seen.durationSec !== length ? { spans: seen.spans, durationSec: length } : seen
}

/** Another tab's parts played joined to this tab's, on the length the progress now has. */
function adoptPlayed(incoming: Map<string, SeenVideo>): void {
  for (const [lessonId, theirs] of incoming) {
    const length = state?.videos[lessonId]?.durationSec ?? 0
    for (const map of [seenVideo, savedSeen]) {
      const mine = map.get(lessonId)
      const on = length > 0 ? length : (mine?.durationSec ?? theirs.durationSec)
      const a = seenOn(mine ?? { spans: [], durationSec: on }, on)
      const b = seenOn(theirs, on)
      map.set(lessonId, { spans: compactSpans(joinSpans(a.spans, b.spans)), durationSec: a.durationSec })
    }
  }
}

function onStorage(e: StorageEvent): void {
  if (e.key === PLAYED_KEY) {
    // another tab saved the parts it has seen played (a reset there also brings a new deviceId, below)
    if (state !== null && e.newValue !== null) adoptPlayed(readPlayed(parseJson(e.newValue), state.deviceId))
    return
  }
  if (e.key !== null && e.key !== STORAGE_KEY) return
  if (state === null) return
  if (e.key === null || e.newValue === null) {
    // storage cleared elsewhere (e.g. site data wiped in another tab)
    pendingVideo.clear()
    forgetPlayed()
    cancelWrite()
    commit(createEmptyProgress(), 'external')
    return
  }
  const saved = normalizeProgress(parseJson(e.newValue))
  if (!saved) return
  // a tab still running an older version saves its bonus answers the old way
  const incoming = settleBonusAnswers(saved)
  lastStamp = Math.max(lastStamp, latestStamp(incoming))
  if (unwritten && incoming.deviceId === state.deviceId) {
    // both tabs changed things; keep both
    commit(settleBonusAnswers(mergeProgress(state, incoming)), 'external')
    scheduleWrite()
  } else {
    // storage already holds exactly this value; nothing of ours left to write
    cancelWrite()
    commit(incoming, 'external')
  }
}

/** A video on the page started playing or changed speed: its speed is the one its reports are played at. */
function onMediaEvent(e: Event): void {
  const rate = Number((e.target as { playbackRate?: unknown } | null)?.playbackRate)
  if (!Number.isFinite(rate) || rate <= 0) return
  mediaRate = rate
  rateHigh = Math.max(rateHigh, rate)
}

function attachGlobalListeners(): void {
  if (attached || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
  attached = true
  window.addEventListener('storage', onStorage)
  window.addEventListener('pagehide', flushProgress)
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushProgress()
    })
    // media events don't bubble; caught on the way down, they come before the player's own (useProgressReporter.ts)
    document.addEventListener('playing', onMediaEvent, true)
    document.addEventListener('ratechange', onMediaEvent, true)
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
 * A lesson's video can be replaced by one of another length (src/content/videoOverride.ts). What was
 * played of the old video is then carried over as the same share of the new one, so it never mixes
 * two timelines. Lengths within SAME_DURATION_SEC are the same video.
 */
export const VIDEO_RESCALE_SEC = SAME_DURATION_SEC

const isNewLength = (from: number, to: number) => from > 0 && to > 0 && Math.abs(to - from) > VIDEO_RESCALE_SEC

/**
 * The record with the pending reports applied. `playedOn` is the commit's time: what they played is
 * added to that day (videoDays.ts), so every day the video was played keeps its square in Days
 * active. A preview (null) leaves the days as they were.
 */
function applyPendingVideo(cur: VideoProgress | undefined, lessonId: string, p: PendingVideo, now: number, playedOn: number | null = null): VideoProgress {
  const durationSec = p.durationSec > 0 ? p.durationSec : (cur?.durationSec ?? 0)
  const cap = (x: number) => round1(durationSec > 0 ? Math.min(x, durationSec) : x)
  const before = cur ? playedReachSec(cur) : 0
  const carried = cur && isNewLength(cur.durationSec, durationSec) ? (before * durationSec) / cur.durationSec : before
  const watchedSec = round1((cur?.watchedSec ?? 0) + p.playedSec)
  // What this browser has seen played counts too (it is more only after a merge that kept one tab's
  // amount, or on a longer replacement). Saved within what the time played covers at the fastest
  // speed (videoRule.ts): the time played is not scaled to a longer replacement ("time watched" stays
  // true), so the share carried over can sit under 90 % of it; the parts seen still finish it.
  const maxWatchedSec = boundedPlayedSec({ maxWatchedSec: cap(Math.max(carried + p.newPlayedSec, p.coveredSec)), watchedSec, durationSec })
  const seenWatched = durationSec > 0 && p.coveredSec >= VIDEO_COMPLETE_RATIO * durationSec
  const out: VideoProgress = {
    lessonId,
    maxWatchedSec,
    watchedSec,
    lastPositionSec: cap(p.lastPos),
    durationSec,
    // kept once set: a lesson finished on the old video stays finished on a longer replacement
    completed: (cur?.completed ?? false) || seenWatched || isVideoWatched({ maxWatchedSec, watchedSec, durationSec }),
    updatedAt: now,
  }
  if (playedOn === null) {
    if (cur?.days) out.days = cur.days
    return out
  }
  // a record saved before Dec 2026 keeps its last day as the first one it has
  const playedDays = cur ? videoDays(cur) : {}
  const days = p.playedSec > 0 ? addVideoDay(playedDays, playedOn, p.playedSec) : playedDays
  if (cur?.days || Object.keys(days).length > 0) out.days = days
  return out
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
    videos[lessonId] = applyPendingVideo(videos[lessonId], lessonId, p, now, now)
    lastVideoCommit.set(lessonId, now)
    // the parts played these reports added are now counted in the progress: saved with it
    const seen = seenVideo.get(lessonId)
    if (seen) {
      savedSeen.set(lessonId, seen)
      seenUnwritten = true
    }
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

/** The speed of the report being read (videoRule.ts Speed): from the page's media events, else the fastest allowed. */
function reportSpeed(): Speed {
  return mediaRate === null ? { now: learnedRate, high: MAX_PLAYBACK_RATE } : { now: mediaRate, high: Math.max(rateHigh, mediaRate) }
}

/**
 * Called by the video player (components/video/useProgressReporter.ts) roughly every 5 s while
 * playing, on pause and end, and at both ends of every skip or seek: where playback was just before
 * it, with the time played so far, then where it landed, with nothing played. So each report holds
 * one stretch of playback, from the previous report's position to its own. `playedDeltaSec` is the
 * real playing time since the previous report.
 *
 * Each report adds the part of the video it played that this browser had not seen played before
 * (videoRule.ts reportPart): from the previous report's position to this one when playback ran on
 * at the video's speed, or, for a report that holds a jump (the first one on a page opened at a
 * `?t=` link, say), the time played at that speed, ending at its position. A jump never counts,
 * whatever its size, and a report with nothing played adds nothing; a part already seen played on
 * this browser, in this tab or another, before a reload or on another day, is not counted again. So
 * seeking to the end and letting it play counts only those last seconds, and every part played
 * counts, however often the learner skipped and later went back for what they skipped, at any speed.
 */
export function recordVideoProgress(lessonId: string, p: { positionSec: number; durationSec: number; playedDeltaSec: number }): void {
  if (!lessonId) return
  const s = ensure()
  const position = finiteNonNeg(p.positionSec)
  const duration = finiteNonNeg(p.durationSec)
  const played = Math.min(MAX_PLAYED_DELTA_SEC, finiteNonNeg(p.playedDeltaSec))
  const cur = s.videos[lessonId]

  const pend = pendingVideo.get(lessonId) ?? { newPlayedSec: 0, lastPos: position, durationSec: 0, playedSec: 0, coveredSec: 0 }
  pend.lastPos = position
  if (duration > 0) pend.durationSec = duration
  const length = pend.durationSec > 0 ? pend.durationSec : (cur?.durationSec ?? 0)
  const onVideo = (t: number) => (length > 0 ? Math.min(t, length) : t)

  let seen = seenVideo.get(lessonId) ?? { spans: [], durationSec: cur?.durationSec ?? 0 }
  let prev = reportPos.get(lessonId)
  if (prev === undefined) {
    // this page's first report: it goes on from the saved resume point, and a saved amount this
    // browser has no parts for (another device's, or saved before Nov 2026) is placed where it most
    // likely was (videoRule.ts seedSpan), so playing that part again does not count it twice
    prev = cur?.lastPositionSec ?? 0
    if (cur) {
      seen = seenOn(seen, cur.durationSec)
      const guess = seedSpan(cur, coveredSec(seen.spans, cur.durationSec))
      if (guess) seen = { spans: compactSpans(addSpan(seen.spans, guess[0], guess[1])), durationSec: seen.durationSec }
    }
  }
  // a replacement video of another length: what was seen carries over as the same share, as the saved numbers do
  if (isNewLength(seen.durationSec, length)) prev *= length / seen.durationSec
  seen = seenOn(seen, length)
  const from = onVideo(prev)
  const at = onVideo(position)
  if (played > 0) {
    const part = reportPart(from, at, played, reportSpeed())
    pend.newPlayedSec += uncoveredSec(seen.spans, part.from, part.to)
    seen = { spans: compactSpans(addSpan(seen.spans, part.from, part.to)), durationSec: seen.durationSec }
    if (part.ranOn) learnedRate = reportRate(from, at, played) ?? learnedRate
  }
  rateHigh = mediaRate ?? 0
  reportPos.set(lessonId, position)
  seenVideo.set(lessonId, seen)
  pend.coveredSec = coveredSec(seen.spans, length)
  pend.playedSec += played
  pendingVideo.set(lessonId, pend)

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
    // a practice set started now saves its bonus answer apart: marked so, it is never read the old way
    id: mode === 'practice' ? `${BONUS_APART_PREFIX}${uuid()}` : uuid(),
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

export interface RecordAttemptOptions {
  /**
   * The answer to a practice set's bonus question (BONUS_APART_PREFIX): saved with the set's
   * session id, so review and the mistakes list count it like any answer, but not as one of the
   * set's answers, so the set's score stays its own questions'. Only a right one changes it, through
   * finishSession's `bonusRedeemed`; a missed one never lowers it.
   */
  bonus?: boolean
}

/** The bonus answers recorded on this page, kept out of a set finishSession has to rebuild from its answers. */
const bonusAnswerIds = new Set<string>()

/** Records one answered problem and updates skill stats/mastery. Returns the stored attempt. */
export function recordAttempt(a: Omit<Attempt, 'id' | 'ts'>, opts?: RecordAttemptOptions): Attempt {
  const s = ensure()
  const attempt: Attempt = { ...a, id: uuid(), ts: stamp() }
  const inSet = opts?.bonus !== true
  if (!inSet) bonusAnswerIds.add(attempt.id)
  const sessions = s.sessions.map((x) =>
    inSet && x.id === attempt.sessionId && x.finishedAt === null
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
    // Rebuild it from its attempts if there are any; otherwise hand back an unsaved stub. A practice
    // set's bonus answer has its session id but isn't one of its answers (recordAttempt's `bonus`).
    const own = s.attempts.filter((a) => a.sessionId === sessionId && !bonusAnswerIds.has(a.id))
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
  // Only a practice set with exactly one miss can be redeemed (mastery.ts → bonusApplies). Its miss is
  // forgiven: the set counts as all right, as the summary shows it (8 of 8 correct).
  if (opts?.bonusRedeemed === true && bonusApplies({ mode: finished.mode, bonusRedeemed: true }, own)) {
    finished.bonusRedeemed = true
    finished.correct = Math.min(finished.total, finished.correct + 1)
  }
  const exists = s.sessions.some((x) => x.id === sessionId)
  const sessions = exists ? s.sessions.map((x) => (x.id === sessionId ? finished : x)) : [...s.sessions, finished]
  // a redeemed set's right bonus answer (saved with its session id, but no session lists it) joins its
  // kind's end-of-set tally, as the replay counts it (mastery.ts endOfSessionAttempts)
  let apart: Attempt[] = []
  if (finished.bonusRedeemed === true) {
    const listed = new Set(sessions.flatMap((x) => x.attemptIds))
    apart = s.attempts.filter((a) => a.sessionId === sessionId && !listed.has(a.id))
  }
  commit(
    {
      ...s,
      sessions,
      skills: applySessionEnd(s.skills, finished, own, apart),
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
  // the server copy, or a device still running an older version, may hold sets saved the old way
  commit(settleBonusAnswers(normalized), 'replace')
}

export function resetProgress(): void {
  ensure()
  pendingVideo.clear()
  lastVideoCommit.clear()
  forgetPlayed()
  if (videoTimer !== null) {
    clearTimeout(videoTimer)
    videoTimer = null
  }
  safeStorage().remove(UNREADABLE_BACKUP_KEY)
  safeStorage().remove(PLAYED_KEY)
  commit(createEmptyProgress(), 'reset')
}
