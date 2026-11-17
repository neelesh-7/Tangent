/**
 * Account facts (accountFacts.ts): the exact summary of a fixture progress state, malformed input,
 * the per-account throttle, the one-at-a-time backfill and the cascade when an account is deleted.
 * Every id and name here is a fixture.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BACKFILL_ROWS,
  FACTS_DAYS,
  FACTS_MAX_COURSES,
  FACTS_MAX_LESSONS,
  FACTS_MAX_MISTAKES,
  FACTS_MAX_SKILLS,
  FACTS_MAX_UNITS,
  FACTS_THROTTLE_MS,
  createAccountFacts,
  factsOf,
  readFacts,
} from './accountFacts.ts'
import { openDb, type Db } from './db.ts'
import type { AccountFactsService } from './statsTypes.ts'

const at = (iso: string) => Date.parse(iso)
/** 10:00 Eastern on Nov 10 */
const D1 = at('2026-11-10T15:00:00Z')
/** 23:30 Eastern (daylight time) on Oct 31 */
const D2 = at('2026-11-01T03:30:00Z')
/** 23:30 Eastern (standard time) on Nov 11 */
const D3 = at('2026-11-12T04:30:00Z')
/** 15:00 Eastern on Nov 16 */
const D4 = at('2026-11-16T20:00:00Z')
const NOW = at('2026-11-17T17:00:00Z')
const MIN = 60_000

const POWER = 'mcv4u.u1.power-rule'
const CHAIN = 'mcv4u.u1.chain-rule'
const PRODUCT = 'mcv4u.u1.product-rule'
const SKILL_A = 'mcv4u.power-rule.basic-polynomial'
const SKILL_B = 'mcv4u.chain-rule.outer-inner'

const part = (correct: boolean, over: Record<string, unknown> = {}) => ({
  partId: 'p1',
  promptSnapshot: '',
  correct,
  response: correct ? { kind: 'latex', latex: '3x^2' } : null,
  responseLatex: '',
  correctLatex: '3x^2',
  ...over,
})

const attempt = (id: string, sessionId: string, ts: number, correct: boolean, over: Record<string, unknown> = {}) => ({
  id,
  ts,
  sessionId,
  mode: 'practice',
  lessonId: POWER,
  skillId: SKILL_A,
  seed: 1,
  difficulty: 2,
  correct,
  timeSec: 20,
  parts: [part(correct)],
  stemSnapshot: '',
  ...over,
})

