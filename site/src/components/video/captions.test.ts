/**
 * The caption the player draws: one cue at a time, the newest. Two cues that overlap (the caption
 * files once let most cues run 0.15 s into the next) were drawn stacked for that moment. Its black box
 * is drawn around its lines (huggingWidth; calloutOverlayMount.test.ts has the overlay measuring them).
 */
import { describe, expect, it } from 'vitest'
import { cueDisplayText, huggingWidth, newestCue, type DrawnCue } from './captions'
import playerSrc from './Html5Player.tsx?raw'

const cue = (startTime: number, text: string): DrawnCue => ({ startTime, text })

describe('newestCue', () => {
  it('picks the cue that started last, wherever it is in the list', () => {
    const old = cue(4.24, 'so the derivative of x squared')
    const next = cue(4.39, 'is 2x, and the next term')
    expect(newestCue([old, next])).toBe(next)
    expect(newestCue([next, old])).toBe(next)
    expect(newestCue([cue(1, 'a'), cue(3, 'c'), cue(2, 'b')])?.text).toBe('c')
  })

  it('gives two cues that start together to the later one in the track', () => {
    const first = cue(10, 'first')
    const second = cue(10, 'second')
    expect(newestCue([first, second])).toBe(second)
  })

  it('reads a TextTrackCueList-like list (indexed, with a length)', () => {
    const list: ArrayLike<DrawnCue> = { length: 2, 0: cue(7, 'seven'), 1: cue(8, 'eight') }
    expect(newestCue(list)?.text).toBe('eight')
  })

  it('is null with no active cue', () => {
    expect(newestCue(null)).toBeNull()
    expect(newestCue(undefined)).toBeNull()
    expect(newestCue([])).toBeNull()
  })

  it('keeps the cue it is given (the player reads its text)', () => {
    const vtt = { startTime: 2, endTime: 3, text: 'x', id: 'c1' }
    expect(newestCue([vtt])).toBe(vtt)
  })
})

describe('cueDisplayText', () => {
  it('drops the cue’s tags: voices, styles, classes and timestamps', () => {
    expect(cueDisplayText('<v Teacher>So the <i>chain</i> rule</v>')).toBe('So the chain rule')
    expect(cueDisplayText('<c.maths>f′(x)</c> is <00:00:04.500>2x')).toBe('f′(x) is 2x')
  })

  it('keeps the cue’s own line breaks (the overlay decides whether they stay)', () => {
    expect(cueDisplayText('these three terms. So here, it would\nstart by taking f prime of x,')).toBe(
      'these three terms. So here, it would\nstart by taking f prime of x,',
    )
  })

  it('leaves plain text, brackets and maths as they are', () => {
    expect(cueDisplayText('That’ll be [√2,500], which would be 50.')).toBe('That’ll be [√2,500], which would be 50.')
    expect(cueDisplayText('')).toBe('')
  })
})

describe('huggingWidth', () => {
  it('draws the box around the widest balanced line, its padding in (checks of Dec 6)', () => {
    // a 600 px window's 521 px player: two balanced lines of 226 and 232 px in a 440 px box (90% of the
    // stack), 184 px of it empty black. The box takes the widest line, a pixel to spare and its 12 px
    // padding each side
    expect(huggingWidth([226.4, 231.6], 24, 439.9)).toBe(257)
    // a 320 px phone's 288 px player: three lines of 155, 172 and 141 px in a 237.6 px box, 8 px of
    // padding each side
    expect(huggingWidth([155, 172, 141], 16, 237.6)).toBe(189)
  })

  it('leaves a box that is already around its text as it is', () => {
    // a cue on one line (its box shrank to it), or a cue's own lines from a 576 px player
    expect(huggingWidth([175.3], 24, 199.3)).toBeNull()
    expect(huggingWidth([175], 24, 200)).toBeNull()
    expect(huggingWidth([], 24, 300)).toBeNull()
  })

  it('never gives a line less room than it was laid out in, so no word moves to another line', () => {
    for (const w of [226, 226.0001, 226.5, 226.99]) expect(huggingWidth([w], 0, 1000)! - w).toBeGreaterThanOrEqual(1)
  })
})

describe('the player', () => {
  it('draws the newest active cue alone, never every active cue joined', () => {
    expect(playerSrc).toContain("import { cueDisplayText, newestCue } from './captions'")
    expect(playerSrc).toContain('const c = newestCue(tt.activeCues as ArrayLike<VTTCue> | null)')
    expect(playerSrc).toContain("setCue(c ? cueDisplayText(c.text) : '')")
    // the old way: every active cue, one under the other
    expect(playerSrc).not.toMatch(/lines\.join\('\\n'\)/)
    expect(playerSrc).not.toMatch(/for \(let i = 0; i < cues\.length; i\+\+\)/)
  })

  it('shows a caption only from the first play until the end card, as the callouts', () => {
    // Before the first play the video waits at the resume point or a ?t= start, and that cue covered
    // the Resume and Start over pills (or the Play) on a phone; at the end a last cue still running sat
    // on the end card's buttons.
    expect(playerSrc).toContain('const overlayOn = started && !ended && !error')
    expect(playerSrc).toContain('enabled={overlayOn}')
    expect(playerSrc).toContain("caption={captionsOn && overlayOn ? cue : ''}")
    expect(playerSrc).not.toContain("caption={captionsOn ? cue : ''}")
    // started on the first play; the end card goes on a replay and on a scrub back from it, and so
    // does the gate
    const onPlay = /const onPlay = \(\) => \{([\s\S]*?)\n {4}\}/.exec(playerSrc)?.[1] ?? ''
    expect(onPlay).toContain('setStarted(true)')
    expect(onPlay).toContain('setEnded(false)')
    expect(playerSrc).toMatch(/const onSeeked = \(\) => \{[\s\S]*?if \(!media\.ended\) setEnded\(false\)/)
    expect(playerSrc.match(/setStarted\(/g)).toHaveLength(1)
  })
})
