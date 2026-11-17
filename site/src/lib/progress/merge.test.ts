import { describe, expect, it } from 'vitest'
import { makeAttempt, makeSession, makeState, makeVideo, sessionWith } from './fixtures'
import { recomputeSkills } from './mastery'
import { mergeProgress } from './merge'
import { progressFingerprint } from './fingerprint'
import { compactSnapshots } from './state'
import type { ProgressState } from './types'

function build(deviceId: string, history: ReturnType<typeof sessionWith>[], over: Partial<ProgressState> = {}): ProgressState {
  const attempts = history.flatMap((h) => h.attempts).sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1))
  const sessions = history.map((h) => h.session).sort((a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : 1))
  return makeState({ deviceId, attempts, sessions, skills: recomputeSkills({ attempts, sessions }), updatedAt: 1, ...over })
}

const phone = sessionWith([{ correct: true }, { correct: true }], { start: 10_000 })
const laptop = sessionWith([{ correct: true }, { correct: false, misconceptionId: 'm1' }], { mode: 'quiz', start: 20_000 })
const shared = sessionWith([{ skillId: 'S2', correct: true }, { skillId: 'S2', correct: true }], { start: 5_000 })

const local = build('device-local', [shared, phone], {
  updatedAt: 30_000,
  videos: { L1: makeVideo({ lessonId: 'L1', maxWatchedSec: 40, watchedSec: 50, lastPositionSec: 40, updatedAt: 100 }) },
})
const remote = build('device-remote', [shared, laptop], {
  updatedAt: 25_000,
  videos: {
    L1: makeVideo({ lessonId: 'L1', maxWatchedSec: 95, watchedSec: 20, lastPositionSec: 12, updatedAt: 200, completed: true }),
    L2: makeVideo({ lessonId: 'L2', maxWatchedSec: 5, watchedSec: 5, lastPositionSec: 5, updatedAt: 150 }),
  },
})