/** One learner's saved progress, as progress.ts stores it. */
function fixtureState(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    deviceId: 'fixture-device',
    updatedAt: D4,
    videos: {
      [POWER]: { lessonId: POWER, maxWatchedSec: 150, watchedSec: 180.4, lastPositionSec: 150, durationSec: 300, completed: false, updatedAt: D1 },
      [CHAIN]: { lessonId: CHAIN, maxWatchedSec: 290, watchedSec: 400, lastPositionSec: 10, durationSec: 300, completed: true, updatedAt: D2 },
      // opened, never played: not a video fact
      [PRODUCT]: { lessonId: PRODUCT, maxWatchedSec: 0, watchedSec: 0, lastPositionSec: 0, durationSec: 250, completed: false, updatedAt: D1 },
      'Not An Id': { maxWatchedSec: 100, watchedSec: 100, durationSec: 100, completed: true, updatedAt: D1 },
    },
    attempts: [
      attempt('a1', 's1', D1 + 5 * MIN, true),
      attempt('a2', 's1', D1 + 6 * MIN, false),
      attempt('t1', 'ut1', D3, true, { mode: 'unit-test' }),
      attempt('t2', 'ut1', D3, false, { mode: 'unit-test', parts: [part(false, { generic: 'blank' })] }),
      attempt('t3', 'ut1', D3, false, { mode: 'unit-test', parts: [part(false, { response: { kind: 'latex', latex: 'x' } })] }),
      attempt('t4', 'ut1', D3, true, { mode: 'unit-test' }),
      null,
      'junk',
    ],
    sessions: [
      // lesson practice: finished 7 of 10 (three of its answers were trimmed from the history), and one left open
      {
        id: 's1',
        mode: 'practice',
        lessonId: POWER,
        startedAt: D1,
        finishedAt: D1 + 20 * MIN,
        total: 10,
        correct: 7,
        attemptIds: ['a1', 'a2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9', 'x10'],
      },
      { id: 's2', mode: 'practice', lessonId: POWER, startedAt: D1 + 30 * MIN, finishedAt: null, total: 10, correct: 2, attemptIds: ['y1', 'y2', 'y3'] },
      // skill practice
      {
        id: 's3',
        mode: 'practice',
        lessonId: POWER,
        startedAt: D4,
        finishedAt: D4 + 10 * MIN,
        total: 5,
        correct: 5,
        attemptIds: [],
        scope: { kind: 'skill', id: SKILL_A },
      },
      // a timed unit test handed in when time ran out (30/40 = 75 %), 3 of 4 answered; another never handed in
      {
        id: 'ut1',
        mode: 'unit-test',
        lessonId: null,
        startedAt: D3 - 40 * MIN,
        finishedAt: D3,
        timedOut: true,
        total: 4,
        correct: 2,
        attemptIds: ['t1', 't2', 't3', 't4'],
        marks: { earned: 30, possible: 40, byCategory: {} },
        scope: { kind: 'unit', id: 'mcv4u.u1' },
        variant: 'timed',
      },
      {
        id: 'ut2',
        mode: 'unit-test',
        lessonId: null,
        startedAt: D4,
        finishedAt: null,
        total: 12,
        correct: 0,
        attemptIds: [],
        scope: { kind: 'unit', id: 'mcv4u.u1' },
      },
      // the untimed version
      {
        id: 'uu1',
        mode: 'unit-test',
        lessonId: null,
        startedAt: D4,
        finishedAt: D4 + 15 * MIN,
        total: 5,
        correct: 4,
        attemptIds: ['u1', 'u2', 'u3', 'u4', 'u5'],
        scope: { kind: 'unit', id: 'mcv4u.u1' },
        variant: 'untimed',
      },
      // the exam, 81 %
      {
        id: 'e1',
        mode: 'exam',
        lessonId: null,
        startedAt: D4,
        finishedAt: D4 + 90 * MIN,
        total: 30,
        correct: 24,
        attemptIds: [],
        marks: { earned: 81, possible: 100, byCategory: {} },
        scope: { kind: 'course', id: 'mcv4u' },
      },
      { id: 'r1', mode: 'review', lessonId: null, startedAt: D4, finishedAt: D4 + 5 * MIN, total: 5, correct: 3, attemptIds: [] },
      { id: 'r2', mode: 'review', lessonId: POWER, startedAt: D4, finishedAt: null, total: 5, correct: 0, attemptIds: [] },
      {
        id: 'c1',
        mode: 'challenge',
        lessonId: null,
        startedAt: D4,
        finishedAt: null,
        total: 8,
        correct: 1,
        attemptIds: [],
        scope: { kind: 'course', id: 'mcv4u' },
      },
      // an old lesson quiz is not counted
      { id: 'q1', mode: 'quiz', lessonId: POWER, startedAt: D4, finishedAt: D4, total: 5, correct: 5, attemptIds: [] },
      null,
      { mode: 5 },
    ],
    skills: {
      [SKILL_A]: {
        skillId: SKILL_A,
        level: 'proficient',
        correct: 9,
        total: 12,
        streak: 2,
        lastSeen: D4,
        misconceptions: { 'forgot-exponent': 3, 'sign-slip': 1 },
        openMisconceptions: [],
      },
      [SKILL_B]: {
        skillId: SKILL_B,
        level: 'attempted',
        correct: 0,
        total: 2,
        streak: 0,
        lastSeen: D4,
        misconceptions: { 'forgot-inner': 2, 'Bad Id': 4 },
        openMisconceptions: [],
      },
      'mcv4u.product-rule.basic': { level: 'not-started', misconceptions: {}, lastSeen: D4 },
      BAD: { level: 'mastered', misconceptions: { x: 1 } },
    },
  }
}

