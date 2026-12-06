import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PLAYBACK_RATES } from '../../components/video/prefs'
import { dayKey } from './dates'
import { makeLesson, makeState, sessionWith } from './fixtures'
import { recomputeSkills } from './mastery'
import { mergeProgress } from './merge'
import { activityLog, answerSecondsBySession, dailyActivity, lessonStatus, mistakes, sessionScorePct } from './selectors'
import { normalizeProgress } from './state'
import { MemoryStorage, storageEvent } from './testStorage'
import type { Attempt, ProgressState, SessionRecord } from './types'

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

/** The answer to a practice set's bonus question, saved as the runner saves it. */
function bonusAnswer(store: Store, sessionId: string, correct: boolean, over: Partial<Omit<Attempt, 'id' | 'ts'>> = {}): Attempt {
  return store.recordAttempt(
    {
      sessionId,
      mode: 'practice',
      lessonId: 'L1',
      skillId: 'S1',
      seed: 2,
      difficulty: 1,
      correct,
      timeSec: 20,
      parts: [{ partId: 'a', promptSnapshot: 'p', correct, response: null, responseLatex: '', correctLatex: '1' }],
      stemSnapshot: 'bonus stem',
      ...over,
    },
    { bonus: true },
  )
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
  it('a redeemed bonus on a set with exactly one miss is stored and counts as a perfect set, as the summary shows it', async () => {
    const store = await freshStore()
    const p = store.startSession('practice', 'L1', { total: 4 })
    answer(store, p.id, true)
    answer(store, p.id, false)
    answer(store, p.id, true)
    answer(store, p.id, true)
    const bonus = bonusAnswer(store, p.id, true) // the bonus question itself
    const done = store.finishSession(p.id, { bonusRedeemed: true })
    expect(done.bonusRedeemed).toBe(true)
    // the set's own four questions, its miss forgiven: the summary's "4 of 4 correct"
    expect(done).toMatchObject({ correct: 4, total: 4 })
    expect(done.attemptIds).toHaveLength(4)
    expect(done.attemptIds).not.toContain(bonus.id)
    expect(sessionScorePct(done)).toBe(100)
    const s = store.getProgress()
    expect(s.attempts.map((a) => a.id)).toContain(bonus.id)
    expect(s.skills.S1.level).toBe('proficient')
    expect(s.sessions[0].bonusRedeemed).toBe(true)
    expect(s.skills).toEqual(recomputeSkills(s))
  })

  it('a missed bonus leaves the set’s score as it was: saved with the set for review, but not as one of its answers', async () => {
    const store = await freshStore()
    const lesson = makeLesson('L1', ['S1'])
    // the simulations' set: 8 questions, the first one missed, then the bonus missed too
    const p = store.startSession('practice', 'L1', { total: 8 })
    answer(store, p.id, false)
    for (let i = 0; i < 7; i++) answer(store, p.id, true)
    const bonus = bonusAnswer(store, p.id, false)
    expect(store.getProgress().sessions[0]).toMatchObject({ total: 8, correct: 7 })
    const done = store.finishSession(p.id)
    // 7 of 8, 88 %: what the summary said ("your score stays as it was"), not 7 of 9 (78 %)
    expect(done).toMatchObject({ total: 8, correct: 7 })
    expect(done.attemptIds).toHaveLength(8)
    expect(sessionScorePct(done)).toBe(88)
    const s = store.getProgress()
    // the practice best (lesson page, My progress), the activity row, with the bonus's time
    expect(lessonStatus(s, lesson).practiceBest).toBe(88)
    const row = activityLog(s).find((r) => r.sessionId === p.id)
    expect(row?.score).toMatchObject({ correct: 7, total: 8, pct: 88 })
    expect(row?.detail).toContain('7/8')
    expect(row?.seconds).toBe(9 * 20)
    // and My progress's practice history, the same way
    expect(answerSecondsBySession(s).get(p.id)).toBe(9 * 20)
    // review and the mistakes list still see the bonus answer, with the set's session id
    expect(mistakes(s).map((a) => a.id)).toContain(bonus.id)
    expect(s.attempts.find((a) => a.id === bonus.id)?.sessionId).toBe(p.id)
    expect(s.skills).toEqual(recomputeSkills(s))
    // and so it stays after a reload
    store.flushProgress()
    const again = await freshStore()
    expect(again.getProgress().sessions[0]).toMatchObject({ total: 8, correct: 7 })
    expect(again.getProgress().attempts).toHaveLength(9)
  })

  it('a set rebuilt from its answers (its record gone) leaves the bonus answer out too', async () => {
    const store = await freshStore()
    const missed = store.startSession('practice', 'L1', { total: 4 })
    answer(store, missed.id, false)
    for (let i = 0; i < 3; i++) answer(store, missed.id, true)
    const missedBonus = bonusAnswer(store, missed.id, false)
    const redeemed = store.startSession('practice', 'L1', { total: 4 })
    answer(store, redeemed.id, false, { skillId: 'S2' })
    for (let i = 0; i < 3; i++) answer(store, redeemed.id, true, { skillId: 'S2' })
    const rightBonus = bonusAnswer(store, redeemed.id, true, { skillId: 'S2' })
    // both records went (merged away in another tab, say); their answers are still there
    store.replaceProgress({ ...store.getProgress(), sessions: [] })

    const one = store.finishSession(missed.id, { total: 4 })
    expect(one).toMatchObject({ total: 4, correct: 3 })
    expect(one.attemptIds).toHaveLength(4)
    expect(one.attemptIds).not.toContain(missedBonus.id)
    expect(sessionScorePct(one)).toBe(75)

    const two = store.finishSession(redeemed.id, { total: 4, bonusRedeemed: true })
    expect(two).toMatchObject({ total: 4, correct: 4, bonusRedeemed: true })
    expect(two.attemptIds).not.toContain(rightBonus.id)

    const s = store.getProgress()
    expect(s.attempts.map((a) => a.id)).toEqual(expect.arrayContaining([missedBonus.id, rightBonus.id]))
    expect(s.skills).toEqual(recomputeSkills(s))
  })

  it('a redeemed bonus still joins its kind’s end-of-set tally: a kind asked once, missed, then redeemed ends Proficient, and a replay agrees', async () => {
    const store = await freshStore()
    const p = store.startSession('practice', 'L1', { total: 4 })
    answer(store, p.id, true)
    answer(store, p.id, false, { skillId: 'S2' })
    answer(store, p.id, true)
    answer(store, p.id, true)
    const bonus = bonusAnswer(store, p.id, true, { skillId: 'S2' })
    const done = store.finishSession(p.id, { bonusRedeemed: true })
    expect(done).toMatchObject({ total: 4, correct: 4, bonusRedeemed: true })
    expect(done.attemptIds).not.toContain(bonus.id)
    const s = store.getProgress()
    // S2: its one question missed, then the bonus (another S2) right: 2 of 2, as when the bonus was saved in the set
    expect(s.skills.S2).toMatchObject({ level: 'proficient', firstProficientAt: done.finishedAt, reviewStage: 1 })
    expect(s.skills.S1.level).toBe('proficient')
    // a replay (a merge, a fold, another tab's copy) gives the same skills
    expect(s.skills).toEqual(recomputeSkills(s))
    expect(mergeProgress(s, makeState({ deviceId: 'other-device' })).skills).toEqual(s.skills)
    store.flushProgress()
    const again = await freshStore()
    expect(again.getProgress().skills).toEqual(s.skills)
  })

  it('a redeemed bonus joins the tally of a set rebuilt from its answers (its record gone) too', async () => {
    const store = await freshStore()
    const p = store.startSession('practice', 'L1', { total: 3 })
    answer(store, p.id, true)
    answer(store, p.id, true)
    answer(store, p.id, false, { skillId: 'S2' })
    const bonus = bonusAnswer(store, p.id, true, { skillId: 'S2' })
    store.replaceProgress({ ...store.getProgress(), sessions: [] })
    const done = store.finishSession(p.id, { total: 3, bonusRedeemed: true })
    expect(done).toMatchObject({ total: 3, correct: 3, bonusRedeemed: true })
    expect(done.attemptIds).not.toContain(bonus.id)
    const s = store.getProgress()
    expect(s.skills.S2.level).toBe('proficient')
    expect(s.skills).toEqual(recomputeSkills(s))
  })

  it('a missed bonus lowers no level: the set’s kinds end as its own answers leave them', async () => {
    const store = await freshStore()
    // S2 asked four times, one missed: 3 of 4, Familiar. Counted, the missed bonus would make it 3 of 5 (60 %).
    const p = store.startSession('practice', 'L1', { total: 4 })
    for (const right of [true, false, true, true]) answer(store, p.id, right, { skillId: 'S2' })
    bonusAnswer(store, p.id, false, { skillId: 'S2' })
    store.finishSession(p.id)
    const s = store.getProgress()
    expect(s.skills.S2.level).toBe('familiar')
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

describe('practice sets saved before the bonus answer was saved apart', () => {
  const KEY = 'tangent.progress.v1'

  /** Saved progress holding these sets, as an older version saved it (plain uuid-style ids, no mark). */
  function savedState(sets: { session: SessionRecord; attempts: Attempt[] }[], deviceId = 'device-local'): ProgressState {
    const s = makeState({ deviceId, attempts: sets.flatMap((x) => x.attempts), sessions: sets.map((x) => x.session) })
    return { ...s, skills: recomputeSkills(s) }
  }

  /** The simulations' set, saved the old way: 8 questions, the first one missed, then the bonus (the 9th answer) missed too. */
  const missedBonusSet = () => sessionWith([false, true, true, true, true, true, true, true, false].map((correct) => ({ correct })))

  it('reads a missed bonus as the set’s own score, keeps its answer for review, and saves it so once', async () => {
    const old = missedBonusSet()
    const bonusId = old.attempts[8].id
    storage.setItem(KEY, JSON.stringify(savedState([old])))
    const writes = storage.writeCount(KEY)
    const store = await freshStore()
    const s = store.getProgress()
    const x = s.sessions[0]
    // 7 of 8 (88 %), what the summary said, not the 7 of 9 (78 %) it was saved as
    expect(x).toMatchObject({ total: 8, correct: 7 })
    expect(x.attemptIds).toEqual(old.session.attemptIds.slice(0, 8))
    expect(sessionScorePct(x)).toBe(88)
    expect(lessonStatus(s, makeLesson('L1', ['S1'])).practiceBest).toBe(88)
    const row = activityLog(s).find((r) => r.sessionId === x.id)
    expect(row?.score).toMatchObject({ correct: 7, total: 8, pct: 88 })
    // the bonus question's time still counts in the set's
    expect(row?.seconds).toBe(9 * 30)
    // the bonus answer stays, with the set's session id: review and the mistakes list still see it
    expect(s.attempts.find((a) => a.id === bonusId)?.sessionId).toBe(x.id)
    expect(mistakes(s).map((a) => a.id)).toContain(bonusId)
    expect(s.skills).toEqual(recomputeSkills(s))

    // saved the new way, once: the next load finds nothing to change
    vi.advanceTimersByTime(store.WRITE_DELAY_MS)
    expect(storage.writeCount(KEY)).toBe(writes + 1)
    expect(JSON.parse(storage.getItem(KEY) ?? '{}').sessions[0]).toMatchObject({ total: 8, correct: 7 })
    const again = await freshStore()
    expect(again.getProgress().sessions[0]).toEqual(x)
    expect(again.getProgress().attempts).toHaveLength(9)
    vi.advanceTimersByTime(again.WRITE_DELAY_MS)
    expect(storage.writeCount(KEY)).toBe(writes + 1)
  })

  it('reads a redeemed bonus as a perfect set of the set’s own questions', async () => {
    const old = sessionWith([true, false, true, true, true].map((correct) => ({ correct })), { bonusRedeemed: true })
    storage.setItem(KEY, JSON.stringify(savedState([old])))
    const store = await freshStore()
    const x = store.getProgress().sessions[0]
    expect(x).toMatchObject({ total: 4, correct: 4, bonusRedeemed: true })
    expect(x.attemptIds).not.toContain(old.attempts[4].id)
    expect(sessionScorePct(x)).toBe(100)
    expect(store.getProgress().attempts).toHaveLength(5)
    expect(store.getProgress().skills).toEqual(recomputeSkills(store.getProgress()))
  })

  it('leaves a redeemed set as saved when the missed kind had one question in it, so no level it reached drops', async () => {
    // S2 asked once and missed, then the bonus (another S2) right: the old way's tally gave S2 2 of 2, proficient
    const old = sessionWith(
      [{ correct: true }, { skillId: 'S2', correct: false }, { correct: true }, { correct: true }, { skillId: 'S2', correct: true }],
      { bonusRedeemed: true },
    )
    const saved = savedState([old])
    expect(saved.skills.S2.level).toBe('proficient')
    storage.setItem(KEY, JSON.stringify(saved))
    const writes = storage.writeCount(KEY)
    const store = await freshStore()
    const s = store.getProgress()
    expect(s.sessions[0]).toEqual(normalizeProgress(saved)?.sessions[0])
    expect(sessionScorePct(s.sessions[0])).toBe(100)
    expect(s.skills.S2.level).toBe('proficient')
    expect(s.skills).toEqual(recomputeSkills(s))
    vi.advanceTimersByTime(store.WRITE_DELAY_MS)
    expect(storage.writeCount(KEY)).toBe(writes)
  })

  it('leaves every other set as it was saved, this version’s own sets first of all', async () => {
    const first = await freshStore()
    // A set this version saved that ended with two misses of the same kind at the same difficulty (no
    // bonus is offered then; a lesson with two such questions can give one) reads like an old set with
    // a missed bonus. Its id says how it was saved, so it stays 6 of 8.
    const mine = first.startSession('practice', 'L1', { total: 8 })
    expect(mine.id.startsWith(first.BONUS_APART_PREFIX)).toBe(true)
    expect(first.startSession('quiz', 'L1').id.startsWith(first.BONUS_APART_PREFIX)).toBe(false)
    for (const right of [true, true, true, true, true, false, true, false]) answer(first, mine.id, right, { difficulty: 3 })
    first.finishSession(mine.id)
    first.flushProgress()
    const saved = JSON.parse(storage.getItem(KEY) ?? '{}') as ProgressState

    const otherDifficulty = sessionWith([false, true, true, false].map((correct) => ({ correct })))
    otherDifficulty.attempts[3].difficulty = 2
    const others = [
      // an older version's set whose bonus offer was declined: one miss, nothing after it
      sessionWith([true, false, true, true].map((correct) => ({ correct }))),
      // a last answer wrong, but not like the one miss before it: another kind, another difficulty
      sessionWith([{ correct: false }, { correct: true }, { correct: true }, { skillId: 'S2', correct: false }]),
      otherDifficulty,
      // two misses before the last answer: no bonus was offered
      sessionWith([false, false, true, false].map((correct) => ({ correct }))),
      // not a finished lesson set: a quiz, a set left part-way, a per-skill set
      sessionWith([false, true, true, false].map((correct) => ({ correct })), { mode: 'quiz' }),
      sessionWith([false, true, true, false].map((correct) => ({ correct })), { finished: false }),
      sessionWith([false, true, true, false].map((correct) => ({ correct })), { scope: { kind: 'skill', id: 'S1' } }),
    ]
    const state: ProgressState = {
      ...saved,
      attempts: [...saved.attempts, ...others.flatMap((o) => o.attempts)],
      sessions: [...saved.sessions, ...others.map((o) => o.session)],
    }
    storage.setItem(KEY, JSON.stringify(state))
    const writes = storage.writeCount(KEY)

    const store = await freshStore()
    expect(store.getProgress().sessions).toEqual(normalizeProgress(state)?.sessions)
    expect(store.getProgress().sessions.find((x) => x.id === mine.id)).toMatchObject({ total: 8, correct: 6 })
    vi.advanceTimersByTime(store.WRITE_DELAY_MS)
    expect(storage.writeCount(KEY)).toBe(writes)
  })

  it('reads a set another tab saved the old way (a tab still on an older version), also when both tabs changed things', async () => {
    const store = await freshStore()
    const deviceId = store.getProgress().deviceId
    const old = missedBonusSet()
    win.dispatchEvent(storageEvent(KEY, JSON.stringify(savedState([old], deviceId))))
    expect(store.getProgress().sessions[0]).toMatchObject({ id: old.session.id, total: 8, correct: 7 })
    expect(store.getProgress().skills).toEqual(recomputeSkills(store.getProgress()))

    // this tab has a change of its own not saved yet: the two are merged, the older tab's set read the new way
    const mine = store.startSession('practice', 'L1')
    const later = missedBonusSet()
    win.dispatchEvent(storageEvent(KEY, JSON.stringify(savedState([old, later], deviceId))))
    const s = store.getProgress()
    expect(s.sessions.map((x) => x.id).sort()).toEqual([old.session.id, later.session.id, mine.id].sort())
    for (const id of [old.session.id, later.session.id]) expect(s.sessions.find((x) => x.id === id)).toMatchObject({ total: 8, correct: 7 })
    expect(s.attempts).toHaveLength(18)
    expect(s.skills).toEqual(recomputeSkills(s))
  })

  it('reads a merged copy right: the account’s old copy brings the bonus answer back into the set, and replaceProgress takes it out', async () => {
    const old = missedBonusSet()
    storage.setItem(KEY, JSON.stringify(savedState([old])))
    const store = await freshStore()
    const local = store.getProgress()
    expect(local.sessions[0].attemptIds).toHaveLength(8)
    // the account's copy, uploaded by a device still on an older version: a merge unions the set's answers
    const merged = mergeProgress(local, { ...savedState([old]), deviceId: 'other-device' })
    expect(merged.sessions[0].attemptIds).toHaveLength(9)
    store.replaceProgress(merged)
    const s = store.getProgress()
    expect(s.sessions[0]).toMatchObject({ total: 8, correct: 7 })
    expect(s.sessions[0].attemptIds).toEqual(old.session.attemptIds.slice(0, 8))
    expect(s.attempts).toHaveLength(9)
    expect(s.skills).toEqual(recomputeSkills(s))
    expect(JSON.parse(storage.getItem(KEY) ?? '{}').sessions[0]).toMatchObject({ total: 8, correct: 7 })
  })
})

describe('video progress', () => {
  const tick = (store: Store, positionSec: number, playedDeltaSec = 5, durationSec = 100) =>
    store.recordVideoProgress('L1', { positionSec, durationSec, playedDeltaSec })
  /** Plays from `from` (where the last report was) to `to` as the player reports it: every 5 s of playing at `rate`. */
  const play = (store: Store, from: number, to: number, { rate = 1, durationSec = 100 } = {}) => {
    for (let pos = from; pos < to; ) {
      const next = Math.min(to, pos + 5 * rate)
      tick(store, next, (next - pos) / rate, durationSec)
      pos = next
    }
  }

  it('knows the player’s fastest speed', async () => {
    const store = await freshStore()
    expect(store.MAX_PLAYBACK_RATE).toBe(Math.max(...PLAYBACK_RATES))
  })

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

  it('counts the video as watched once 90 % has been played, and commits that at once', async () => {
    const store = await freshStore()
    play(store, 0, 85)
    expect(store.peekVideoProgress('L1')?.completed).toBe(false)
    play(store, 85, 90)
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 90, watchedSec: 90, completed: true })
  })

  it('seeking to the end and letting it play out is not watching it (no “Video watched” with 0 minutes)', async () => {
    const store = await freshStore()
    tick(store, 97, 0) // seeked while paused
    tick(store, 100, 3) // played the last 3 s; the video ended
    store.flushProgress()
    // only the 3 s that played count
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 3, watchedSec: 3, lastPositionSec: 100, completed: false })
    // the same, seeking while it plays: 2 s from the start, then the last 3 s
    store.recordVideoProgress('L2', { positionSec: 100, durationSec: 100, playedDeltaSec: 5 })
    store.flushProgress()
    expect(store.getProgress().videos.L2).toMatchObject({ maxWatchedSec: 5, watchedSec: 5, completed: false })
  })

  it('a jump ahead counts only what is then played, however far it goes', async () => {
    const store = await freshStore()
    play(store, 0, 30)
    tick(store, 60, 0) // jumped ahead while paused
    play(store, 60, 80)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 50, watchedSec: 50, lastPositionSec: 80 })
    tick(store, 30, 0) // back to where they were
    tick(store, 45, 5) // played 5 s and pressed "Forward 10 seconds": the 5 s count, the 10 s skipped do not
    store.flushProgress()
    expect(store.getProgress().videos.L1.maxWatchedSec).toBe(55)
    // filling the gap counts it, playing 60 to 80 again does not, and the rest finishes it
    play(store, 45, 80)
    play(store, 80, 100)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 90, completed: true })
  })

  it('counts a video played at 2x, the fastest speed', async () => {
    const store = await freshStore()
    play(store, 0, 100, { rate: 2 })
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 100, watchedSec: 50, completed: true })
  })

  it('needs the playing time too: skipping most of it 15 s at a time never counts as watched', async () => {
    const store = await freshStore()
    // at 2x, 5 s of playing (10 s of video), then each time 10 s of video and a 15 s skip, to the end
    tick(store, 10, 5)
    for (let pos = 10; pos < 100; pos += 25) tick(store, Math.min(100, pos + 25), 5)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 50, watchedSec: 25, completed: false })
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
    play(store, 0, 60)
    tick(store, 30) // went back and played
    store.flushProgress()
    expect(store.getProgress().videos.L1.maxWatchedSec).toBe(60)
    tick(store, 60, 0)
    play(store, 60, 95)
    tick(store, 104, 5) // a position just past the end
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 100, completed: true })
  })

  it('carries the furthest point over as the same share when the video is replaced by one of another length', async () => {
    const store = await freshStore()
    play(store, 0, 40) // 40 of 100 s
    store.flushProgress()
    // the replacement is 200 s long: 40 % of it is 80 s, not 40 s of the new timeline
    tick(store, 10, 5, 200)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 80, lastPositionSec: 10, durationSec: 200, completed: false })
    // playing on from the carried point moves it on as usual
    tick(store, 80, 0, 200)
    play(store, 80, 120, { durationSec: 200 })
    store.flushProgress()
    expect(store.getProgress().videos.L1.maxWatchedSec).toBe(120)
  })

  it('a shorter replacement scales the furthest point down, and a finished video stays finished', async () => {
    const store = await freshStore()
    play(store, 0, 95) // finished the 100 s video
    store.flushProgress()
    expect(store.getProgress().videos.L1.completed).toBe(true)
    tick(store, 5, 5, 50)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 47.5, durationSec: 50, completed: true })
  })

  it('leaves the furthest point alone when the length differs by 1.5 s or less (the same video)', async () => {
    const store = await freshStore()
    play(store, 0, 60)
    store.flushProgress()
    tick(store, 20, 5, 101.5)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 60, durationSec: 101.5 })
    // an unknown length (0) keeps the stored one and rescales nothing
    tick(store, 30, 5, 0)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 60, durationSec: 101.5 })
  })

  it('loads old saved progress: a “watched” reached by seeking to the end is dropped, a real one kept', async () => {
    const video = (over: Record<string, unknown>) => ({ lessonId: 'L1', lastPositionSec: 100, durationSec: 100, completed: true, updatedAt: 1_000, ...over })
    const videos = {
      L1: video({ maxWatchedSec: 100, watchedSec: 4 }),
      L2: video({ lessonId: 'L2', maxWatchedSec: 95, watchedSec: 98 }),
      L3: video({ lessonId: 'L3', maxWatchedSec: 100, watchedSec: 51 }), // watched at 2x
    }
    storage.setItem('tangent.progress.v1', JSON.stringify({ schemaVersion: 1, deviceId: 'old-device', updatedAt: 1_000, attempts: [], sessions: [], skills: {}, videos }))
    const store = await freshStore()
    const loaded = store.getProgress().videos
    expect(loaded.L1).toMatchObject({ completed: false, maxWatchedSec: 8, watchedSec: 4, lastPositionSec: 100 })
    expect(loaded.L2).toMatchObject({ completed: true, maxWatchedSec: 95 })
    expect(loaded.L3).toMatchObject({ completed: true, maxWatchedSec: 100 })
    // playing it through from the start counts as usual (on top of the 4 s it had played: at most 8 s of video)
    tick(store, 0, 0)
    play(store, 0, 90)
    store.flushProgress()
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 98, completed: true })
  })
})

