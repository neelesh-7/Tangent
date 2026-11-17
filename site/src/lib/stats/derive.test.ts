import { describe, expect, it } from 'vitest'
import { makeAttempt, makeSession, makeState, makeVideo } from '../progress/fixtures'
import type { ProgressState, SessionRecord, SkillProgress } from '../progress/types'
import type { StatsTuple } from './contract'
import { keepTuple, observe, progressEvents, quarterOf, sessionArea, type KnownIds } from './derive'
import { emptyMarks, type Marks } from './marks'

const L1 = 'mcv4u.u1.power-rule'
const L2 = 'mcv4u.u2.chain-rule'
const S1 = 'mcv4u.power-rule.basic'
const S2 = 'mcv4u.chain-rule.inner'
const U1 = 'mcv4u.u1'
const COURSE = 'mcv4u'
const DAY = '2026-11-17'

/** The published course in these tests; a lesson can sit in a unit its id doesn't name (L2 is in Unit 1). */
const known: KnownIds = {
  lesson: (id) => id === L1 || id === L2,
  unit: (id) => id === U1 || id === 'mcv4u.u2',
  course: (id) => id === COURSE,
  skill: (id) => id === S1 || id === S2,
  unitOfLesson: (id) => (id === L1 || id === L2 ? U1 : undefined),
}

/** Feeds local changes through observe() as the runtime does, keeping the marks between steps. */
function recorder(start: ProgressState = makeState()) {
  let state = start
  let marks: Marks = emptyMarks()
  const sent: StatsTuple[][] = []
  return {
    get state() {
      return state
    },
    get marks() {
      return marks
    },
    sent,
    step(change: (s: ProgressState) => ProgressState, source: 'local' | 'replace' | 'external' | 'reset' = 'local'): string[] {
      const next = change(state)
      const res = observe(source, state, next, marks, { day: DAY, persistent: true, known })
      state = next
      marks = res.marks
      sent.push(res.send)
      return res.send.map(([m, k, b, n]) => `${m}|${k}|${b}|${n}`)
    },
  }
}

const withSession = (s: ProgressState, session: SessionRecord): ProgressState => {
  const exists = s.sessions.some((x) => x.id === session.id)
  return { ...s, sessions: exists ? s.sessions.map((x) => (x.id === session.id ? session : x)) : [...s.sessions, session] }
}

/** Records an attempt the way store.ts does: appended, and the session's ids and score updated. */
function answer(s: ProgressState, sessionId: string, a: Parameters<typeof makeAttempt>[0]): ProgressState {
  const attempt = makeAttempt({ sessionId, lessonId: L1, skillId: S1, ...a })
  const sessions = s.sessions.map((x) =>
    x.id === sessionId ? { ...x, attemptIds: [...x.attemptIds, attempt.id], correct: x.correct + (attempt.correct ? 1 : 0), total: Math.max(x.total, x.attemptIds.length + 1) } : x,
  )
  return { ...s, attempts: [...s.attempts, attempt], sessions }
}

const finish = (s: ProgressState, sessionId: string, extra: Partial<SessionRecord> = {}): ProgressState => ({
  ...s,
  sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, finishedAt: 99_000, ...extra } : x)),
})

const blankPart = { partId: 'a', promptSnapshot: '', correct: false, response: null, responseLatex: '', correctLatex: '2x' }