describe('mergeProgress', () => {
  it('unions attempts and sessions by id, in time order', () => {
    const m = mergeProgress(local, remote)
    const ids = [...shared.attempts, ...phone.attempts, ...laptop.attempts].map((a) => a.id)
    expect(m.attempts.map((a) => a.id)).toEqual(ids)
    expect(m.sessions.map((s) => s.id)).toEqual([shared.session.id, phone.session.id, laptop.session.id])
  })

  it('keeps the local deviceId and the latest updatedAt', () => {
    const m = mergeProgress(local, remote)
    expect(m.deviceId).toBe('device-local')
    expect(m.updatedAt).toBe(30_000)
    expect(mergeProgress(remote, local).deviceId).toBe('device-remote')
  })

  it('videos take the max watched values and the latest position', () => {
    const m = mergeProgress(local, remote)
    expect(m.videos.L1).toEqual({
      lessonId: 'L1',
      maxWatchedSec: 95,
      watchedSec: 50,
      lastPositionSec: 12,
      durationSec: 100,
      completed: true,
      updatedAt: 200,
    })
    expect(m.videos.L2).toEqual(remote.videos.L2)
  })

  it('puts an older copy of a replaced video (another length) on the new timeline before comparing', () => {
    // the old video was 200 s and watched to 150 s (75%); the new one is 100 s, watched to 30 s
    const oldCopy = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', durationSec: 200, maxWatchedSec: 150, updatedAt: 100 }) } })
    const newCopy = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', durationSec: 100, maxWatchedSec: 30, lastPositionSec: 30, updatedAt: 200 }) } })
    for (const [x, y] of [[oldCopy, newCopy], [newCopy, oldCopy]] as const) {
      const v = mergeProgress(x, y).videos.L1
      expect(v?.durationSec).toBe(100)
      expect(v?.maxWatchedSec).toBe(75)
      expect(v?.lastPositionSec).toBe(30)
    }
    // the same video (lengths within 1.5 s) is compared in seconds, as before
    const near = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', durationSec: 101, maxWatchedSec: 90, updatedAt: 100 }) } })
    expect(mergeProgress(near, newCopy).videos.L1?.maxWatchedSec).toBe(90)
  })

  it('recomputes skills from the merged history', () => {
    const m = mergeProgress(local, remote)
    expect(m.skills).toEqual(recomputeSkills(m))
    // phone practice 2/2 → proficient, then a laptop quiz 1 of 2 (a split) → unchanged
    expect(m.skills.S1).toMatchObject({ level: 'proficient', total: 4, correct: 3, openMisconceptions: ['m1'] })
    expect(m.skills.S2).toMatchObject({ level: 'proficient', total: 2 })
  })

  it('prefers the finished copy of a session and unions its attempt ids', () => {
    const open = makeSession({ id: 'same', startedAt: 1, finishedAt: null, attemptIds: ['x1'], total: 3 })
    const done = makeSession({ id: 'same', startedAt: 1, finishedAt: 9, attemptIds: ['x1', 'x2'], total: 3, correct: 2 })
    const a = makeState({ sessions: [open] })
    const b = makeState({ sessions: [done] })
    expect(mergeProgress(a, b).sessions).toEqual([done])
    expect(mergeProgress(b, a).sessions).toEqual([done])
  })

  it('prefers an attempt copy that still has its snapshots', () => {
    const a = makeAttempt({ id: 'att-x', ts: 5 })
    const [slim] = compactSnapshots([a], 0)
    expect(slim.stemSnapshot).toBe('')
    const m = mergeProgress(makeState({ attempts: [slim] }), makeState({ attempts: [a] }))
    expect(m.attempts).toEqual([a])
  })

  it('is commutative apart from deviceId', () => {
    const ab = mergeProgress(local, remote)
    const ba = mergeProgress(remote, local)
    expect({ ...ba, deviceId: ab.deviceId }).toEqual(ab)
    expect(progressFingerprint(ab)).toBe(progressFingerprint(ba))
  })

  it('is idempotent', () => {
    expect(mergeProgress(local, local)).toEqual(local)
    const m = mergeProgress(local, remote)
    expect(mergeProgress(m, m)).toEqual(m)
    expect(mergeProgress(m, remote)).toEqual(m)
    expect(mergeProgress(m, local)).toEqual(m)
  })

  it('rebuilds review schedules from both devices deterministically', () => {
    const DAY = 24 * 60 * 60 * 1000
    // phone: practice on day 1 (S3 → proficient, review due day 2); laptop: a due review on day 3 that goes wrong
    const practice = sessionWith([{ skillId: 'S3', correct: true }, { skillId: 'S3', correct: true }], { start: DAY })
    const review = sessionWith([{ skillId: 'S3', correct: false, misconceptionId: 'm3' }], { mode: 'review', start: 3 * DAY })
    const a = build('device-a', [practice])
    const b = build('device-b', [practice, review])
    const ab = mergeProgress(a, b)
    expect(ab.skills).toEqual(mergeProgress(b, a).skills)
    expect(ab.skills.S3).toMatchObject({ level: 'familiar', reviewStage: 1, nextReviewAt: (review.session.finishedAt as number) + DAY })
    expect(a.skills.S3).toMatchObject({ level: 'proficient', reviewStage: 1, nextReviewAt: (practice.session.finishedAt as number) + DAY })
  })

  it('merging with an empty state changes nothing but the deviceId', () => {
    const empty = makeState({ deviceId: 'fresh' })
    expect(mergeProgress(empty, local)).toEqual({ ...local, deviceId: 'fresh' })
  })
})

describe('progressFingerprint', () => {
  it('ignores deviceId and updatedAt but sees content changes', () => {
    const fp = progressFingerprint(local)
    expect(progressFingerprint({ ...local, deviceId: 'other', updatedAt: 1 })).toBe(fp)
    expect(progressFingerprint({ ...local, attempts: local.attempts.slice(1) })).not.toBe(fp)
    expect(progressFingerprint({ ...local, videos: {} })).not.toBe(fp)
  })
})
