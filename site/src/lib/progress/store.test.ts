import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { recomputeSkills } from './mastery'
import { MemoryStorage, storageEvent } from './testStorage'
import type { Attempt } from './types'

type Store = typeof import('./store')

let storage: MemoryStorage
let win: EventTarget

async function freshStore(): Promise<Store> {
  vi.resetModules()
  return import('./store')
}

function answer(store: Store, sessionId: string, correct: boolean, over: Partial<Omit<Attempt, 'id' | 'ts'>> = {}): Attempt {
  return store.recordAttempt({
    sessionId,
    mode: 'practice',
    lessonId: 'L1',
    skillId: 'S1',
    seed: 1,
    difficulty: 1,
    correct,
    timeSec: 20,
    parts: [{ partId: 'a', promptSnapshot: 'p', correct, response: null, responseLatex: '', correctLatex: '1' }],
    stemSnapshot: 'stem',
    ...over,
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 10, 4, 12))
  storage = new MemoryStorage()
  win = new EventTarget()
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('window', win)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('loading', () => {
  it('starts fresh when nothing is saved', async () => {
    const store = await freshStore()
    const s = store.getProgress()
    expect(s).toMatchObject({ schemaVersion: 1, attempts: [], sessions: [], videos: {}, skills: {} })
    expect(s.deviceId).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('starts fresh on corrupt data and parks the unreadable value', async () => {
    storage.setItem('tangent.progress.v1', '{not json')
    const store = await freshStore()
    expect(store.getProgress().attempts).toEqual([])
    expect(storage.getItem('tangent.progress.v1.unreadable')).toBe('{not json')
  })

  it('starts fresh on an unknown schema version', async () => {
    storage.setItem('tangent.progress.v1', JSON.stringify({ schemaVersion: 0, deviceId: 'x' }))
    const store = await freshStore()
    expect(store.getProgress().deviceId).not.toBe('x')
  })

  it('restores what an earlier page saved', async () => {
    const first = await freshStore()
    const session = first.startSession('practice', 'L1')
    answer(first, session.id, true)
    first.flushProgress()
    const deviceId = first.getProgress().deviceId

    const second = await freshStore()
    expect(second.getProgress().deviceId).toBe(deviceId)
    expect(second.getProgress().attempts).toHaveLength(1)
  })

  it('keeps working in memory when storage refuses writes', async () => {
    storage.failWrites = true
    const store = await freshStore()
    const session = store.startSession('practice', 'L1')
    answer(store, session.id, true)
    store.flushProgress()
    expect(store.getProgress().attempts).toHaveLength(1)
    expect(store.isProgressPersistent()).toBe(false)
  })

  it('keeps working when localStorage is missing entirely', async () => {
    vi.stubGlobal('localStorage', undefined)
    const store = await freshStore()
    answer(store, store.startSession('quiz', 'L1').id, false)
    expect(store.getProgress().attempts).toHaveLength(1)
  })
})

describe('snapshots and writes', () => {
  it('keeps snapshot identity until something changes, and notifies subscribers', async () => {
    const store = await freshStore()
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)
    const before = store.getProgress()
    expect(store.getProgress()).toBe(before)
    store.startSession('practice', 'L1')
    expect(store.getProgress()).not.toBe(before)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    store.startSession('practice', 'L1')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('coalesces writes', async () => {
    const store = await freshStore()
    const session = store.startSession('practice', 'L1')
    answer(store, session.id, true)
    answer(store, session.id, false)
    store.finishSession(session.id)
    expect(storage.writeCount(store.STORAGE_KEY)).toBe(0)
    vi.advanceTimersByTime(store.WRITE_DELAY_MS)
    expect(storage.writeCount(store.STORAGE_KEY)).toBe(1)
    expect(JSON.parse(storage.getItem(store.STORAGE_KEY) ?? '{}').attempts).toHaveLength(2)
  })

  it('flushes on pagehide', async () => {
    const store = await freshStore()
    store.startSession('practice', 'L1')
    win.dispatchEvent(new Event('pagehide'))
    expect(storage.writeCount(store.STORAGE_KEY)).toBe(1)
  })
})

describe('sessions and attempts', () => {
  it('records attempts into the session and applies practice mastery on finish', async () => {
    const store = await freshStore()
    const session = store.startSession('practice', 'L1', { total: 2 })
    const a = answer(store, session.id, true)
    answer(store, session.id, true)
    expect(a.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(store.getProgress().skills.S1.level).toBe('attempted')

    const done = store.finishSession(session.id)
    expect(done).toMatchObject({ total: 2, correct: 2 })
    expect(done.finishedAt).not.toBeNull()
    const s = store.getProgress()
    expect(s.skills.S1.level).toBe('proficient')
    expect(s.skills).toEqual(recomputeSkills(s))
  })

  it('gives every attempt a strictly increasing timestamp', async () => {
    const store = await freshStore()
    const session = store.startSession('practice', 'L1')
    const a = answer(store, session.id, true)
    const b = answer(store, session.id, true)
    expect(b.ts).toBeGreaterThan(a.ts)
  })

  it('finishing twice is a no-op; quizzes record timedOut', async () => {
    const store = await freshStore()
    const quiz = store.startSession('quiz', 'L1', { timeLimitSec: 1200, total: 3 })
    answer(store, quiz.id, true, { mode: 'quiz' })
    const first = store.finishSession(quiz.id, { timedOut: true })
    expect(first).toMatchObject({ timedOut: true, timeLimitSec: 1200, total: 3, correct: 1 })
    const levelAfter = store.getProgress().skills.S1.level
    expect(store.finishSession(quiz.id)).toBe(first)
    expect(store.getProgress().skills.S1.level).toBe(levelAfter)
  })

  it('quiz mastery: all correct moves up, a miss moves down', async () => {
    const store = await freshStore()
    const p = store.startSession('practice', 'L1')
    answer(store, p.id, true)
    answer(store, p.id, true)
    store.finishSession(p.id)
    expect(store.getProgress().skills.S1.level).toBe('proficient')

    const q1 = store.startSession('quiz', 'L1')
    answer(store, q1.id, true, { mode: 'quiz' })
    store.finishSession(q1.id)
    expect(store.getProgress().skills.S1.level).toBe('mastered')

    const q2 = store.startSession('quiz', 'L1')
    answer(store, q2.id, false, { mode: 'quiz' })
    store.finishSession(q2.id)
    const s = store.getProgress()
    expect(s.skills.S1.level).toBe('proficient')
    expect(s.skills).toEqual(recomputeSkills(s))
  })

  it('rebuilds a session that vanished mid-way from its attempts', async () => {
    const store = await freshStore()
    answer(store, 'ghost', true)
    answer(store, 'ghost', true)
    const rec = store.finishSession('ghost')
    expect(rec).toMatchObject({ id: 'ghost', total: 2, correct: 2 })
    expect(store.getProgress().sessions.map((x) => x.id)).toEqual(['ghost'])
    expect(store.finishSession('nothing-here').total).toBe(0)
  })

  it('drops long-abandoned empty sessions when a new one starts', async () => {
    const store = await freshStore()
    store.startSession('practice', 'L1')
    vi.advanceTimersByTime(store.ABANDONED_SESSION_MS + 1)
    const fresh = store.startSession('practice', 'L1')
    expect(store.getProgress().sessions.map((x) => x.id)).toEqual([fresh.id])
  })

  it('keeps an empty timed unit test or exam: it records its answers only when handed in', async () => {
    const store = await freshStore()
    const scope = { kind: 'unit' as const, id: 'U1' }
    const test = store.startSession('unit-test', null, { timeLimitSec: 35 * 60, total: 2, scope, variant: 'timed' })
    const exam = store.startSession('exam', null, { timeLimitSec: 90 * 60, total: 2, scope: { kind: 'course', id: 'C' } })
    vi.advanceTimersByTime(20 * 60 * 60 * 1000)
    store.startSession('practice', 'L1')
    expect(store.getProgress().sessions.map((x) => x.id)).toEqual(expect.arrayContaining([test.id, exam.id]))
    // coming back: time is up, the page hands it in
    answer(store, test.id, true, { mode: 'unit-test' })
    answer(store, test.id, false, { mode: 'unit-test' })
    const done = store.finishSession(test.id, { timedOut: true, scope, variant: 'timed' })
    expect(done).toMatchObject({ scope, variant: 'timed', timeLimitSec: 35 * 60, timedOut: true, lessonId: null, total: 2 })
  })

  it('rebuilds a vanished unit test with the scope, variant and limit the page passes', async () => {
    const store = await freshStore()
    answer(store, 'gone', true, { mode: 'unit-test' })
    answer(store, 'gone', false, { mode: 'unit-test' })
    const rec = store.finishSession('gone', {
      timedOut: false,
      scope: { kind: 'unit', id: 'U1' },
      variant: 'timed',
      timeLimitSec: 1800,
      startedAt: 5,
      total: 3,
    })
    expect(rec).toMatchObject({ mode: 'unit-test', lessonId: null, scope: { kind: 'unit', id: 'U1' }, variant: 'timed', timeLimitSec: 1800, startedAt: 5, total: 3 })
    expect(store.getProgress().sessions.find((x) => x.id === 'gone')).toMatchObject({ scope: { kind: 'unit', id: 'U1' }, variant: 'timed' })
  })
})

describe('bonus question, quiz marks and spaced review', () => {
  it('a redeemed bonus on a set with exactly one miss is stored and counts as 100 %', async () => {
    const store = await freshStore()
    const p = store.startSession('practice', 'L1', { total: 4 })
    answer(store, p.id, true)
    answer(store, p.id, false)
    answer(store, p.id, true)
    answer(store, p.id, true)
    answer(store, p.id, true) // the bonus question itself
    const done = store.finishSession(p.id, { bonusRedeemed: true })
    expect(done.bonusRedeemed).toBe(true)
    expect(done).toMatchObject({ correct: 4, total: 5 }) // the real score is kept
    const s = store.getProgress()
    expect(s.skills.S1.level).toBe('proficient')
    expect(s.sessions[0].bonusRedeemed).toBe(true)
    expect(s.skills).toEqual(recomputeSkills(s))
  })

  it('ignores bonusRedeemed when the set had no miss, two misses, or was not practice', async () => {
    const store = await freshStore()
    const perfect = store.startSession('practice', 'L1')
    answer(store, perfect.id, true)
    answer(store, perfect.id, true)
    expect(store.finishSession(perfect.id, { bonusRedeemed: true }).bonusRedeemed).toBeUndefined()

    const two = store.startSession('practice', 'L1')
    answer(store, two.id, false, { skillId: 'S2' })
    answer(store, two.id, false, { skillId: 'S2' })
    answer(store, two.id, true, { skillId: 'S2' })
    expect(store.finishSession(two.id, { bonusRedeemed: true }).bonusRedeemed).toBeUndefined()
    expect(store.getProgress().skills.S2.level).toBe('attempted')

    const quiz = store.startSession('quiz', 'L1')
    answer(store, quiz.id, false, { mode: 'quiz', skillId: 'S3' })
    expect(store.finishSession(quiz.id, { bonusRedeemed: true }).bonusRedeemed).toBeUndefined()
  })

  it('unit tests carry scope, variant, time limit, timed out and marks; untimed ones change no levels', async () => {
    const store = await freshStore()
    const t = store.startSession('unit-test', null, { total: 2, timeLimitSec: 1800, scope: { kind: 'unit', id: 'U1' }, variant: 'timed' })
    expect(t).toMatchObject({ scope: { kind: 'unit', id: 'U1' }, variant: 'timed', timeLimitSec: 1800, lessonId: null })
    answer(store, t.id, true, { mode: 'unit-test' })
    answer(store, t.id, true, { mode: 'unit-test' })
    const done = store.finishSession(t.id, { timedOut: true, marks: { earned: 4, possible: 4, byCategory: {}, byPart: { u1: { earned: 4, possible: 4 } } } })
    expect(done).toMatchObject({ timedOut: true, marks: { earned: 4, possible: 4, byPart: { u1: { earned: 4, possible: 4 } } } })
    expect(store.getProgress().skills.S1.level).toBe('familiar')

    const u = store.startSession('unit-test', null, { total: 2, scope: { kind: 'unit', id: 'U1' }, variant: 'untimed' })
    answer(store, u.id, true, { mode: 'unit-test' })
    answer(store, u.id, true, { mode: 'unit-test' })
    const after = store.finishSession(u.id)
    expect(after.timedOut).toBeUndefined()
    expect(store.getProgress().skills.S1.level).toBe('familiar')
    expect(recomputeSkills(store.getProgress())).toEqual(store.getProgress().skills)
  })

  it('a challenge can take a skill to Mastered; firstProficientAt matches a replay', async () => {
    const store = await freshStore()
    const p = store.startSession('practice', 'L1', { total: 2 })
    answer(store, p.id, true)
    answer(store, p.id, true)
    const practiced = store.finishSession(p.id)
    expect(store.getProgress().skills.S1).toMatchObject({ level: 'proficient', firstProficientAt: practiced.finishedAt })
    const c = store.startSession('challenge', null, { total: 2, scope: { kind: 'course', id: 'C' } })
    answer(store, c.id, true, { mode: 'challenge' })
    answer(store, c.id, true, { mode: 'challenge' })
    store.finishSession(c.id)
    expect(store.getProgress().skills.S1).toMatchObject({ level: 'mastered', firstProficientAt: practiced.finishedAt })
    expect(recomputeSkills(store.getProgress())).toEqual(store.getProgress().skills)
  })

  it('stores sanitised marks on an old lesson quiz; its result scores by marks', async () => {
    const store = await freshStore()
    const { quizResult } = await import('./selectors')
    const quiz = store.startSession('quiz', 'L1', { total: 2 })
    answer(store, quiz.id, true, { mode: 'quiz' })
    answer(store, quiz.id, false, { mode: 'quiz' })
    const done = store.finishSession(quiz.id, {
      marks: { earned: 15, possible: 20, byCategory: { KU: { earned: 7, possible: 7 }, APP: { earned: 9, possible: 5 }, TH: { earned: 1, possible: 0 } } },
    })
    expect(done.marks).toEqual({ earned: 15, possible: 20, byCategory: { KU: { earned: 7, possible: 7 }, APP: { earned: 5, possible: 5 } } })
    expect(store.getProgress().sessions[0].marks).toEqual(done.marks)
    expect(quizResult(store.getProgress().sessions[0])?.pct).toBe(75)

    const bad = store.startSession('quiz', 'L1')
    answer(store, bad.id, true, { mode: 'quiz' })
    expect(store.finishSession(bad.id, { marks: { earned: 3, possible: 0, byCategory: {} } }).marks).toBeUndefined()
  })

  it('schedules a review one day after a skill reaches proficient; finishing a due review moves it on', async () => {
    const store = await freshStore()
    const p = store.startSession('practice', 'L1')
    answer(store, p.id, true)
    answer(store, p.id, true)
    const done = store.finishSession(p.id)
    const sk = store.getProgress().skills.S1
    expect(sk).toMatchObject({ reviewStage: 1, nextReviewAt: (done.finishedAt as number) + 24 * 60 * 60 * 1000 })

    vi.advanceTimersByTime(25 * 60 * 60 * 1000)
    const r = store.startSession('review', null)
    answer(store, r.id, true, { mode: 'review' })
    const reviewed = store.finishSession(r.id)
    const s = store.getProgress()
    expect(s.skills.S1).toMatchObject({ level: 'proficient', reviewStage: 2, nextReviewAt: (reviewed.finishedAt as number) + 7 * 24 * 60 * 60 * 1000 })
    expect(s.skills).toEqual(recomputeSkills(s))
  })
})

describe('video progress', () => {
  const tick = (store: Store, positionSec: number, playedDeltaSec = 5, durationSec = 100) =>
    store.recordVideoProgress('L1', { positionSec, durationSec, playedDeltaSec })

  it('commits the first report immediately, then at most every 15 s', async () => {
    const store = await freshStore()
    tick(store, 5)
    const first = store.getProgress()
    expect(first.videos.L1).toMatchObject({ maxWatchedSec: 5, watchedSec: 5, lastPositionSec: 5, completed: false })

    vi.advanceTimersByTime(5_000)
    tick(store, 10)
    expect(store.getProgress()).toBe(first)
    expect(store.peekVideoProgress('L1')).toMatchObject({ maxWatchedSec: 10, watchedSec: 10 })

    vi.advanceTimersByTime(10_000)
    expect(store.getProgress()).not.toBe(first)
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 10, watchedSec: 10 })
  })

  it('commits immediately when the video becomes complete (≥ 90 %)', async () => {
    const store = await freshStore()
    tick(store, 50)
    vi.advanceTimersByTime(1_000)
    tick(store, 91)
    expect(store.getProgress().videos.L1.completed).toBe(true)
  })

  it('clamps played time and only advances the furthest point while playing', async () => {
    const store = await freshStore()
    tick(store, 10, 500)
    expect(store.getProgress().videos.L1.watchedSec).toBe(store.MAX_PLAYED_DELTA_SEC)
    tick(store, 80, 0) // seek ahead without playing
    tick(store, 20, -3) // negative delta ignored, position goes back
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 10, lastPositionSec: 20, watchedSec: 30, completed: false })
  })

  it('maxWatchedSec never decreases and never exceeds the duration', async () => {
    const store = await freshStore()
    tick(store, 60)
    tick(store, 30)
    store.flushProgress()
    expect(store.getProgress().videos.L1.maxWatchedSec).toBe(60)
    tick(store, 250, 5)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 100, completed: true })
  })

  it('carries the furthest point over as the same share when the video is replaced by one of another length', async () => {
    const store = await freshStore()
    tick(store, 40) // 40 of 100 s
    store.flushProgress()
    // the replacement is 200 s long: 40 % of it is 80 s, not 40 s of the new timeline
    tick(store, 10, 5, 200)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 80, lastPositionSec: 10, durationSec: 200, completed: false })
    // playing past the carried point moves it on as usual
    tick(store, 120, 5, 200)
    store.flushProgress()
    expect(store.getProgress().videos.L1.maxWatchedSec).toBe(120)
  })

  it('a shorter replacement scales the furthest point down, and a finished video stays finished', async () => {
    const store = await freshStore()
    tick(store, 95) // finished the 100 s video
    store.flushProgress()
    expect(store.getProgress().videos.L1.completed).toBe(true)
    tick(store, 5, 5, 50)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 47.5, durationSec: 50, completed: true })
  })

  it('leaves the furthest point alone when the length differs by 1.5 s or less (the same video)', async () => {
    const store = await freshStore()
    tick(store, 60)
    store.flushProgress()
    tick(store, 20, 5, 101.5)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 60, durationSec: 101.5 })
    // an unknown length (0) keeps the stored one and rescales nothing
    tick(store, 30, 5, 0)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 60, durationSec: 101.5 })
  })
})