/**
 * The lesson player as components/video/useProgressReporter.ts drives the store: a report every 5 s
 * of playing (with the real time played since the previous one), one on pause and at the end, one
 * for a seek while paused, and for a skip while playing one where it was (with the time played so
 * far) and one where it landed (nothing played), each left out when it would say nothing new, as
 * the reporter does. With `Player.reportsSkips` false it is a player that reports no skip (the
 * reporter before Nov 30), whose reports can hold one: the store must still never count a skip.
 * Real time passes on the fake clock, so the store commits on its own schedule.
 */
class Player {
  static reportsSkips = true
  pos: number
  rate: number
  readonly durationSec: number
  readonly lessonId: string
  private readonly store: Store
  private pending = 0
  /** real time since the 5 s reports' last tick (a skip's reports leave it be) */
  private sinceReport = 0
  private lastReported = -1
  constructor(store: Store, durationSec: number, rate = 1, at = 0, lessonId = 'L1') {
    this.store = store
    this.durationSec = durationSec
    this.rate = rate
    this.pos = at
    this.lessonId = lessonId
  }

  private report(tick = true): void {
    this.store.recordVideoProgress(this.lessonId, { positionSec: this.pos, durationSec: this.durationSec, playedDeltaSec: Math.round(this.pending * 10) / 10 })
    this.pending = 0
    this.lastReported = this.pos
    if (tick) this.sinceReport = 0
  }