describe('lesson practice', () => {
  it('counts the start, each question answered, the answers, and the finish with its band', () => {
    const r = recorder()
    const session = makeSession({ mode: 'practice', lessonId: L1, total: 2 })
    expect(r.step((s) => withSession(s, session))).toEqual([
      `practice.start|${L1}|0|1`,
      `practice.reach|${L1}|0|1`,
      'journey||5|1',
      `unit.reach|${U1}|2|1`,
    ])
    expect(r.step((s) => answer(s, session.id, { correct: true, difficulty: 2, timeSec: 30.4 }))).toEqual([
      `practice.reach|${L1}|1|1`,
      `answer|${S1}|121|1`,
      `answer.sec|${S1}|1|30`,
    ])
    expect(
      r.step((s) => answer(s, session.id, { correct: false, difficulty: 1, timeSec: 12, usedHint: true, misconceptionId: 'dropped-exponent' })),
    ).toEqual([`practice.reach|${L1}|2|1`, `answer|${S1}|110|1`, `answer.sec|${S1}|1|12`, `hint|${S1}|0|1`, `mistake|${S1}:dropped-exponent|0|1`])
    expect(r.step((s) => finish(s, session.id))).toEqual([`practice.done|${L1}|50|1`, `practice.reach|${L1}|100|1`, 'journey||6|1', `unit.reach|${U1}|3|1`])

    // a second set of the same lesson: counted as a start and a finish, but reach and journey are once
    const again = makeSession({ mode: 'practice', lessonId: L1, total: 1 })
    expect(r.step((s) => withSession(s, again))).toEqual([`practice.start|${L1}|0|1`])
    r.step((s) => answer(s, again.id, { correct: true, difficulty: 3, timeSec: 0.2 }))
    expect(r.step((s) => finish(s, again.id, { bonusRedeemed: true }))).toEqual([`practice.done|${L1}|100|1`, `bonus|${L1}|0|1`])
  })

  it('files a lesson under the unit it sits in, not the unit its id names', () => {
    const r = recorder()
    const out = r.step((s) => withSession(s, makeSession({ mode: 'practice', lessonId: L2 })))
    expect(out).toContain(`unit.reach|${U1}|2|1`)
  })
})

