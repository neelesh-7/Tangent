import { describe, expect, it } from 'vitest'
import { makeAttempt, makeSession, makeState, makeVideo, sessionWith } from './fixtures'
import { recomputeSkills } from './mastery'
import { mergeProgress } from './merge'
import { progressFingerprint } from './fingerprint'
import { compactSnapshots, createEmptyProgress, normalizeProgress } from './state'
import type { ProgressState, VideoProgress } from './types'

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

  it('keeps a lesson finished at 2x finished when merged with a copy of its longer replacement video', () => {
    // finished the 600 s video at 2x on one device; the other copy has 5 s of the 720 s replacement
    const finished = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', durationSec: 600, maxWatchedSec: 600, watchedSec: 300, lastPositionSec: 600, completed: true, updatedAt: 100 }) } })
    const replaced = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', durationSec: 720, maxWatchedSec: 10, watchedSec: 5, lastPositionSec: 10, updatedAt: 200 }) } })
    for (const [x, y] of [[finished, replaced], [replaced, finished]] as const) {
      const m = mergeProgress(x, y)
      // the share carried over stops at what the time played covers (not scaled: "time watched" stays 300 s)
      expect(m.videos.L1).toMatchObject({ durationSec: 720, maxWatchedSec: 600, watchedSec: 300, lastPositionSec: 10, completed: true })
      // loading the merged copy (a reload, or the server's copy on the next sync) gives it back unchanged
      expect(normalizeProgress(JSON.parse(JSON.stringify(m)))?.videos).toEqual(m.videos)
    }
  })

  it('keeps a replacement finished by the parts played finished when merged with the copy from before it', () => {
    // 500 of the 600 s video at 2x on one device; on the other, the rest of the 720 s replacement too
    const before = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', durationSec: 600, maxWatchedSec: 500, watchedSec: 250, lastPositionSec: 500, updatedAt: 100 }) } })
    const after = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', durationSec: 720, maxWatchedSec: 620, watchedSec: 310, lastPositionSec: 720, completed: true, updatedAt: 200 }) } })
    for (const [x, y] of [[before, after], [after, before]] as const) {
      const m = mergeProgress(x, y)
      expect(m.videos.L1).toMatchObject({ durationSec: 720, maxWatchedSec: 620, watchedSec: 310, lastPositionSec: 720, completed: true })
      expect(normalizeProgress(JSON.parse(JSON.stringify(m)))?.videos).toEqual(m.videos)
    }
  })

  it('counts merged numbers that meet the rule as watched', () => {
    // the same video, one copy 95 s played (not yet marked, e.g. saved by an older version)
    const a = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', maxWatchedSec: 95, watchedSec: 95, updatedAt: 100 }) } })
    const b = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', maxWatchedSec: 20, watchedSec: 20, lastPositionSec: 20, updatedAt: 200 }) } })
    expect(mergeProgress(a, b).videos.L1).toMatchObject({ maxWatchedSec: 95, watchedSec: 95, completed: true })
  })

  it('loading a merge of loaded copies changes none of their videos (normalize(merge(a, b)) is merge(a, b))', () => {
    const raw: Partial<VideoProgress>[] = [
      { maxWatchedSec: 600, watchedSec: 300, durationSec: 600, completed: true }, // finished at 2x
      { maxWatchedSec: 600, watchedSec: 4, durationSec: 600, completed: true }, // old: seeked to the end
      { maxWatchedSec: 610, watchedSec: 305, durationSec: 720, completed: true }, // finished, then a longer replacement
      { maxWatchedSec: 620, watchedSec: 310, durationSec: 720, completed: true }, // 500 of 600 s at 2x, then the rest of the longer replacement (store.ts)
      { maxWatchedSec: 500, watchedSec: 250, durationSec: 600 }, // the same before the replacement
      { maxWatchedSec: 300, watchedSec: 300, durationSec: 720 },
      { maxWatchedSec: 40, watchedSec: 25, durationSec: 300 }, // a shorter replacement, part-way
      { maxWatchedSec: 90, watchedSec: 45, durationSec: 100 },
      { maxWatchedSec: 12, watchedSec: 30, durationSec: 0 }, // length not known yet
      { maxWatchedSec: 550, watchedSec: 549, durationSec: 601 },
    ]
    const loaded = raw.map((v, i) => {
      const video = { lessonId: 'L1', lastPositionSec: i * 7, updatedAt: 100 + (i % 3) * 50, completed: false, ...v }
      return normalizeProgress({ ...createEmptyProgress(`d${i}`, 0), videos: { L1: video } }) as ProgressState
    })
    for (const a of loaded) {
      for (const b of loaded) {
        const m = mergeProgress(a, b)
        expect(normalizeProgress(JSON.parse(JSON.stringify(m)))?.videos).toEqual(m.videos)
        expect(mergeProgress(b, a).videos).toEqual(m.videos)
        // a finished copy stays finished
        if (a.videos.L1.completed || b.videos.L1.completed) expect(m.videos.L1.completed).toBe(true)
      }
    }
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