  /** a skip's report, left out as the reporter leaves it out: nothing played and no move */
  private skipReport(): void {
    if (this.pending >= 0.05 || Math.abs(this.pos - this.lastReported) >= 0.5) this.report(false)
  }

  /** plays for `wallSec` seconds of real time, or to the end (reported, as the player does on 'ended') */
  play(wallSec = Infinity): this {
    let left = wallSec
    while (left > 1e-9) {
      const step = Math.min(left, 5 - this.sinceReport, (this.durationSec - this.pos) / this.rate)
      this.pos += step * this.rate
      this.pending += step
      this.sinceReport += step
      left -= step
      vi.advanceTimersByTime(step * 1000)
      if (this.pos >= this.durationSec - 1e-9) {
        this.pos = this.durationSec
        this.report()
        return this
      }
      if (this.sinceReport >= 5 - 1e-9) this.report()
    }
    return this
  }

  /** plays on to `t` seconds into the video */
  playTo(t: number): this {
    return this.play((t - this.pos) / this.rate)
  }

  /** a skip while playing (the 10 s buttons, a chapter, the seek bar): reported where it starts and lands */
  jump(by: number): this {
    if (Player.reportsSkips) this.skipReport()
    this.pos = Math.min(this.durationSec, Math.max(0, this.pos + by))
    if (Player.reportsSkips) this.skipReport()
    return this
  }

