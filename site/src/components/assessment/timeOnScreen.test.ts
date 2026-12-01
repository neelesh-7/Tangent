/**
 * A timed test (unit test, exam) credits each question with the time it was on screen, as practice
 * does (useStopwatch): not the time a hidden tab or a left page ran on, and at most practice's cap
 * for one question. "Minutes practicing" and the Activity rows add up these times. The test's own
 * clock (startedAt, the limit, the results' time used) is not touched.
 *
 * Live, Nov 30: Unit 2 test, 17 s on question 1, then the learner left; handed in after the limit,
 * question 2 got 2683 s (45 min less 17 s) and "Minutes practicing" went from 8 to 53.
 */
import { describe, expect, it } from 'vitest'
import { MAX_SECONDS } from '../problem/useStopwatch'
import { bankTime, type AssessmentActiveState } from './storage'
import timedSrc from './TimedAssessment.tsx?raw'

const T0 = 1_800_000_000_000
const LIMIT = 45 * 60

/** Unit 2 test, 17 s on question 1, question 2 on screen since then. */
const running = (over: Partial<AssessmentActiveState> = {}): AssessmentActiveState => ({
  v: 1,
  phase: 'active',
  key: 'unit-test:mcv4u.u2',
  sessionId: 's1',
  refs: [
    { skillId: 'a', seed: 1, difficulty: 1 },
    { skillId: 'b', seed: 2, difficulty: 1 },
  ],
  responses: [{}, {}],
  flags: [false, false],
  current: 1,
  startedAt: T0,
  timeLimitSec: LIMIT,
  timeSpent: [17, 0],
  currentSince: T0 + 17_000,
  ...over,
})

describe('bankTime', () => {
  it('adds the time on screen to the current question and restarts its clock', () => {
    const s = bankTime(running(), T0 + 77_000)
    expect(s.timeSpent).toEqual([17, 60])
    expect(s.currentSince).toBe(T0 + 77_000)
    // the test's own clock stays as it was
    expect(s.startedAt).toBe(T0)
    expect(s.timeLimitSec).toBe(LIMIT)
  })

  it('adds nothing while the page is hidden', () => {
    const s = bankTime(running(), T0 + LIMIT * 1000, false)
    expect(s.timeSpent).toEqual([17, 0])
    expect(s.currentSince).toBe(T0 + LIMIT * 1000)
  })

  it('leaves the state it was given as it was', () => {
    const before = running()
    bankTime(before, T0 + 77_000)
    expect(before.timeSpent).toEqual([17, 0])
    expect(before.currentSince).toBe(T0 + 17_000)
  })

  it('the live case: left on question 2 and back after the limit, question 2 gets only its time on screen', () => {
    // left 2 s after opening question 2 (banked as the page was hidden or left)
    const left = bankTime(running(), T0 + 19_000)
    expect(left.timeSpent).toEqual([17, 2])
    // back 46 min later: the resumed test's clock starts then, after the end of the limit
    const back = { ...left, currentSince: T0 + 46 * 60_000 }
    const end = Math.min(T0 + 46 * 60_000, T0 + LIMIT * 1000)
    expect(bankTime(back, end).timeSpent).toEqual([17, 2])
  })

  it('hidden and shown again: each stretch on screen counts once, the hidden one not at all', () => {
    let s = bankTime(running(), T0 + 77_000) // 60 s on screen, then hidden
    s = { ...s, currentSince: T0 + 77_000 + 40 * 60_000 } // shown again 40 min later
    s = bankTime(s, T0 + 77_000 + 40 * 60_000 + 30_000) // handed in 30 s after that
    expect(s.timeSpent).toEqual([17, 90])
  })
})

describe('TimedAssessment credits time on screen only', () => {
  it('a resumed test (a reload, or back on the page) restarts the current question’s clock', () => {
    expect(timedSrc).toMatch(/return saved\.phase === 'active' \? \{ \.\.\.saved, currentSince: Date\.now\(\) \} : saved/)
  })

  it('banks the time when the page is hidden or left (saved at once) and restarts the clock when shown', () => {
    expect(timedSrc).toMatch(/document\.addEventListener\('visibilitychange', onVisibility\)/)
    expect(timedSrc).toMatch(/if \(latest\.current\?\.phase === 'active'\) saveAssessment\(bankTime\(latest\.current, now\)\)/)
    expect(timedSrc).toMatch(/else setState\(\(prev\) => \(prev\?\.phase === 'active' \? \{ \.\.\.prev, currentSince: Date\.now\(\) \} : prev\)\)/)
    expect(timedSrc).toMatch(/if \(document\.visibilityState !== 'hidden'\) pause\(\)/)
  })

  it('on hand-in the current question counts only on screen, and each question at most practice’s cap', () => {
    expect(timedSrc).toMatch(/const \{ timeSpent \} = bankTime\(state, end, document\.visibilityState !== 'hidden'\)/)
    expect(timedSrc).toMatch(/timeSec: Math\.min\(MAX_SECONDS, timeSpent\[i\] \?\? 0\)/)
    expect(MAX_SECONDS).toBe(30 * 60)
  })

  it('moving between questions banks the time the same way', () => {
    expect(timedSrc).toMatch(/return \{ \.\.\.bankTime\(prev, Date\.now\(\)\), current: target \}/)
  })

  it('the results keep the test’s own clock', () => {
    expect(timedSrc).toMatch(/const end = Math\.min\(now, state\.startedAt \+ state\.timeLimitSec \* 1000\)/)
    expect(timedSrc).toMatch(/submittedAt: end,/)
  })
})
