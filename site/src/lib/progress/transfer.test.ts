import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayKey } from './dates'
import { makeState, makeVideo, sessionWith } from './fixtures'
import { recomputeSkills } from './mastery'
import { MemoryStorage } from './testStorage'
import { importAddsNothing, parseProgressFile, previewImport } from './transfer'
import type { ProgressState, VideoProgress } from './types'

function build(deviceId: string, history: ReturnType<typeof sessionWith>[], over: Partial<ProgressState> = {}): ProgressState {
  const attempts = history.flatMap((h) => h.attempts).sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1))
  const sessions = history.map((h) => h.session)
  return makeState({ deviceId, attempts, sessions, skills: recomputeSkills({ attempts, sessions }), ...over })
}

const practice = sessionWith([{ correct: true }, { correct: true }], { start: 1_000 })
const test = sessionWith([{ correct: true }], { mode: 'unit-test', variant: 'timed', scope: { kind: 'unit', id: 'U1' }, start: 2_000 })
const other = sessionWith([{ skillId: 'S2', correct: true }, { skillId: 'S2', correct: true }], { start: 3_000 })
const exported = build('phone', [practice, test], { videos: { L1: makeVideo({ lessonId: 'L1', watchedSec: 120 }) } })

describe('parseProgressFile', () => {
  it('accepts an exported file (with or without a BOM)', () => {
    const text = JSON.stringify(exported, null, 2)
    expect(parseProgressFile(text)).toMatchObject({ ok: true })
    expect(parseProgressFile('﻿' + text)).toMatchObject({ ok: true })
  })

  it('rejects anything else with a reason', () => {
    expect(parseProgressFile('hello')).toEqual({ ok: false, problem: 'not-json' })
    expect(parseProgressFile('{"schemaVersion":2,"deviceId":"x"}')).toEqual({ ok: false, problem: 'not-progress' })
    expect(parseProgressFile('[]')).toEqual({ ok: false, problem: 'not-progress' })
    expect(parseProgressFile(JSON.stringify(makeState()))).toEqual({ ok: false, problem: 'empty' })
    expect(parseProgressFile('x'.repeat(8 * 1024 * 1024 + 1))).toEqual({ ok: false, problem: 'too-big' })
  })
})

describe('previewImport', () => {
  it('into a fresh browser reproduces the same levels', () => {
    const parsed = parseProgressFile(JSON.stringify(exported))
    if (!parsed.ok) throw new Error('expected ok')
    const fresh = makeState({ deviceId: 'fresh' })
    const p = previewImport(fresh, parsed.state)
    expect(p).toMatchObject({ answers: 3, sessions: 2, newAnswers: 3, newSessions: 2, newVideos: 1 })
    expect(p.merged.skills).toEqual(exported.skills)
    expect(p.merged.deviceId).toBe('fresh')
  })

  it('from another device merges without duplicates; the same file twice adds nothing', () => {
    const laptop = build('laptop', [practice, other])
    const p = previewImport(laptop, exported)
    expect(p).toMatchObject({ newAnswers: 1, newSessions: 1 })
    expect(p.merged.attempts).toHaveLength(5)
    expect(p.merged.sessions).toHaveLength(3)
    expect(p.merged.skills).toEqual(build('x', [practice, test, other]).skills)
    const again = previewImport(p.merged, exported)
    expect(again).toMatchObject({ newAnswers: 0, newSessions: 0, newVideos: 0, moreVideos: 0 })
    expect(importAddsNothing(again)).toBe(true)
    expect(again.merged.attempts).toHaveLength(5)
  })
})