  jumpTo(t: number): this {
    return this.jump(t - this.pos)
  }

  pause(): this {
    this.report()
    return this
  }

  /** a seek while paused, reported at once */
  seekPaused(t: number): this {
    this.pos = t
    this.report()
    return this
  }
}

/** The lesson player, and a player that reports no skip (its reports can hold one). */
const REPORTERS = [
  ['the lesson player', true],
  ['skips not reported', false],
] as const

describe.each(REPORTERS)('video watched: skips, seeks, speeds, reloads, tabs and replacements (%s)', (_, reportsSkips) => {
  beforeEach(() => {
    Player.reportsSkips = reportsSkips
  })
  afterEach(() => {
    Player.reportsSkips = true
  })
  const saved = (store: Store, lessonId = 'L1') => {
    store.flushProgress()
    return store.getProgress().videos[lessonId]
  }
  /** what the next page load reads back */
  const reloaded = async () => {
    vi.advanceTimersByTime(24 * 60 * 60 * 1000) // the next day
    return freshStore()
  }

  it.each([1, 1.5, 2])('three 10 s skips at 19.8 s, then played to the end at %sx: watched (553 s video)', async (rate) => {
    const store = await freshStore()
    new Player(store, 553, rate).playTo(19.8).jump(10).jump(10).jump(10).play()
    const v = saved(store)
    expect(v.completed).toBe(true)
    expect(v.maxWatchedSec).toBeCloseTo(523, 0) // the 30 s skipped are not counted
    expect(v.watchedSec).toBeCloseTo(523 / rate, 0)
  })

  it.each([1, 1.5, 2])('two quick 10 s skips inside one report, then played to the end at %sx: watched', async (rate) => {
    const store = await freshStore()
    new Player(store, 553, rate).playTo(31).jump(10).play(0.5).jump(10).play()
    const v = saved(store)
    expect(v.completed).toBe(true)
    expect(v.maxWatchedSec).toBeCloseTo(533, 0)
  })

  it('the seek bar clicked 25 s ahead while paused, then played to the end: watched', async () => {
    const store = await freshStore()
    new Player(store, 600).playTo(37).pause().seekPaused(62).play()
    expect(saved(store)).toMatchObject({ maxWatchedSec: 575, watchedSec: 575, completed: true })
  })

  it('opened at ?t=300 and played to the end, then 0 to 301 on a later visit: watched', async () => {
    const first = await freshStore()
    new Player(first, 601, 1, 300).play()
    expect(saved(first)).toMatchObject({ maxWatchedSec: 301, watchedSec: 301, lastPositionSec: 601, completed: false })
    const later = await reloaded()
    new Player(later, 601).playTo(301).pause()
    expect(saved(later)).toMatchObject({ maxWatchedSec: 601, watchedSec: 602, completed: true })
  })

  it('jumping to a chapter, then going back for the part skipped another day: watched', async () => {
    const first = await freshStore()
    new Player(first, 600).playTo(60).jumpTo(240).play()
    expect(saved(first)).toMatchObject({ completed: false })
    expect(saved(first).maxWatchedSec).toBeCloseTo(420, 0)
    const later = await reloaded()
    new Player(later, 600).seekPaused(60).playTo(240).pause()
    expect(saved(later).completed).toBe(true)
  })

  it.each([0.5, 1, 2])('playing nearly all of it at %sx with many skips back and forward: watched', async (rate) => {
    const store = await freshStore()
    const p = new Player(store, 600, rate)
    // every 30 s of video: forward 10 s, a moment of playing, back 10 s; and back 10 s to hear a part again
    for (let t = 20; t < 560; t += 30) p.playTo(t).jump(10).play(0.4).jump(-10).playTo(t + 12).jump(-10)
    p.play()
    const v = saved(store)
    expect(v.completed).toBe(true)
    expect(v.maxWatchedSec).toBeGreaterThanOrEqual(0.9 * 600)
    expect(v.maxWatchedSec).toBeLessThanOrEqual(600)
  })

  it('played in two tabs, one after the other: watched', async () => {
    const tabA = await freshStore()
    const tabB = await freshStore()
    new Player(tabA, 600).playTo(300).pause()
    tabA.flushProgress()
    win.dispatchEvent(storageEvent(tabA.STORAGE_KEY, storage.getItem(tabA.STORAGE_KEY)))
    expect(tabB.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 300, lastPositionSec: 300 })
    new Player(tabB, 600, 1, 300).play()
    expect(saved(tabB)).toMatchObject({ maxWatchedSec: 600, completed: true })
  })

  it('seeking to the end, or near it, and letting it play: not watched, whenever it is done', async () => {
    const store = await freshStore()
    new Player(store, 600, 1, 0, 'A').seekPaused(595).play()
    new Player(store, 600, 1, 0, 'B').seekPaused(540).play() // the last 10 %
    new Player(store, 600, 2, 0, 'C').playTo(10).jumpTo(545).play() // while playing, at 2x
    for (const id of ['A', 'B', 'C']) expect(saved(store, id).completed).toBe(false)
    expect(saved(store, 'A').maxWatchedSec).toBe(5)
    expect(saved(store, 'B').maxWatchedSec).toBe(60)
    expect(saved(store, 'C').maxWatchedSec).toBeCloseTo(65, 0)
    // nor after a reload, nor when done again: the same last minute counts once
    const later = await reloaded()
    new Player(later, 600, 1, 0, 'B').seekPaused(540).play()
    expect(saved(later, 'B')).toMatchObject({ maxWatchedSec: 60, watchedSec: 120, completed: false })
  })

  it.each([1, 2])('seeking to the middle and playing the second half at %sx: half watched, not watched', async (rate) => {
    const store = await freshStore()
    new Player(store, 600, rate).seekPaused(300).play()
    expect(saved(store)).toMatchObject({ maxWatchedSec: 300, completed: false })
  })

  it('playing the first half twice in one visit counts it once', async () => {
    const store = await freshStore()
    new Player(store, 600).playTo(300).jumpTo(0).playTo(300).pause()
    expect(saved(store)).toMatchObject({ maxWatchedSec: 300, watchedSec: 600, completed: false })
  })

  it('a lesson finished at 2x stays finished when its video is replaced by a longer one, through a reload', async () => {
    const store = await freshStore()
    new Player(store, 600, 2).play()
    expect(saved(store)).toMatchObject({ maxWatchedSec: 600, watchedSec: 300, completed: true })
    // one report on the 720 s replacement (admin "Replace a video")
    new Player(store, 720, 2).play(5).pause()
    const v = saved(store)
    // the time played is not scaled ("time watched" stays 305 s), so the share carried over stops at what it covers
    expect(v).toMatchObject({ maxWatchedSec: 610, watchedSec: 305, durationSec: 720, completed: true })
    const later = await reloaded()
    expect(later.getProgress().videos.L1).toEqual(v)
    expect(normalizeProgress(JSON.parse(JSON.stringify(later.getProgress())))?.videos.L1).toEqual(v)
    // and playing the new video on adds to it as usual
    new Player(later, 720, 2, 10).playTo(60).pause()
    expect(saved(later)).toMatchObject({ maxWatchedSec: 660, watchedSec: 330, completed: true })
  })

  it.each([1, 2])('a part played again after a reload (“Start over”) counts once, at %sx', async (rate) => {
    const first = await freshStore()
    new Player(first, 600, rate).playTo(300).pause()
    expect(saved(first)).toMatchObject({ maxWatchedSec: 300, completed: false })
    const later = await reloaded()
    // the player resumes at 300; "Start over" goes back to 0 and the first half plays again
    const p = new Player(later, 600, rate, 300).seekPaused(0).playTo(300).pause()
    expect(saved(later)).toMatchObject({ maxWatchedSec: 300, watchedSec: 600 / rate, completed: false })
    // the rest still counts
    p.play()
    expect(saved(later)).toMatchObject({ maxWatchedSec: 600, completed: true })
  })

  it('the first half on two days, then on a third: still half (never “Video watched”)', async () => {
    let store = await freshStore()
    for (let day = 0; day < 3; day++) {
      new Player(store, 600).playTo(300).pause()
      store = await reloaded()
    }
    expect(store.getProgress().videos.L1).toMatchObject({ maxWatchedSec: 300, watchedSec: 900, completed: false })
  })

  it('the same half in two tabs open side by side counts once', async () => {
    const tabA = await freshStore()
    new Player(tabA, 300, 1, 0, 'L2').playTo(5).pause() // the progress exists before tab B opens
    tabA.flushProgress()
    const tabB = await freshStore()
    tabB.getProgress()
    new Player(tabA, 600).playTo(300).pause()
    tabA.flushProgress()
    // what tab B hears: the progress, then the parts played that go with it
    for (const key of [tabA.STORAGE_KEY, tabA.PLAYED_KEY]) win.dispatchEvent(storageEvent(key, storage.getItem(key)))
    const p = new Player(tabB, 600).playTo(300).pause()
    expect(saved(tabB)).toMatchObject({ maxWatchedSec: 300, watchedSec: 600, completed: false })
    p.play()
    expect(saved(tabB)).toMatchObject({ maxWatchedSec: 600, completed: true })
  })

  it('keeps the parts played beside the progress, for that progress only', async () => {
    const store = await freshStore()
    new Player(store, 600).playTo(100).jumpTo(200).playTo(300).pause()
    store.flushProgress()
    const played = JSON.parse(storage.getItem(store.PLAYED_KEY) ?? '{}')
    expect(played.deviceId).toBe(store.getProgress().deviceId)
    expect(played.videos.L1[0]).toBe(600)
    expect(played.videos.L1.length).toBe(5) // two parts: from the start, and around 200 to 300
    // the synced record keeps exactly its eight fields (the parts played stay on this browser)
    expect(Object.keys(store.getProgress().videos.L1).sort()).toEqual(['completed', 'days', 'durationSec', 'lastPositionSec', 'lessonId', 'maxWatchedSec', 'updatedAt', 'watchedSec'])
    // a reset forgets them, and parts saved for other progress are not used
    store.resetProgress()
    expect(storage.getItem(store.PLAYED_KEY)).toBeNull()
    storage.setItem(store.PLAYED_KEY, JSON.stringify({ deviceId: 'someone-else', videos: { L1: [600, 0, 600] } }))
    const later = await reloaded()
    new Player(later, 600).playTo(300).pause()
    expect(saved(later)).toMatchObject({ maxWatchedSec: 300, completed: false })
  })

  it('a half played on another device, then again here: counts once; the rest finishes it', async () => {
    // only the synced record is here (no parts played saved on this browser)
    const other = await freshStore()
    new Player(other, 600).playTo(300).pause()
    other.flushProgress()
    storage.removeItem(other.PLAYED_KEY)
    const here = await reloaded()
    const p = new Player(here, 600, 1, 300).seekPaused(0).playTo(300).pause()
    expect(saved(here)).toMatchObject({ maxWatchedSec: 300, completed: false })
    p.play()
    expect(saved(here)).toMatchObject({ maxWatchedSec: 600, completed: true })
  })

  it('opened at ?t=300 on another device, then 0 to 301 here: watched', async () => {
    const other = await freshStore()
    new Player(other, 601, 1, 300).play()
    other.flushProgress()
    storage.removeItem(other.PLAYED_KEY)
    const here = await reloaded()
    new Player(here, 601).playTo(301).pause()
    expect(saved(here)).toMatchObject({ maxWatchedSec: 601, completed: true })
  })

  it.each([
    ['in the same visit', false],
    ['on a later visit', true],
  ])('partly watched at 2x, then a longer replacement played to the end %s: watched', async (_, reload) => {
    let store = await freshStore()
    new Player(store, 600, 2).playTo(500).pause()
    expect(saved(store)).toMatchObject({ maxWatchedSec: 500, watchedSec: 250, completed: false })
    if (reload) store = await reloaded()
    // the 720 s replacement, resumed at the same share (600 s) and played to the end at 2x
    new Player(store, 720, 2, 600).play()
    const v = saved(store)
    // everything was played in proportion; the saved amount stays within what 310 s at 2x covers
    expect(v).toMatchObject({ maxWatchedSec: 620, watchedSec: 310, durationSec: 720, completed: true })
    const later = await reloaded()
    expect(later.getProgress().videos.L1).toEqual(v)
    expect(normalizeProgress(JSON.parse(JSON.stringify(later.getProgress())))?.videos.L1).toEqual(v)
  })

  it('partly watched at 2x on another device, then the longer replacement played to the end here: watched', async () => {
    const other = await freshStore()
    new Player(other, 600, 2).playTo(500).pause()
    other.flushProgress()
    storage.removeItem(other.PLAYED_KEY)
    const here = await reloaded()
    new Player(here, 720, 2, 600).play()
    expect(saved(here)).toMatchObject({ watchedSec: 310, durationSec: 720, completed: true })
  })

  it('a longer replacement does not make seeking to its end count', async () => {
    const store = await freshStore()
    new Player(store, 600).playTo(100).pause()
    new Player(store, 720, 1, 120).seekPaused(650).play()
    expect(saved(store)).toMatchObject({ completed: false })
    expect(saved(store).maxWatchedSec).toBeCloseTo(190, 0) // 100 s as 120 s of the new video, and the last 70 s
  })
})

