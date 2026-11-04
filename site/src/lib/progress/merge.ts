/**
 * Merge two copies of a learner's progress (this device + the server).
 *
 * - attempts: union by id (identical ids are the same answer; the copy with
 *   question snapshots wins over a slimmed one), sorted by time.
 * - sessions: union by id; a finished copy beats an unfinished one; attempt
 *   ids are unioned.
 * - videos: max of maxWatchedSec / watchedSec, resume position from the most
 *   recently updated copy, completed if either is.
 * - skills: recomputed from the merged attempts + sessions (mastery.ts).
 *
 * Deterministic, commutative (apart from deviceId, which always stays the
 * local one) and idempotent.
 */
import { recomputeSkills } from './mastery'
import { trimAttempts } from './state'
import type { Attempt, ProgressState, SessionRecord, VideoProgress } from './types'

const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

function snapshotSize(a: Attempt): number {
  return a.stemSnapshot.length + a.parts.reduce((n, p) => n + p.promptSnapshot.length, 0)
}

/** Total order between two copies of the same record, so the winner never depends on argument order. */
function tieBreak<T>(a: T, b: T): T {
  return cmpStr(JSON.stringify(a), JSON.stringify(b)) <= 0 ? a : b
}

function pickAttempt(a: Attempt, b: Attempt): Attempt {
  const sa = snapshotSize(a)
  const sb = snapshotSize(b)
  if (sa !== sb) return sa > sb ? a : b
  return tieBreak(a, b)
}

function sessionRank(s: SessionRecord): [number, number, number] {
  return [s.finishedAt === null ? 0 : 1, s.attemptIds.length, s.finishedAt ?? 0]
}

function pickSession(a: SessionRecord, b: SessionRecord): { win: SessionRecord; lose: SessionRecord } {
  const ra = sessionRank(a)
  const rb = sessionRank(b)
  for (let i = 0; i < ra.length; i++) {
    if (ra[i] !== rb[i]) return ra[i] > rb[i] ? { win: a, lose: b } : { win: b, lose: a }
  }
  const win = tieBreak(a, b)
  return { win, lose: win === a ? b : a }
}

function mergeSession(a: SessionRecord, b: SessionRecord): SessionRecord {
  const { win, lose } = pickSession(a, b)
  const ids = [...win.attemptIds]
  const seen = new Set(ids)
  for (const id of lose.attemptIds) if (!seen.has(id)) ids.push(id)
  return { ...win, attemptIds: ids, total: Math.max(win.total, ids.length) }
}

function mergeVideo(a: VideoProgress, b: VideoProgress): VideoProgress {
  const latest = a.updatedAt !== b.updatedAt ? (a.updatedAt > b.updatedAt ? a : b) : a.lastPositionSec >= b.lastPositionSec ? a : b
  return {
    lessonId: a.lessonId,
    maxWatchedSec: Math.max(a.maxWatchedSec, b.maxWatchedSec),
    watchedSec: Math.max(a.watchedSec, b.watchedSec),
    lastPositionSec: latest.lastPositionSec,
    durationSec: latest.durationSec > 0 ? latest.durationSec : Math.max(a.durationSec, b.durationSec),
    completed: a.completed || b.completed,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  }
}

function unionById<T extends { id: string }>(a: readonly T[], b: readonly T[], merge: (x: T, y: T) => T): T[] {
  const map = new Map<string, T>()
  for (const x of a) map.set(x.id, x)
  for (const y of b) {
    const x = map.get(y.id)
    map.set(y.id, x ? merge(x, y) : y)
  }
  return [...map.values()]
}

export function mergeProgress(local: ProgressState, remote: ProgressState): ProgressState {
  const attempts = unionById(local.attempts, remote.attempts, pickAttempt).sort((x, y) => x.ts - y.ts || cmpStr(x.id, y.id))
  const sessions = unionById(local.sessions, remote.sessions, mergeSession).sort(
    (x, y) => x.startedAt - y.startedAt || cmpStr(x.id, y.id),
  )

  const videos: Record<string, VideoProgress> = {}
  const lessonIds = [...new Set([...Object.keys(local.videos), ...Object.keys(remote.videos)])].sort(cmpStr)
  for (const id of lessonIds) {
    const a = local.videos[id]
    const b = remote.videos[id]
    videos[id] = a && b ? mergeVideo(a, b) : (a ?? b)
  }

  const trimmed = trimAttempts(attempts)
  return {
    schemaVersion: 1,
    deviceId: local.deviceId,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
    videos,
    attempts: trimmed,
    sessions,
    skills: recomputeSkills({ attempts: trimmed, sessions }),
  }
}
