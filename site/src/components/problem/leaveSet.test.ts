/**
 * A set answered to the end counts even when the learner leaves instead of pressing a button: the
 * simulations left a set at the bonus offer (and one on the last question's feedback) and it never
 * counted as done (no practice score, "Practice started", Up next still offering the set).
 */
import { describe, expect, it, vi } from 'vitest'
import { finishOnLeave, leaveOutcome, type SetOnLeave } from './leaveSet'
import runnerSrc from './PracticeRunner.tsx?raw'

const answered: SetOnLeave = { open: true, allChecked: true, bonusRight: false }

describe('leaving a set', () => {
  it('finishes a set with every question answered, as "No thanks, see my results" does', () => {
    expect(leaveOutcome(answered)).toEqual({ bonusRedeemed: false })
  })

  it('counts a bonus question already checked right ("Bonus earned" was on screen)', () => {
    expect(leaveOutcome({ ...answered, bonusRight: true })).toEqual({ bonusRedeemed: true })
  })

  it('leaves a set with a question still to answer, or one already finished, as it is', () => {
    expect(leaveOutcome({ ...answered, allChecked: false })).toBeNull()
    expect(leaveOutcome({ ...answered, open: false })).toBeNull()
  })

  it('finishes on pagehide (the tab closes, a reload, another site) and when the runner unmounts (another page of the app)', () => {
    const win = new EventTarget()
    let state = { ...answered }
    const finish = vi.fn(() => {
      state = { ...state, open: false }
    })
    const stop = finishOnLeave(win, () => state, finish)
    win.dispatchEvent(new Event('pagehide'))
    expect(finish).toHaveBeenCalledWith(false, 'pagehide')
    // finished once: unmounting afterwards does nothing more
    stop()
    expect(finish).toHaveBeenCalledTimes(1)

    state = { ...answered, bonusRight: true }
    const stop2 = finishOnLeave(win, () => state, finish)
    stop2()
    expect(finish).toHaveBeenLastCalledWith(true, 'unmount')
    // the listener went with the runner
    state = { ...answered }
    win.dispatchEvent(new Event('pagehide'))
    expect(finish).toHaveBeenCalledTimes(2)
  })

  it('reads the set as it is when the learner leaves, not as it was when the runner started', () => {
    const win = new EventTarget()
    let state: SetOnLeave = { open: false, allChecked: false, bonusRight: false }
    const finish = vi.fn()
    const stop = finishOnLeave(win, () => state, finish)
    win.dispatchEvent(new Event('pagehide'))
    expect(finish).not.toHaveBeenCalled()
    state = { open: true, allChecked: false, bonusRight: false }
    stop()
    expect(finish).not.toHaveBeenCalled()
  })
})

describe('the practice runner', () => {
  it('finishes on leaving through finishOnLeave, reading the latest state, and saves at once on pagehide', () => {
    expect(runnerSrc).toMatch(/finishOnLeave\(\s*window,\s*\(\) => \(\{ open: sessionId\.current !== null && !closed\.current, \.\.\.leaving\.current \}\)/)
    expect(runnerSrc).toMatch(/allChecked: entries\.length > 0 && mainResults\.every\(\(r\) => r !== null\)/)
    expect(runnerSrc).toMatch(/bonusRight: bonus !== null && results\[entries\.length\]\?\.correct === true/)
    // unmounting finishes only the progress (no scrolling or state on a page that is going away)
    expect(runnerSrc).toMatch(/if \(via === 'unmount'\) \{[^}]*closeSession\(bonusRedeemed\)\s*return\s*\}/)
    expect(runnerSrc).toMatch(/finish\(bonusRedeemed, 'auto'\)\s*\/\/[^\n]*\n\s*flushProgress\(\)/)
  })

  it('never finishes the set when the bonus offer appears: a bonus taken after it must still count', () => {
    expect(runnerSrc).toMatch(/if \(offerIndex !== null\) \{\s*setBonusOffer\(offerIndex\)\s*return\s*\}/)
  })

  it('saves the bonus answer with the set but not as one of its answers', () => {
    expect(runnerSrc).toMatch(/recordAttempt\(\s*buildAttempt\(\{[\s\S]*?\}\),\s*isBonus \? \{ bonus: true \} : undefined,\s*\)/)
  })
})
