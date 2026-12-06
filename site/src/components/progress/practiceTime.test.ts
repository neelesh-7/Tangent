import { describe, expect, it } from 'vitest'
import { makeAttempt, makeSession, makeState, sessionWith } from '../../lib/progress/fixtures'
import { activityLog, answerSecondsBySession } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { practiceSecondsBySession } from './practiceTime'
import practiceTimeSrc from './practiceTime.ts?raw'

/** The rule practiceTime.ts had its own copy of before it read answerSecondsBySession (kept here to show the results are the same). */
function ownCopy(state: Pick<ProgressState, 'attempts' | 'sessions'>): Map<string, number> {
  const listed = new Set(state.sessions.flatMap((x) => x.attemptIds))
  const timeById = new Map(state.attempts.map((a) => [a.id, a.timeSec]))
  const apart = new Map<string, number>()
  for (const a of state.attempts) if (!listed.has(a.id)) apart.set(a.sessionId, (apart.get(a.sessionId) ?? 0) + a.timeSec)
  const out = new Map<string, number>()
  for (const x of state.sessions) {
    const sec = x.attemptIds.reduce((n, id) => n + (timeById.get(id) ?? 0), apart.get(x.id) ?? 0)
    if (sec > 0) out.set(x.id, sec)
  }
  return out
}

/** A set with a bonus answer saved apart, a plain set, a set whose answers were folded away, an empty one and a quiz. */
function mixedState(): ProgressState {
  const withBonus = sessionWith([{ correct: true }, { correct: false }], { start: 10_000 })
  const bonus = makeAttempt({ sessionId: withBonus.session.id, correct: true, ts: 10_010, timeSec: 45 })
  const plain = sessionWith([{ correct: true }, { correct: true }, { correct: false }], { start: 20_000 })
  const folded = makeSession({ startedAt: 30_000, finishedAt: 270_000, total: 4, correct: 3, attemptIds: ['gone-1', 'gone-2', 'gone-3', 'gone-4'] })
  const empty = makeSession({ startedAt: 40_000 })
  const quiz = sessionWith([{ correct: true }], { mode: 'quiz', start: 50_000 })
  return makeState({
    attempts: [...withBonus.attempts, bonus, ...plain.attempts, ...quiz.attempts],
    sessions: [withBonus.session, plain.session, folded, empty, quiz.session],
  })
}

describe('practice time by set (My progress, Practice history)', () => {
  it('is the activity log’s answer time (selectors answerSecondsBySession) without the sessions that have none', () => {
    const s = mixedState()
    const expected = new Map([...answerSecondsBySession(s)].filter(([, sec]) => sec > 0))
    expect(practiceSecondsBySession(s)).toEqual(expected)
    expect([...practiceSecondsBySession(s).keys()]).toEqual([...expected.keys()])
    // the bonus answer's 45 s counts in its set's time, as in the activity log
    const [withBonus, plain, folded, empty] = s.sessions
    expect(practiceSecondsBySession(s).get(withBonus.id)).toBe(2 * 30 + 45)
    expect(activityLog(s).find((r) => r.sessionId === withBonus.id)?.seconds).toBe(2 * 30 + 45)
    expect(practiceSecondsBySession(s).get(plain.id)).toBe(3 * 30)
    // no answer time: left out, so the row falls back to the clock time
    expect(practiceSecondsBySession(s).has(folded.id)).toBe(false)
    expect(practiceSecondsBySession(s).has(empty.id)).toBe(false)
  })

  it('gives the same results as its old copy of the rule', () => {
    const s = mixedState()
    expect(practiceSecondsBySession(s)).toEqual(ownCopy(s))
    expect(practiceSecondsBySession(makeState())).toEqual(ownCopy(makeState()))
  })

  it('has one rule: it reads answerSecondsBySession instead of counting the answers itself', () => {
    expect(practiceTimeSrc).toContain('answerSecondsBySession(state)')
    expect(practiceTimeSrc).not.toMatch(/timeSec/)
  })
})