describe('the other modes', () => {
  it('skill practice counts by skill, with mode 2 answers', () => {
    const r = recorder()
    const session = makeSession({ mode: 'practice', lessonId: L1, scope: { kind: 'skill', id: S1 } })
    expect(r.step((s) => withSession(s, session))).toEqual([`skill.start|${S1}|0|1`, `skill.reach|${S1}|0|1`])
    expect(r.step((s) => answer(s, session.id, { correct: true, difficulty: 1, timeSec: 5 }))).toEqual([
      `skill.reach|${S1}|1|1`,
      `answer|${S1}|211|1`,
      `answer.sec|${S1}|2|5`,
    ])
    expect(r.step((s) => finish(s, session.id))).toEqual([`skill.done|${S1}|100|1`, `skill.reach|${S1}|100|1`])
  })

  it('review counts by lesson, or as mixed across lessons', () => {
    const r = recorder()
    expect(r.step((s) => withSession(s, makeSession({ mode: 'review', lessonId: null })))).toEqual(['review.start|mixed|0|1', 'review.reach|mixed|0|1'])
    expect(r.step((s) => withSession(s, makeSession({ mode: 'review', lessonId: L1 })))).toEqual([`review.start|${L1}|0|1`, `review.reach|${L1}|0|1`])
  })

  it('the challenge counts by course', () => {
    const r = recorder()
    const session = makeSession({ mode: 'challenge', lessonId: null, scope: { kind: 'course', id: COURSE } })
    expect(r.step((s) => withSession(s, session))).toEqual([`challenge.start|${COURSE}|0|1`, `challenge.reach|${COURSE}|0|1`])
    expect(r.step((s) => answer(s, session.id, { mode: 'challenge', correct: false, difficulty: 3, timeSec: 2000 }))).toEqual([
      `challenge.reach|${COURSE}|1|1`,
      `answer|${S1}|430|1`,
      `answer.sec|${S1}|4|600`,
    ])
  })

  it('an untimed unit test counts question by question and its finish', () => {
    const r = recorder()
    const session = makeSession({ mode: 'unit-test', lessonId: null, scope: { kind: 'unit', id: U1 }, variant: 'untimed', total: 3 })
    expect(r.step((s) => withSession(s, session))).toEqual([`utest.start|${U1}|0|1`, `utest.reach|${U1}|0|1`, 'journey||7|1', `unit.reach|${U1}|4|1`])
    r.step((s) => answer(s, session.id, { mode: 'unit-test', correct: true }))
    r.step((s) => answer(s, session.id, { mode: 'unit-test', correct: true }))
    expect(r.step((s) => answer(s, session.id, { mode: 'unit-test', correct: false }))).toContain(`utest.reach|${U1}|3|1`)
    expect(r.step((s) => finish(s, session.id))).toEqual([`utest.done|${U1}|60|1`, `utest.reach|${U1}|100|1`, 'journey||8|1', `unit.reach|${U1}|5|1`])
  })

  it('a timed unit test: started, then at hand-in the answered share, the time-out and the marks by category', () => {
    const r = recorder()
    const session = makeSession({ mode: 'unit-test', lessonId: null, scope: { kind: 'unit', id: U1 }, variant: 'timed', total: 4, timeLimitSec: 3600 })
    expect(r.step((s) => withSession(s, session))).toEqual([`test.start|${U1}|0|1`, `test.reach|${U1}|0|1`, 'journey||7|1', `unit.reach|${U1}|4|1`])
    // answers are recorded only at hand-in; they don't move the reach (the running test reports it)
    expect(r.step((s) => answer(s, session.id, { mode: 'unit-test', correct: true, difficulty: 2, timeSec: 40 }))).toEqual([
      `answer|${S1}|621|1`,
      `answer.sec|${S1}|6|40`,
    ])
    r.step((s) => answer(s, session.id, { mode: 'unit-test', skillId: S2, correct: false, difficulty: 3, timeSec: 50 }))
    expect(r.step((s) => answer(s, session.id, { mode: 'unit-test', correct: false, difficulty: 1, timeSec: 0, parts: [blankPart] }))).toEqual([
      `answer|${S1}|610|1`,
      `blank|${S1}|6|1`,
    ])
    const marks = { earned: 6, possible: 10, byCategory: { KU: { earned: 3, possible: 4 }, APP: { earned: 3, possible: 6 }, TH: { earned: 0, possible: 0 } } }
    expect(r.step((s) => finish(s, session.id, { timedOut: true, marks }))).toEqual([
      `test.done|${U1}|60|1`,
      'journey||8|1',
      `unit.reach|${U1}|5|1`,
      `test.answered|${U1}|50|1`,
      `test.timeout|${U1}|0|1`,
      `test.cat|${U1}:KU|70|1`,
      `test.cat|${U1}:APP|50|1`,
    ])
  })

  it('bands a category or part by the whole-number percentage the learner was shown', () => {
    const r = recorder()
    const session = makeSession({ mode: 'exam', lessonId: null, scope: { kind: 'course', id: COURSE }, total: 1 })
    r.step((s) => withSession(s, session))
    // 174 / 250 = 69.6 %: shown as 70 % and Level 3, so it is counted in band 70, not 60
    const marks = { earned: 174, possible: 250, byCategory: { KU: { earned: 174, possible: 250 } }, byPart: { [U1]: { earned: 174, possible: 250 } } }
    const out = r.step((s) => finish(s, session.id, { marks }))
    expect(out).toContain(`exam.done|${COURSE}|70|1`)
    expect(out).toContain(`exam.cat|${COURSE}:KU|70|1`)
    expect(out).toContain(`exam.part|${U1}|70|1`)
    // 69.4 % is still 69 %
    const again = makeSession({ mode: 'exam', lessonId: null, scope: { kind: 'course', id: COURSE }, total: 1 })
    r.step((s) => withSession(s, again))
    const low = { earned: 347, possible: 500, byCategory: { KU: { earned: 347, possible: 500 } } }
    expect(r.step((s) => finish(s, again.id, { marks: low }))).toContain(`exam.cat|${COURSE}:KU|60|1`)
  })

  it('the exam adds its marks per part (one part per unit)', () => {
    const r = recorder()
    const session = makeSession({ mode: 'exam', lessonId: null, scope: { kind: 'course', id: COURSE }, total: 2 })
    expect(r.step((s) => withSession(s, session))).toEqual([`exam.start|${COURSE}|0|1`, `exam.reach|${COURSE}|0|1`, 'journey||9|1'])
    r.step((s) => answer(s, session.id, { mode: 'exam', correct: true }))
    r.step((s) => answer(s, session.id, { mode: 'exam', correct: true }))
    const marks = {
      earned: 9,
      possible: 10,
      byCategory: { COM: { earned: 9, possible: 10 } },
      byPart: { [U1]: { earned: 5, possible: 5 }, 'not-a-unit': { earned: 4, possible: 5 } },
    }
    expect(r.step((s) => finish(s, session.id, { timedOut: false, marks }))).toEqual([
      `exam.done|${COURSE}|90|1`,
      'journey||10|1',
      `exam.answered|${COURSE}|100|1`,
      `exam.cat|${COURSE}:COM|90|1`,
      `exam.part|${U1}|100|1`,
    ])
  })

  it('legacy quizzes and sessions without a scope count nothing', () => {
    expect(sessionArea({ mode: 'quiz', lessonId: L1 })).toBeNull()
    expect(sessionArea({ mode: 'exam', lessonId: null })).toBeNull()
    const r = recorder()
    expect(r.step((s) => withSession(s, makeSession({ mode: 'quiz', lessonId: L1 })))).toEqual([])
  })
})