describe.each(REPORTERS)('video watched with the speed known from the page (media events; %s)', (_, reportsSkips) => {
  let doc: EventTarget & { playbackRate: number }
  beforeEach(() => {
    Player.reportsSkips = reportsSkips
    doc = Object.assign(new EventTarget(), { playbackRate: 1 })
    vi.stubGlobal('document', doc)
  })
  afterEach(() => {
    Player.reportsSkips = true
  })
  /** the player's speed control (or the video element itself): a 'ratechange' event on the page */
  const speed = (p: Player, rate: number): Player => {
    p.rate = rate
    doc.playbackRate = rate
    doc.dispatchEvent(new Event('ratechange'))
    return p
  }
  /** the page loads and the video starts playing at `rate` (a 'playing' event) */
  const start = async (durationSec: number, rate = 1) => {
    storage.clear()
    const store = await freshStore()
    store.getProgress()
    const p = new Player(store, durationSec, rate)
    doc.playbackRate = rate
    doc.dispatchEvent(new Event('playing'))
    return { store, p }
  }
  const saved = (store: Store) => {
    store.flushProgress()
    return store.getProgress().videos.L1
  }

  it('a 5 s skip in every report at 1x is not playing at 2x: half counts', async () => {
    const { store, p } = await start(600)
    while (p.pos < 600) p.play(2.5).jump(5).play(2.5)
    const v = saved(store)
    expect(v.completed).toBe(false)
    expect(v.maxWatchedSec).toBeGreaterThan(290)
    expect(v.maxWatchedSec).toBeLessThan(320)
  })

  it('one short skip at 1x is not counted', async () => {
    const { store, p } = await start(600)
    p.playTo(102).jump(5).play()
    expect(saved(store).maxWatchedSec).toBeCloseTo(595, 0)
  })

  it('speeds changed on the way (the speed control, or the element) all count: nothing played is lost', async () => {
    const { store, p } = await start(189) // the shortest lesson video is about this long
    p.playTo(21)
    for (const rate of [2, 1.25, 2, 0.75, 1.75, 2, 1, 2]) speed(p, rate).play(7.3)
    p.play()
    const v = saved(store)
    expect(v.completed).toBe(true)
    expect(v.maxWatchedSec).toBeGreaterThanOrEqual(188)
  })

  it('three 30 s skips, then to the end at 2x: what played counts, not the 90 s skipped', async () => {
    // watched once the 90 s are under a tenth of the video (no lesson video is that long yet)
    for (const [length, watched] of [
      [1000, true],
      [287, false],
    ] as const) {
      const { store, p } = await start(length, 2)
      p.playTo(40).jump(30).play(3).jump(30).play(3).jump(30).play()
      const v = saved(store)
      expect(v.completed).toBe(watched)
      expect(v.maxWatchedSec).toBeCloseTo(length - 90, -1)
    }
  })

  it.each([0.5, 1, 1.5, 2])('played through at %sx with skips back and forward: watched', async (rate) => {
    const { store, p } = await start(600, rate)
    for (let t = 20; t < 560; t += 30) p.playTo(t).jump(10).play(0.4).jump(-10).playTo(t + 12).jump(-10)
    p.play()
    expect(saved(store).completed).toBe(true)
  })

  it('seeking to the end and letting it play: not watched', async () => {
    const { store, p } = await start(600, 2)
    p.seekPaused(560).play()
    expect(saved(store)).toMatchObject({ maxWatchedSec: 40, completed: false })
  })
})

