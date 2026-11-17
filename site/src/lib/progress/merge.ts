/**
 * Merge two copies of a learner's progress (this device + the server).
 *
 * - attempts: union by id (identical ids are the same answer; the copy with
 *   question snapshots wins over a slimmed one), sorted by time.
 * - sessions: union by id; a finished copy beats an unfinished one; attempt
 *   ids are unioned.
 * - videos: max of maxWatchedSec / watchedSec, resume position from the most
 *   recently updated copy, completed if either is.
 * - baseline (history folded away by the attempt cap): the later fold wins,
 *   since it has seen more; sessions it never saw that ended before its
 *   cut-off (e.g. old work done signed out on this device) are applied on top
 *   of it, late rather than lost. Level-up moments for the streak are unioned.
 * - skills: recomputed from the merged history (mastery.ts).
 *
 * Deterministic, commutative (apart from deviceId, which always stays the
 * local one) and idempotent.
 */
import { isLevelUp, recomputeSkills, replayProgress } from './mastery'
import { compactUps, trimHistory } from './state'
import type { Attempt, ProgressBaseline, ProgressState, SessionRecord, VideoProgress } from './types'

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

/** Video lengths closer than this are the same video (videoOverride.ts SAME_DURATION_SEC). */
const SAME_VIDEO_SEC = 1.5

function mergeVideo(a: VideoProgress, b: VideoProgress): VideoProgress {
  const latest = a.updatedAt !== b.updatedAt ? (a.updatedAt > b.updatedAt ? a : b) : a.lastPositionSec >= b.lastPositionSec ? a : b
  const older = latest === a ? b : a
  // A replaced lesson video has another length: put the older copy's furthest point on the latest
  // video's timeline before comparing (the share watched carries over, not the seconds).
  const scale =
    older.durationSec > 0 && latest.durationSec > 0 && Math.abs(older.durationSec - latest.durationSec) > SAME_VIDEO_SEC
      ? latest.durationSec / older.durationSec
      : 1
  return {
    lessonId: a.lessonId,
    maxWatchedSec: Math.max(latest.maxWatchedSec, Math.min(latest.durationSec > 0 ? latest.durationSec : Infinity, older.maxWatchedSec * scale)),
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

function mergeBaselines(local: ProgressState, remote: ProgressState, attempts: readonly Attempt[], sessions: readonly SessionRecord[]): ProgressBaseline | undefined {
  const a = local.baseline
  const b = remote.baseline
  if (!a && !b) return undefined
  const useA = !b || (a !== undefined && (a.at !== b.at ? a.at > b.at : tieBreak(a, b) === a))
  const base = (useA ? a : b) as ProgressBaseline
  const owner = useA ? local : remote
  const ups = [...(a?.ups ?? []), ...(b?.ups ?? [])]
  const known = new Set(owner.sessions.map((x) => x.id))
  const missing = sessions.filter((x) => !known.has(x.id) && x.finishedAt !== null && x.finishedAt <= base.at)
  let skills = base.skills
  if (missing.length > 0) {
    const ids = new Set(missing.map((x) => x.id))
    // start from the baseline and apply these sessions in their own time order, ignoring its cut-off
    const r = replayProgress({ attempts: attempts.filter((x) => ids.has(x.sessionId)), sessions: missing, baseline: { at: Number.NEGATIVE_INFINITY, skills: base.skills, ups: [] } })
    skills = r.skills
    for (const x of missing) if ((r.changes.get(x.id) ?? []).some((c) => isLevelUp(c.before, c.after))) ups.push(x.finishedAt as number)
  }
  return { at: base.at, skills, ups: compactUps(ups) }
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

  const history = trimHistory({ attempts, sessions, baseline: mergeBaselines(local, remote, attempts, sessions) })
  const merged: ProgressState = {
    schemaVersion: 1,
    deviceId: local.deviceId,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
    videos,
    attempts: history.attempts,
    sessions,
    skills: recomputeSkills(history),
  }
  if (history.baseline) merged.baseline = history.baseline
  return merged
}