describe('factsOf', () => {
  it('summarises a progress state exactly', () => {
    expect(factsOf(fixtureState(), NOW)).toEqual({
      v: 1,
      days: ['2026-10-31', '2026-11-10', '2026-11-11', '2026-11-16'],
      videos: { [POWER]: [5, 0, 180], [CHAIN]: [9, 1, 400] },
      practice: { [POWER]: [2, 1, 10, 70] },
      skillPractice: { [SKILL_A]: [1, 1] },
      tests: { 'mcv4u.u1': { t: [2, 1, 1, 70, 75], u: [1, 1, 5] } },
      exam: { mcv4u: [1, 1, 0, 80] },
      review: [2, 1],
      challenge: [1, 0],
      skills: { [SKILL_A]: 3, [SKILL_B]: 1 },
      mistakes: { [`${SKILL_A}:forgot-exponent`]: 3, [`${SKILL_B}:forgot-inner`]: 2, [`${SKILL_A}:sign-slip`]: 1 },
    })
  })

  it('holds no device id, answer text or free text', () => {
    const json = JSON.stringify(factsOf(fixtureState(), NOW))
    expect(json).not.toContain('fixture-device')
    expect(json).not.toContain('3x^2')
    expect(json).not.toContain('Not An Id')
    expect(json.length).toBeLessThan(5_000)
  })

  it('gives {} for anything that is not a progress state, without throwing', () => {
    for (const bad of [
      null,
      undefined,
      'state',
      42,
      [],
      {},
      { schemaVersion: 2, attempts: [], sessions: [] },
      { schemaVersion: 1 },
      { schemaVersion: 1, attempts: {}, sessions: [] },
    ]) {
      expect(factsOf(bad, NOW)).toEqual({})
    }
  })

  it('skips malformed parts and keeps the rest', () => {
    const s = {
      schemaVersion: 1,
      videos: { [POWER]: 'nope', [CHAIN]: { maxWatchedSec: 'x', watchedSec: Number.NaN, durationSec: -1, completed: 'yes' } },
      attempts: [{ ts: 'yesterday' }, { id: 7, parts: 'none' }],
      sessions: [
        { mode: 'practice', lessonId: 'NOT valid', startedAt: D1 },
        { mode: 'unit-test', scope: { kind: 'unit', id: 3 }, startedAt: D1 },
        { mode: 'exam', scope: 'course', startedAt: D1 },
        { mode: 'practice', lessonId: POWER, startedAt: 1e20, finishedAt: Number.POSITIVE_INFINITY, attemptIds: 'abc' },
      ],
      skills: { [SKILL_A]: { level: 'expert', misconceptions: { 'sign-slip': -2 } } },
      baseline: 'ignored',
    }
    expect(factsOf(s, NOW)).toEqual({
      v: 1,
      days: ['2026-11-10'],
      videos: {},
      practice: { [POWER]: [1, 0, 0, -1] },
      skillPractice: {},
      tests: {},
      exam: {},
      review: [0, 0],
      challenge: [0, 0],
      skills: {},
      mistakes: {},
    })
  })

  it('keeps the newest 120 days and the 200 most frequent mistakes', () => {
    const skills: Record<string, unknown> = {}
    const misconceptions: Record<string, number> = {}
    for (let i = 0; i < 250; i++) misconceptions[`m-${i}`] = i + 1
    skills[SKILL_A] = { level: 'familiar', misconceptions }
    const sessions = Array.from({ length: 150 }, (_, i) => ({
      id: `r${i}`,
      mode: 'review',
      lessonId: null,
      startedAt: NOW - i * 86_400_000,
      finishedAt: null,
      attemptIds: [],
    }))
    const f = factsOf({ schemaVersion: 1, attempts: [], sessions, skills }, NOW)
    if (!('v' in f)) throw new Error('expected facts')
    expect(f.days).toHaveLength(120)
    expect(f.days.at(-1)).toBe('2026-11-17')
    expect(Object.keys(f.mistakes)).toHaveLength(200)
    expect(f.mistakes[`${SKILL_A}:m-249`]).toBe(250)
    expect(f.mistakes[`${SKILL_A}:m-0`]).toBeUndefined()
    expect(f.review).toEqual([150, 0])
  })
})

/**
 * An account saving junk: 100,000 made-up ids of every kind, all well-formed for ID_RE (lessons
 * with a played video, practice sets, skill practice, unit tests, exams, mastered skills each with a
 * mistake). Far past what a save accepts; factsOf must stay small anyway.
 */
function junkState(n: number): Record<string, unknown> {
  const videos: Record<string, unknown> = {}
  const skills: Record<string, unknown> = {}
  const sessions: Record<string, unknown>[] = []
  for (let i = 0; i < n; i++) {
    videos[`junk.u1.v-${i}`] = { maxWatchedSec: 10, watchedSec: 10, durationSec: 10, completed: true, updatedAt: D4 }
    skills[`junk.fake.s${i}`] = { level: 'mastered', misconceptions: { [`m${i}`]: 1 + (i % 7) }, lastSeen: D4 }
    const base = { id: `x${i}`, startedAt: D4, finishedAt: D4, total: 4, correct: 4, attemptIds: ['a'] }
    switch (i % 4) {
      case 0:
        sessions.push({ ...base, mode: 'practice', lessonId: `junk.u1.p-${i}` })
        break
      case 1:
        sessions.push({ ...base, mode: 'practice', lessonId: POWER, scope: { kind: 'skill', id: `junk.fake.k${i}` } })
        break
      case 2:
        sessions.push({ ...base, mode: 'unit-test', scope: { kind: 'unit', id: `junk.u${i}` }, variant: 'timed' })
        break
      default:
        sessions.push({ ...base, mode: 'exam', scope: { kind: 'course', id: `junk${i}` } })
    }
  }
  return { schemaVersion: 1, deviceId: 'fixture-device', videos, attempts: [], sessions, skills }
}