/** A seeded random number generator (mulberry32): the same runs every time. */
function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('video watched: skipping ahead, then going back for every part skipped (the lesson player)', () => {
  let doc: EventTarget & { playbackRate: number }
  beforeEach(() => {
    doc = Object.assign(new EventTarget(), { playbackRate: 1 })
    vi.stubGlobal('document', doc)
  })
  const saved = (store: Store) => {
    store.flushProgress()
    return store.getProgress().videos.L1
  }
  /** the page loads (a new page: its own window and document) and the video starts playing at `rate` */
  const start = async (durationSec: number, rate: number) => {
    storage.clear()
    win = new EventTarget()
    vi.stubGlobal('window', win)
    doc = Object.assign(new EventTarget(), { playbackRate: 1 })
    vi.stubGlobal('document', doc)
    const store = await freshStore()
    store.getProgress()
    doc.playbackRate = rate
    doc.dispatchEvent(new Event('playing'))
    return { store, p: new Player(store, durationSec, rate) }
  }
  /**
   * Goes back for every part skipped, in a random order: by the seek bar while paused or by a skip
   * while playing, landing up to 2 s before it, and plays it through to up to 2 s past it.
   */
  const fill = (p: Player, gaps: readonly (readonly [number, number])[], random: () => number) => {
    const order = gaps.map((g) => [random(), g] as const).sort((x, y) => x[0] - y[0])
    for (const [, [from, to]] of order) {
      const at = Math.max(0, from - 2 * random())
      if (random() < 0.5) p.pause().seekPaused(at)
      else p.jumpTo(at)
      p.playTo(Math.min(p.durationSec, to + 2 * random()))
    }
    p.pause()
  }
  /**
   * Plays it through, pressing "Forward 10 seconds" `skips` times at random moments, then goes
   * back for every part skipped. Every second of the video is played, so all of it counts.
   */
  const skimThenFill = (p: Player, random: () => number, skips: number) => {
    const weights = [...Array(skips + 1)].map(() => 0.05 + random())
    const sum = weights.reduce((a, b) => a + b, 0)
    const playing = p.durationSec - 10 * skips - 1
    const gaps: [number, number][] = []
    for (let i = 0; i < skips; i++) {
      p.playTo(p.pos + (playing * weights[i]) / sum)
      const from = p.pos
      p.jump(10)
      gaps.push([from, p.pos])
    }
    p.play()
    fill(p, gaps, random)
    return gaps
  }

  it.each([1, 1.5, 2])('four Forward 10 s presses at %sx on the 188.9 s video, then every part skipped played: all of it counts', async (rate) => {
    const { store, p } = await start(188.9, rate)
    p.playTo(23.4).jump(10).playTo(61.7).jump(10).playTo(97.1).jump(10).playTo(142.3).jump(10).play()
    expect(saved(store).completed).toBe(false) // 40 s of 188.9 not played yet
    p.seekPaused(23.4).playTo(33.4).pause().seekPaused(61.7).playTo(71.7).jumpTo(97.1).playTo(107.1).jumpTo(142.3).playTo(152.3).pause()
    const v = saved(store)
    expect(v.completed).toBe(true)
    expect(v.maxWatchedSec).toBeGreaterThanOrEqual(188.4)
    expect(v.watchedSec).toBeCloseTo(188.9 / rate, 0)
  })

  it.each([
    [1, 12, 391.3],
    [1.5, 12, 391.3],
    [2, 12, 391.3],
    [1, 20, 600],
    [1.5, 20, 600],
    [2, 20, 600],
  ])('at %sx, %i skips on %s s, then every part skipped played: watched in each of 20 runs', async (rate, skips, length) => {
    for (let run = 0; run < 20; run++) {
      const random = seeded(1000 * skips + 10 * rate + run)
      const { store, p } = await start(length, rate)
      skimThenFill(p, random, skips)
      const v = saved(store)
      expect({ run, completed: v.completed }).toEqual({ run, completed: true })
      expect(v.maxWatchedSec).toBeGreaterThanOrEqual(length - 1)
      expect(v.maxWatchedSec).toBeLessThanOrEqual(length)
    }
  })

  it.each([1, 1.5, 2])('heavy skimming at %sx (1 to 3 s played, then 10 s skipped, to the end), then every gap played: watched in each of 15 runs', async (rate) => {
    for (let run = 0; run < 15; run++) {
      const random = seeded(77 + 10 * rate + run)
      const { store, p } = await start(391.3, rate)
      const gaps: [number, number][] = []
      while (p.pos < 391.3 - 15) {
        p.play(1 + 2 * random())
        const from = p.pos
        p.jump(10)
        gaps.push([from, p.pos])
      }
      p.play()
      // skimmed: only what played counts, never what was skipped
      const skimmed = saved(store)
      expect(skimmed.completed).toBe(false)
      expect(skimmed.maxWatchedSec).toBeLessThanOrEqual(skimmed.watchedSec * rate + 0.5)
      fill(p, gaps, random)
      const v = saved(store)
      expect({ run, completed: v.completed }).toEqual({ run, completed: true })
      expect(v.maxWatchedSec).toBeGreaterThanOrEqual(391.3 - 1)
    }
  })

  it.each([1, 2])('skipping ahead over and over at %sx, then letting it play: only what played counts', async (rate) => {
    const { store, p } = await start(600, rate)
    for (let i = 0; i < 40; i++) p.play(0.6).jump(10)
    p.play()
    const v = saved(store)
    expect(v.completed).toBe(false)
    expect(v.maxWatchedSec).toBeCloseTo(600 - 400, 0)
    expect(v.maxWatchedSec).toBeLessThanOrEqual(v.watchedSec * rate + 0.5)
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

describe('the days a video was played on (progress and the activity log from the first visit)', () => {
  it('keeps a day spent only watching when the same video plays again on a later day', async () => {
    vi.setSystemTime(new Date(2026, 3, 1, 16))
    const first = await freshStore()
    new Player(first, 600).playTo(120).pause()
    first.flushProgress()
    // three days later, after a reload: a few more minutes of the same video
    vi.setSystemTime(new Date(2026, 3, 4, 9))
    const later = await freshStore()
    new Player(later, 600, 1, 120).playTo(270).pause()
    later.flushProgress()
    const s = later.getProgress()
    expect(s.videos.L1.watchedSec).toBe(270)
    expect(s.videos.L1.days).toEqual({
      '2026-04-01': { at: expect.any(Number), sec: 120 },
      '2026-04-04': { at: expect.any(Number), sec: 150 },
    })
    // Days active keeps both squares
    const active = dailyActivity(s)
    expect(active.get('2026-04-01')).toMatchObject({ videos: 1 })
    expect(active.get('2026-04-04')).toMatchObject({ videos: 1 })
    // the activity log: a row for each day, with that day's minutes; only the latest says how far it got
    const rows = activityLog(s, { types: ['video'] })
    expect(rows.map((r) => [dayKey(r.ts), r.title, r.seconds, r.detail])).toEqual([
      ['2026-04-04', 'Watched 3 min of L1', 150, '45% of the video'],
      ['2026-04-01', 'Watched 2 min of L1', 120, ''],
    ])
  })

  it('adds to the day it is played on, and a seek alone adds no day', async () => {
    vi.setSystemTime(new Date(2026, 3, 1, 16))
    const store = await freshStore()
    const p = new Player(store, 600).playTo(60).pause()
    vi.advanceTimersByTime(60 * 60 * 1000)
    p.play(30).pause()
    store.flushProgress()
    expect(store.getProgress().videos.L1.days).toEqual({ '2026-04-01': { at: expect.any(Number), sec: 90 } })
    vi.setSystemTime(new Date(2026, 3, 2, 10))
    p.seekPaused(400)
    store.flushProgress()
    expect(Object.keys(store.getProgress().videos.L1.days ?? {})).toEqual(['2026-04-01'])
  })

  it('a record saved before Dec 2026 (no days) keeps its last day when it plays again', async () => {
    const apr1 = new Date(2026, 3, 1, 16).getTime()
    const saved = { lessonId: 'L1', maxWatchedSec: 300, watchedSec: 300, lastPositionSec: 300, durationSec: 600, completed: false, updatedAt: apr1 }
    storage.setItem('tangent.progress.v1', JSON.stringify({ schemaVersion: 1, deviceId: 'old-device', updatedAt: apr1, attempts: [], sessions: [], skills: {}, videos: { L1: saved } }))
    vi.setSystemTime(new Date(2026, 3, 4, 9))
    const store = await freshStore()
    new Player(store, 600, 1, 300).playTo(360).pause()
    store.flushProgress()
    expect(store.getProgress().videos.L1.days).toEqual({
      '2026-04-01': { at: apr1, sec: 300, total: true },
      '2026-04-04': { at: expect.any(Number), sec: 60 },
    })
    // the activity log: 5 min on the old day, 1 min on the new one (6 min in all, as watched)
    expect(activityLog(store.getProgress(), { types: ['video'] }).map((r) => [dayKey(r.ts), r.seconds])).toEqual([
      ['2026-04-04', 60],
      ['2026-04-01', 300],
    ])
    expect([...dailyActivity(store.getProgress()).keys()].sort()).toEqual(['2026-04-01', '2026-04-04'])
  })
})