describe('cross-tab and whole-state operations', () => {
  it('adopts state written by another tab', async () => {
    const store = await freshStore()
    const other = { ...store.getProgress(), attempts: [], videos: {}, updatedAt: 5 }
    other.sessions = [{ id: 'from-other-tab', mode: 'practice', lessonId: 'L1', startedAt: 1, finishedAt: null, total: 0, correct: 0, attemptIds: [] }]
    const listener = vi.fn()
    store.subscribe(listener)
    win.dispatchEvent(storageEvent(store.STORAGE_KEY, JSON.stringify(other)))
    expect(store.getProgress().sessions.map((x) => x.id)).toEqual(['from-other-tab'])
    expect(listener).toHaveBeenCalled()
    expect(storage.writeCount(store.STORAGE_KEY)).toBe(0)
  })

  it('merges when both tabs have changes', async () => {
    const store = await freshStore()
    const mine = store.startSession('practice', 'L1')
    const other = { ...store.getProgress(), sessions: [{ ...mine, id: 'theirs', startedAt: mine.startedAt - 10 }] }
    win.dispatchEvent(storageEvent(store.STORAGE_KEY, JSON.stringify(other)))
    expect(store.getProgress().sessions.map((x) => x.id).sort()).toEqual([mine.id, 'theirs'].sort())
  })

  it('ignores unrelated keys and unreadable values', async () => {
    const store = await freshStore()
    const before = store.getProgress()
    win.dispatchEvent(storageEvent('something-else', '{}'))
    win.dispatchEvent(storageEvent(store.STORAGE_KEY, 'garbage'))
    expect(store.getProgress()).toBe(before)
  })

  it('replaceProgress swaps the state and writes it now; rejects junk', async () => {
    const store = await freshStore()
    const next = { ...store.getProgress(), deviceId: 'replaced' }
    store.replaceProgress(next)
    expect(store.getProgress().deviceId).toBe('replaced')
    expect(JSON.parse(storage.getItem(store.STORAGE_KEY) ?? '{}').deviceId).toBe('replaced')
    expect(() => store.replaceProgress({} as never)).toThrow(TypeError)
  })

  it('resetProgress starts over with a new device id', async () => {
    const store = await freshStore()
    answer(store, store.startSession('practice', 'L1').id, true)
    const oldDevice = store.getProgress().deviceId
    const changes: string[] = []
    store.subscribeChanges((source) => changes.push(source))
    store.resetProgress()
    expect(store.getProgress().attempts).toEqual([])
    expect(store.getProgress().deviceId).not.toBe(oldDevice)
    expect(changes).toEqual(['reset'])
    expect(JSON.parse(storage.getItem(store.STORAGE_KEY) ?? '{}').attempts).toEqual([])
  })
})