describe('made-up ids', () => {
  it('keeps at most a few hundred ids of each kind from a state with 5,000 of them (past every cap)', () => {
    const f = factsOf(junkState(5_000), NOW)
    if (!('v' in f)) throw new Error('expected facts')
    expect(Object.keys(f.videos)).toHaveLength(FACTS_MAX_LESSONS)
    expect(Object.keys(f.practice)).toHaveLength(FACTS_MAX_LESSONS)
    expect(Object.keys(f.skillPractice)).toHaveLength(FACTS_MAX_SKILLS)
    expect(Object.keys(f.tests)).toHaveLength(FACTS_MAX_UNITS)
    expect(Object.keys(f.exam)).toHaveLength(FACTS_MAX_COURSES)
    expect(Object.keys(f.skills)).toHaveLength(FACTS_MAX_SKILLS)
    expect(Object.keys(f.mistakes)).toHaveLength(FACTS_MAX_MISTAKES)
    // the most frequent mistakes are the ones kept
    expect(Object.values(f.mistakes).every((n) => n === 7)).toBe(true)
    expect(f.days).toEqual(['2026-11-16'])
    const json = JSON.stringify(f)
    expect(json.length).toBeLessThan(150_000)
    // and read back the same. No wall-clock check: the counts and the size above prove the cap,
    // and a time limit only measured how busy the machine running the tests was.
    expect(readFacts(json)).toEqual(f)
  })

  it('keeps every id of an account up to the caps, and a real state is unchanged', () => {
    const videos: Record<string, unknown> = {}
    for (let i = 0; i < FACTS_MAX_LESSONS; i++) videos[`mcv4u.u1.lesson-${i}`] = { maxWatchedSec: 5, watchedSec: 5, durationSec: 10, updatedAt: D4 }
    const at = factsOf({ schemaVersion: 1, videos, attempts: [], sessions: [] }, NOW)
    if (!('v' in at)) throw new Error('expected facts')
    expect(Object.keys(at.videos)).toHaveLength(FACTS_MAX_LESSONS)
    videos['mcv4u.u1.one-more'] = { maxWatchedSec: 5, watchedSec: 5, durationSec: 10, updatedAt: D4 }
    const over = factsOf({ schemaVersion: 1, videos, attempts: [], sessions: [] }, NOW)
    if (!('v' in over)) throw new Error('expected facts')
    expect(Object.keys(over.videos)).toHaveLength(FACTS_MAX_LESSONS)
    expect(over.videos['mcv4u.u1.one-more']).toBeUndefined()
    // the fixture learner is far under every cap
    expect(factsOf(fixtureState(), NOW)).toMatchObject({ videos: { [POWER]: [5, 0, 180], [CHAIN]: [9, 1, 400] }, practice: { [POWER]: [2, 1, 10, 70] } })
  })

  it('reads at most the caps back from facts an older build stored', () => {
    const many = <T>(n: number, key: (i: number) => string, value: T) => Object.fromEntries(Array.from({ length: n }, (_, i) => [key(i), value]))
    const stored = {
      v: 1,
      days: Array.from({ length: 300 }, (_, i) => `2026-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`),
      videos: many(2_000, (i) => `junk.u1.v-${i}`, [10, 1, 10]),
      practice: many(2_000, (i) => `junk.u1.p-${i}`, [1, 1, 1, 90]),
      skillPractice: many(2_000, (i) => `junk.fake.k${i}`, [1, 1]),
      tests: many(2_000, (i) => `junk.u${i}`, { t: [1, 1, 0, 90, 100] }),
      exam: many(2_000, (i) => `junk${i}`, [1, 1, 0, 90]),
      review: [0, 0],
      challenge: [0, 0],
      skills: many(2_000, (i) => `junk.fake.s${i}`, 4),
      // malformed keys first: skipped, not counted against the cap
      mistakes: { 'not a key': 3, 'a:b:c': 2, 'junk.fake.s1:Bad': 5, ...many(2_000, (i) => `junk.fake.s${i}:m${i}`, 1) },
    }
    const f = readFacts(JSON.stringify(stored))
    if (!f) throw new Error('expected facts')
    expect(f.days).toHaveLength(FACTS_DAYS)
    expect(Object.keys(f.videos)).toHaveLength(FACTS_MAX_LESSONS)
    expect(Object.keys(f.practice)).toHaveLength(FACTS_MAX_LESSONS)
    expect(Object.keys(f.skillPractice)).toHaveLength(FACTS_MAX_SKILLS)
    expect(Object.keys(f.tests)).toHaveLength(FACTS_MAX_UNITS)
    expect(Object.keys(f.exam)).toHaveLength(FACTS_MAX_COURSES)
    expect(Object.keys(f.skills)).toHaveLength(FACTS_MAX_SKILLS)
    expect(Object.keys(f.mistakes)).toHaveLength(FACTS_MAX_MISTAKES)
    expect(Object.keys(f.mistakes).every((k) => /^junk\.fake\.s\d+:m\d+$/.test(k))).toBe(true)
  })
})