describe('video and mastery', () => {
  it('counts the furthest point played, the seconds watched and finishing', () => {
    const r = recorder()
    expect(r.step((s) => ({ ...s, videos: { [L1]: makeVideo({ lessonId: L1, maxWatchedSec: 12, watchedSec: 12.6, durationSec: 100 }) } }))).toEqual([
      `video.reach|${L1}|0|1`,
      `video.reach|${L1}|10|1`,
      'journey||3|1',
      `unit.reach|${U1}|1|1`,
      `video.sec|${L1}|0|12`,
    ])
    // the fractions add up across changes
    expect(r.step((s) => ({ ...s, videos: { [L1]: { ...s.videos[L1], watchedSec: 13.1 } } }))).toEqual([`video.sec|${L1}|0|1`])
    const out = r.step((s) => ({ ...s, videos: { [L1]: { ...s.videos[L1], maxWatchedSec: 91, watchedSec: 95, completed: true } } }))
    expect(out).toEqual([...[20, 30, 40, 50, 60, 70, 80, 90].map((b) => `video.reach|${L1}|${b}|1`), 'journey||4|1', `video.sec|${L1}|0|82`])
    // seeking back changes nothing but the seconds
    expect(r.step((s) => ({ ...s, videos: { [L1]: { ...s.videos[L1], lastPositionSec: 3 } } }))).toEqual([])
  })

  it('takes a video record from before counting began as the baseline (no backfill)', () => {
    // watched to the end before this browser counted anything: the marks are empty
    const old = makeVideo({ lessonId: L1, maxWatchedSec: 100, watchedSec: 140, lastPositionSec: 100, durationSec: 100, completed: true })
    const r = recorder(makeState({ videos: { [L1]: old } }))
    // a seek, or a progress report that adds nothing, sends nothing
    expect(r.step((s) => ({ ...s, videos: { [L1]: { ...s.videos[L1], lastPositionSec: 20, updatedAt: 2_000 } } }))).toEqual([])
    // a few seconds of replay: played now (once) and the seconds, but not the old 0..100 % or the finish
    expect(r.step((s) => ({ ...s, videos: { [L1]: { ...s.videos[L1], watchedSec: 144, lastPositionSec: 24 } } }))).toEqual([
      'journey||3|1',
      `unit.reach|${U1}|1|1`,
      `video.sec|${L1}|0|4`,
    ])
    expect(r.sent.flat().some(([m]) => m === 'video.reach')).toBe(false)

    // an old record that now goes further counts from its new furthest point; the buckets below it
    // fill in, so every bucket still means "reached at least this far"
    const half = makeVideo({ lessonId: L2, maxWatchedSec: 45, watchedSec: 45, durationSec: 100 })
    const r2 = recorder(makeState({ videos: { [L2]: half } }))
    expect(r2.step((s) => ({ ...s, videos: { [L2]: { ...s.videos[L2], watchedSec: 45, lastPositionSec: 10 } } }))).toEqual([])
    expect(r2.step((s) => ({ ...s, videos: { [L2]: { ...s.videos[L2], maxWatchedSec: 52, watchedSec: 52 } } }))).toEqual([
      ...[0, 10, 20, 30, 40, 50].map((b) => `video.reach|${L2}|${b}|1`),
      'journey||3|1',
      `unit.reach|${U1}|1|1`,
      `video.sec|${L2}|0|7`,
    ])
  })

  it('counts a skill reaching familiar, proficient and mastered once each', () => {
    const r = recorder()
    const skill = (level: SkillProgress['level']): SkillProgress => ({ skillId: S1, level, correct: 1, total: 1, streak: 1, lastSeen: 1, misconceptions: {}, openMisconceptions: [] })
    expect(r.step((s) => ({ ...s, skills: { [S1]: skill('attempted') } }))).toEqual([])
    expect(r.step((s) => ({ ...s, skills: { [S1]: skill('proficient') } }))).toEqual([`mastery|${S1}|2|1`, `mastery|${S1}|3|1`])
    expect(r.step((s) => ({ ...s, skills: { [S1]: skill('familiar') } }))).toEqual([])
    expect(r.step((s) => ({ ...s, skills: { [S1]: skill('proficient') } }))).toEqual([])
    expect(r.step((s) => ({ ...s, skills: { [S1]: skill('mastered') } }))).toEqual([`mastery|${S1}|4|1`])
  })
})