describe('previewImport, videos this device already has', () => {
  const mon = new Date(2026, 10, 2, 16).getTime()
  const tue = new Date(2026, 10, 3, 16).getTime()
  const wed = new Date(2026, 10, 4, 16).getTime()
  const local = (video: VideoProgress) => makeState({ deviceId: 'laptop', videos: { L1: video } })
  const file = (video: VideoProgress) => makeState({ deviceId: 'phone', videos: { L1: video } })

  it('counts a video the file has more watching of (time and days), as the merge keeps it', () => {
    const mine = makeVideo({ lessonId: 'L1', watchedSec: 60, maxWatchedSec: 60, lastPositionSec: 60, updatedAt: mon, days: { [dayKey(mon)]: { at: mon, sec: 60 } } })
    const theirs = makeVideo({
      lessonId: 'L1',
      watchedSec: 120,
      maxWatchedSec: 95,
      lastPositionSec: 95,
      updatedAt: tue,
      days: { [dayKey(mon)]: { at: mon, sec: 60 }, [dayKey(tue)]: { at: tue, sec: 60 } },
    })
    const p = previewImport(local(mine), file(theirs))
    expect(p).toMatchObject({ videos: 1, newVideos: 0, moreVideos: 1, newAnswers: 0, newSessions: 0 })
    expect(importAddsNothing(p)).toBe(false)
    // what the import keeps: the larger numbers, both days, now watched
    expect(p.merged.videos.L1).toMatchObject({ watchedSec: 120, maxWatchedSec: 95, completed: true })
    expect(Object.keys(p.merged.videos.L1.days ?? {})).toEqual([dayKey(mon), dayKey(tue)])
    // and the same file again adds nothing
    expect(previewImport(p.merged, file(theirs))).toMatchObject({ moreVideos: 0 })
  })

  it('counts a file that only adds a day the video was played on, with no more time in all', () => {
    // this device's copy is from before Dec 2026: no days, its time reads as played on its last day
    const mine = makeVideo({ lessonId: 'L1', watchedSec: 120, maxWatchedSec: 80, lastPositionSec: 80, updatedAt: tue })
    const theirs = makeVideo({
      lessonId: 'L1',
      watchedSec: 120,
      maxWatchedSec: 80,
      lastPositionSec: 80,
      updatedAt: tue,
      days: { [dayKey(mon)]: { at: mon, sec: 60 }, [dayKey(tue)]: { at: tue, sec: 60 } },
    })
    const p = previewImport(local(mine), file(theirs))
    expect(p).toMatchObject({ newVideos: 0, moreVideos: 1 })
    expect(p.merged.videos.L1.watchedSec).toBe(120)
    expect(Object.keys(p.merged.videos.L1.days ?? {})).toContain(dayKey(mon))
    expect(previewImport(p.merged, file(theirs))).toMatchObject({ moreVideos: 0 })
  })

  it('counts a video the file has more of played, even with less time spent (a faster speed)', () => {
    const mine = makeVideo({ lessonId: 'L1', watchedSec: 60, maxWatchedSec: 60, updatedAt: mon, days: { [dayKey(mon)]: { at: mon, sec: 60 } } })
    const theirs = makeVideo({ lessonId: 'L1', watchedSec: 40, maxWatchedSec: 80, updatedAt: mon, days: { [dayKey(mon)]: { at: mon, sec: 40 } } })
    expect(previewImport(local(mine), file(theirs))).toMatchObject({ moreVideos: 1 })
    // also when this device never learned the video's length
    const noLength = { ...mine, durationSec: 0 }
    expect(previewImport(local(noLength), file(theirs))).toMatchObject({ moreVideos: 1 })
  })

  it('adds nothing for a copy with less watching or only a newer resume point', () => {
    const days = { [dayKey(mon)]: { at: mon, sec: 60 }, [dayKey(tue)]: { at: tue, sec: 60 } }
    const mine = makeVideo({ lessonId: 'L1', watchedSec: 120, maxWatchedSec: 95, lastPositionSec: 30, completed: true, updatedAt: tue, days })
    const older = makeVideo({ lessonId: 'L1', watchedSec: 60, maxWatchedSec: 60, lastPositionSec: 60, updatedAt: mon, days: { [dayKey(mon)]: { at: mon, sec: 60 } } })
    const resumed = { ...mine, lastPositionSec: 70, updatedAt: wed }
    for (const theirs of [older, resumed]) {
      const p = previewImport(local(mine), file(theirs))
      expect(p).toMatchObject({ videos: 1, newVideos: 0, moreVideos: 0 })
      expect(importAddsNothing(p)).toBe(true)
    }
  })

  it('does not count a replaced video’s older copy moved onto the new length: the share played is the same', () => {
    // this device has the first half of the old 100 s video; the file has a little of its 200 s replacement
    const mine = makeVideo({ lessonId: 'L1', watchedSec: 50, maxWatchedSec: 50, durationSec: 100, updatedAt: mon })
    const theirs = makeVideo({ lessonId: 'L1', watchedSec: 10, maxWatchedSec: 10, durationSec: 200, updatedAt: tue })
    const p = previewImport(local(mine), file(theirs))
    expect(p.merged.videos.L1.maxWatchedSec / p.merged.videos.L1.durationSec).toBeCloseTo(0.5)
    expect(p).toMatchObject({ moreVideos: 0 })
  })

  it('does not count the same video whose length another browser reports a little apart', () => {
    // the phone's browser says 100 s, this one 100.04 s: the same video, the same 40 s played
    const mine = makeVideo({ lessonId: 'L1', watchedSec: 50, maxWatchedSec: 40, lastPositionSec: 40, durationSec: 100.04, updatedAt: mon })
    const theirs = makeVideo({ lessonId: 'L1', watchedSec: 50, maxWatchedSec: 40, lastPositionSec: 45, durationSec: 100, updatedAt: tue })
    const p = previewImport(local(mine), file(theirs))
    expect(p.merged.videos.L1).toMatchObject({ maxWatchedSec: 40, durationSec: 100 })
    expect(p).toMatchObject({ moreVideos: 0 })
    expect(importAddsNothing(p)).toBe(true)
    // more of it played on the phone still counts
    expect(previewImport(local(mine), file({ ...theirs, maxWatchedSec: 60 }))).toMatchObject({ moreVideos: 1 })
  })
})

describe('importProgress (store)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 4, 12))
    vi.stubGlobal('localStorage', new MemoryStorage())
    vi.stubGlobal('window', new EventTarget())
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('replaces this device’s progress with the merge and persists it', async () => {
    vi.resetModules()
    const store = await import('./store')
    const { importProgress } = await import('./transfer')
    const s = store.startSession('practice', 'L1', { total: 1 })
    store.recordAttempt({ ...other.attempts[0], sessionId: s.id })
    store.finishSession(s.id)
    const before = store.getProgress()
    const summary = importProgress(exported)
    const after = store.getProgress()
    expect(summary).toMatchObject({ newAnswers: 3, newSessions: 2 })
    expect(after.deviceId).toBe(before.deviceId)
    expect(after.attempts).toHaveLength(4)
    // imported: practice 2/2 → Proficient, then a timed unit test 1/1 → Mastered; local: S2 1/1 → Familiar
    expect(after.skills.S1.level).toBe('mastered')
    expect(after.skills.S2.level).toBe('familiar')
    expect(JSON.parse(localStorage.getItem('tangent.progress.v1') ?? '{}').attempts).toHaveLength(4)
  })
})