describe('readFacts', () => {
  it('reads stored facts back, and refuses {} and junk', () => {
    const f = factsOf(fixtureState(), NOW)
    expect(readFacts(JSON.stringify(f))).toEqual(f)
    expect(readFacts('{}')).toBeNull()
    expect(readFacts('not json')).toBeNull()
    expect(readFacts(JSON.stringify({ v: 1, videos: { [POWER]: [1, 2] }, skills: { [SKILL_A]: 9 }, days: ['x', '2026-11-01'] }))).toEqual({
      v: 1,
      days: ['2026-11-01'],
      videos: {},
      practice: {},
      skillPractice: {},
      tests: {},
      exam: {},
      review: [0, 0],
      challenge: [0, 0],
      skills: {},
      mistakes: {},
    })
  })
})

describe('the account facts service', () => {
  let db: Db
  let facts: AccountFactsService
  let t = NOW

  function setup(): void {
    t = NOW
    db = openDb(':memory:')
    facts = createAccountFacts({ db, now: () => t })
  }

  afterEach(() => {
    facts.dispose()
    db.close()
  })

  const user = (name: string) => {
    const u = db.createUser(name, 'hash', 'salt', t)
    if (!u) throw new Error('user not created')
    return u.id
  }
  const stored = (userId: number) => {
    const row = db.sqlite.prepare('SELECT version, facts FROM account_facts WHERE user_id = ?').get(userId)
    return row ? { version: Number(row.version), facts: JSON.parse(String(row.facts)) as unknown } : undefined
  }
  const tick = () => new Promise<void>((resolve) => setImmediate(resolve))

  it('builds facts after a save, at most once per account every 5 minutes', () => {
    setup()
    const a = user('learner-a')
    const b = user('learner-b')
    facts.onSaved(a, fixtureState(), 1)
    expect(stored(a)).toEqual({ version: 1, facts: factsOf(fixtureState(), NOW) })

    t += 4 * MIN
    facts.onSaved(a, { ...fixtureState(), sessions: [] }, 2)
    expect(stored(a)?.version).toBe(1) // throttled; the backfill catches up
    facts.onSaved(b, fixtureState(), 1) // another account is not held back
    expect(stored(b)?.version).toBe(1)

    t += FACTS_THROTTLE_MS
    facts.onSaved(a, { ...fixtureState(), sessions: [] }, 3)
    const after = stored(a)
    expect(after?.version).toBe(3)
    expect(after && (after.facts as { practice: object }).practice).toEqual({})
    expect(facts.rows()).toBe(2)
  })

  it('never throws into a save', () => {
    setup()
    expect(() => facts.onSaved(999, fixtureState(), 1)).not.toThrow() // no such account (foreign key)
    expect(() => facts.onSaved(Number.NaN, fixtureState(), 1)).not.toThrow()
    const a = user('learner-c')
    expect(() => facts.onSaved(a, 'not a state' as unknown as Record<string, unknown>, 1)).not.toThrow()
    expect(stored(a)).toEqual({ version: 1, facts: {} })
    facts.dispose()
    expect(() => facts.onSaved(a, fixtureState(), 2)).not.toThrow()
    expect(stored(a)?.version).toBe(1)
  })

  it('backfills missing and stale facts one account at a time', async () => {
    setup()
    const ids = ['learner-d', 'learner-e', 'learner-f', 'learner-g'].map(user)
    for (const id of ids) expect(db.insertProgress(id, JSON.stringify(fixtureState()), t)).toBe(true)
    db.sqlite.prepare("UPDATE progress SET state = 'not json' WHERE user_id = ?").run(ids[3])
    expect(facts.lagging()).toBe(4)

    facts.backfill(3)
    facts.backfill(3) // already running: no second pass
    expect(facts.rows()).toBe(0) // nothing synchronously
    await tick()
    expect(facts.rows()).toBe(1)
    await tick()
    expect(facts.rows()).toBe(2)
    await tick()
    expect(facts.rows()).toBe(3)
    await tick()
    await tick()
    expect(facts.rows()).toBe(3) // the pass stopped at 3
    expect(facts.lagging()).toBe(1)
    expect(stored(ids[0])).toEqual({ version: 1, facts: factsOf(fixtureState(), NOW) })

    facts.backfill()
    await tick()
    await tick()
    expect(stored(ids[3])).toEqual({ version: 1, facts: {} }) // unreadable: stored as nothing, not retried
    expect(facts.lagging()).toBe(0)

    // a newer save makes the facts stale again
    expect(db.updateProgress(ids[1], JSON.stringify({ ...fixtureState(), sessions: [] }), 1, t)).toBe(2)
    expect(facts.lagging()).toBe(1)
    facts.backfill()
    await tick()
    await tick()
    expect(stored(ids[1])?.version).toBe(2)
    expect(facts.lagging()).toBe(0)
  })

  it('reads on past the first page of ids, one account per tick, until nothing lags', async () => {
    setup()
    const n = BACKFILL_ROWS + 5
    for (let i = 0; i < n; i++) db.insertProgress(user(`learner-p${i}`), JSON.stringify(fixtureState()), t)
    expect(facts.lagging()).toBe(n)
    facts.backfill()
    await tick()
    expect(facts.rows()).toBe(1)
    for (let i = 0; i < n + 2; i++) await tick()
    expect(facts.rows()).toBe(n)
    expect(facts.lagging()).toBe(0)
  })

  it('catches up a skipped save, and the rest of a spent budget, 5 minutes later', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate'] })
    try {
      setup()
      const a = user('learner-k')
      db.insertProgress(a, JSON.stringify(fixtureState()), t)
      facts.onSaved(a, fixtureState(), 1)
      // a save 1 minute later is skipped by the throttle...
      t += MIN
      const later = { ...fixtureState(), sessions: [] }
      expect(db.updateProgress(a, JSON.stringify(later), 1, t)).toBe(2)
      facts.onSaved(a, later, 2)
      expect(stored(a)?.version).toBe(1)
      // ...and built from the saved progress 5 minutes later (the second step runs the pass's ticks)
      await vi.advanceTimersByTimeAsync(FACTS_THROTTLE_MS - 1_000)
      expect(stored(a)?.version).toBe(1)
      await vi.advanceTimersByTimeAsync(2_000)
      expect(stored(a)).toEqual({ version: 2, facts: factsOf(later, t) })

      // a backfill whose budget runs out leaves the rest for 5 minutes later
      for (const name of ['learner-l', 'learner-m', 'learner-n']) db.insertProgress(user(name), JSON.stringify(fixtureState()), t)
      facts.backfill(2)
      await vi.advanceTimersByTimeAsync(1_000)
      expect(facts.lagging()).toBe(1)
      await vi.advanceTimersByTimeAsync(FACTS_THROTTLE_MS)
      await vi.advanceTimersByTimeAsync(1_000)
      expect(facts.lagging()).toBe(0)
    } finally {
      facts.dispose()
      vi.useRealTimers()
    }
  })

  it('stops a backfill on dispose', async () => {
    setup()
    for (const name of ['learner-h', 'learner-i']) db.insertProgress(user(name), JSON.stringify(fixtureState()), t)
    facts.backfill()
    facts.dispose()
    await tick()
    await tick()
    expect(facts.rows()).toBe(0)
  })

  it('deletes an account’s facts with the account', () => {
    setup()
    const a = user('learner-j')
    facts.onSaved(a, fixtureState(), 1)
    expect(facts.rows()).toBe(1)
    db.sqlite.prepare('DELETE FROM users WHERE id = ?').run(a)
    expect(facts.rows()).toBe(0)
  })
})