describe('where a change came from', () => {
  it('sync merges and other tabs send nothing and keep the marks', () => {
    const r = recorder()
    const session = makeSession({ mode: 'practice', lessonId: L1 })
    const before = r.marks
    expect(r.step((s) => withSession(s, session), 'replace')).toEqual([])
    expect(r.step((s) => answer(s, session.id, { correct: true }), 'external')).toEqual([])
    expect(r.marks).toBe(before)
    // the next local change is compared with the merged state: only its own answer is counted (the
    // reach fills in from these marks; in a real browser the other tab's marks are shared storage)
    expect(r.step((s) => answer(s, session.id, { correct: true, timeSec: 3 }))).toEqual([
      `practice.reach|${L1}|0|1`,
      `practice.reach|${L1}|1|1`,
      `practice.reach|${L1}|2|1`,
      `answer|${S1}|111|1`,
      `answer.sec|${S1}|1|3`,
    ])
  })

  it('a reset sends nothing and clears the progress marks', () => {
    const r = recorder()
    r.step((s) => withSession(s, makeSession({ mode: 'practice', lessonId: L1 })))
    expect(r.marks.journey).not.toBe(0)
    expect(r.step(() => makeState(), 'reset')).toEqual([])
    expect(r.marks.reach).toEqual({})
    expect(r.marks.journey).toBe(0)
    // the next learner on this browser starts fresh
    expect(r.step((s) => withSession(s, makeSession({ mode: 'practice', lessonId: L1 })))).toContain(`practice.reach|${L1}|0|1`)
  })

  it('never sends the device id, a session or attempt id, an answer or any text', () => {
    const r = recorder(makeState({ deviceId: 'device-secret-123' }))
    const session = makeSession({ mode: 'practice', lessonId: L1, id: 'session-secret-456' })
    r.step((s) => withSession(s, session))
    r.step((s) => answer(s, session.id, { correct: false, misconceptionId: 'dropped-exponent', stemSnapshot: 'Stem text here' }))
    r.step((s) => finish(s, session.id))
    r.step((s) => ({ ...s, videos: { [L1]: makeVideo({ lessonId: L1, maxWatchedSec: 50, watchedSec: 50 }) } }))
    const all = JSON.stringify(r.sent)
    expect(r.sent.flat().length).toBeGreaterThan(10)
    for (const secret of ['device-secret-123', 'session-secret-456', r.state.attempts[0].id, 'Stem text here', '2x', 'Differentiate']) {
      expect(all).not.toContain(secret)
    }
  })

  it('drops counts naming ids the site does not publish', () => {
    // fixture ids ('L1', 'S1') are not lesson or skill ids at all
    const s0 = makeState()
    const session = makeSession({ mode: 'practice', lessonId: 'L1' })
    const s1 = withSession(s0, session)
    expect(progressEvents(s0, s1, known)).toEqual([['journey', '', 5, 1]])
    // a well-formed id that isn't published
    const other = makeSession({ mode: 'practice', lessonId: 'mcv4u.u9.not-published' })
    expect(progressEvents(s0, withSession(s0, other), known)).toEqual([['journey', '', 5, 1]])
    expect(keepTuple(['mistake', `${S1}:x`, 0, 1], known)).toBe(true)
    expect(keepTuple(['mistake', 'mcv4u.other.skill:x', 0, 1], known)).toBe(false)
    expect(keepTuple(['test.cat', `${U1}:KU`, 70, 1], known)).toBe(true)
    expect(keepTuple(['exam.cat', 'other:KU', 70, 1], known)).toBe(false)
    expect(keepTuple(['review.start', 'mixed', 0, 1], known)).toBe(true)
  })
})

describe('quarterOf', () => {
  it('rounds the answered share down to a quarter', () => {
    expect(quarterOf(0, 10)).toBe(0)
    expect(quarterOf(2, 10)).toBe(0)
    expect(quarterOf(3, 10)).toBe(25)
    expect(quarterOf(5, 10)).toBe(50)
    expect(quarterOf(9, 10)).toBe(75)
    expect(quarterOf(10, 10)).toBe(100)
    expect(quarterOf(12, 10)).toBe(100)
    expect(quarterOf(1, 0)).toBe(0)
  })
})
