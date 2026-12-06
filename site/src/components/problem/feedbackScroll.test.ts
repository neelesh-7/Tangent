/**
 * After a Check in practice the page has to show the verdict: "Not quite", your answer beside the
 * correct one, and why. A miss always opens the worked solution under them, so the feedback is often
 * taller than the screen (about 1,400 px at 1280 px wide). The old keyboard rule scrolled "Next
 * question" to the bottom edge after the feedback, which put the whole top of a long feedback above
 * the screen (the simulations' 1280 x 700 case: the verdict at -772 px). Now the action row stays
 * on screen (pinned on phones, sticky from `sm` up) and the page stops with the feedback's top just
 * under the header.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { afterKeyboardCloses, feedbackScrollBy, feedbackView, KEYBOARD_CLOSE_WAIT, revealFeedback, ROW_GAP, type Span } from './feedbackScroll'
import runnerSrc from './PracticeRunner.tsx?raw'

/** The page's scroll padding under the header: 3.5rem + 1rem (index.css). */
const HEADER_ROOM = 72
/** The action row: 12 px above and below a 48 px button, and its 1 px line. */
const ROW_H = 73
/** In the feedback, from its top: the verdict band, then both answers, then why (FeedbackPanel). */
const BAND = 56
const ANSWERS_END = 190

const rowHeld = (innerHeight: number, keyboard = 0): Span => ({ top: innerHeight - keyboard - ROW_H, bottom: innerHeight - keyboard })

/** The feedback after the page moved by `by`. */
const moved = (panel: Span, by: number): Span => ({ top: panel.top - by, bottom: panel.bottom - by })

describe('where the page stops after a Check', () => {
  it('leaves the page alone when all of the feedback is already in view', () => {
    const view = feedbackView(HEADER_ROOM, rowHeld(900), 900)
    expect(feedbackScrollBy({ top: 300, bottom: 600 }, view)).toBe(0)
  })

  it('moves a short feedback just far enough to show all of it above the row, its top still in view', () => {
    const view = feedbackView(HEADER_ROOM, rowHeld(900), 900)
    const panel = { top: 500, bottom: 1000 }
    const by = feedbackScrollBy(panel, view)
    expect(by).toBe(1000 - (900 - ROW_H - ROW_GAP))
    const after = moved(panel, by)
    expect(after.top).toBeGreaterThanOrEqual(view.top)
    expect(after.bottom).toBe(view.bottom)
  })

  it('puts the top of a feedback taller than the view just under the header: the verdict first, the solution below', () => {
    const view = feedbackView(HEADER_ROOM, rowHeld(700), 700)
    // the simulations' case: 1,372 px of feedback at 1280 x 700
    for (const top of [450, 700 + 120, -300]) {
      const panel = { top, bottom: top + 1372 }
      expect(moved(panel, feedbackScrollBy(panel, view)).top).toBe(HEADER_ROOM)
    }
  })

  it('brings back the top of a feedback scrolled above the view', () => {
    const view = feedbackView(HEADER_ROOM, rowHeld(900), 900)
    const panel = { top: 10, bottom: 300 }
    expect(moved(panel, feedbackScrollBy(panel, view)).top).toBe(HEADER_ROOM)
  })

  it('measures the view down to the row: pinned or held, in its own place on screen, or still below it', () => {
    expect(feedbackView(HEADER_ROOM, rowHeld(900), 900)).toEqual({ top: HEADER_ROOM, bottom: 900 - ROW_H - ROW_GAP })
    // above the on-screen keyboard
    expect(feedbackView(HEADER_ROOM, rowHeld(900, 300), 900).bottom).toBe(900 - 300 - ROW_H - ROW_GAP)
    // in its own place under a short feedback
    expect(feedbackView(HEADER_ROOM, { top: 500, bottom: 500 + ROW_H }, 900).bottom).toBe(500 - ROW_GAP)
    // its own place is further down: once the page moves it is held at the bottom of the screen
    expect(feedbackView(HEADER_ROOM, { top: 1500, bottom: 1500 + ROW_H }, 900).bottom).toBe(900 - ROW_H - ROW_GAP)
    expect(feedbackView(HEADER_ROOM, null, 900).bottom).toBe(900 - ROW_GAP)
  })

  // every width from 320 to 1920 and the screen heights the simulations used, with the feedback of a
  // miss (taller on narrow screens, where its lines wrap; the column stops growing at 48rem)
  const widths = [320, 360, 375, 390, 414, 600, 640, 700, 768, 834, 1024, 1280, 1440, 1680, 1920]
  const heights = [375, 568, 667, 700, 812, 900, 1080]
  const feedbackHeight = (width: number) => Math.round(1372 * Math.max(1, 768 / Math.max(288, width - 32)))

  it('keeps the verdict, both answers and the row with Next on screen at every width and height', () => {
    const misses: string[] = []
    for (const width of widths) {
      for (const height of heights) {
        const row = rowHeld(height)
        const view = feedbackView(HEADER_ROOM, row, height)
        // where the feedback can be when Check is pressed: under the answer box, or below the fold
        for (const top of [Math.round(height * 0.55), height + 80]) {
          const panel = { top, bottom: top + feedbackHeight(width) }
          const after = moved(panel, feedbackScrollBy(panel, view))
          const where = `${width} x ${height}, feedback from ${top}`
          if (after.top < view.top) misses.push(`${where}: its top is under the header (${after.top})`)
          if (after.top + BAND > view.bottom) misses.push(`${where}: the verdict is under the row`)
          if (view.bottom - view.top >= ANSWERS_END && after.top + ANSWERS_END > view.bottom) misses.push(`${where}: the answers are under the row`)
          // the row itself never moves off the screen: it is pinned or held there
          if (row.top < 0 || row.bottom > height) misses.push(`${where}: the row is off screen`)
        }
      }
    }
    expect(misses).toEqual([])
  })
})

/**
 * A Check moves focus from the math box to "Next question", and MathLive hides its on-screen keyboard
 * 300 ms later. Until then the row rides on top of the keyboard, so measuring at once moved a right
 * answer's short feedback that fits once the keyboard has gone (640 x 900: 94 px).
 */
describe('after a Check with the on-screen keyboard open', () => {
  /** MathLive's keyboard as far as this needs it: visible, and its toggle event. */
  class Keyboard extends EventTarget {
    visible = true
    hide() {
      this.visible = false
      this.dispatchEvent(new Event('virtual-keyboard-toggle'))
    }
  }
  const FRAME = 16

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, FRAME))
    vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => clearTimeout(id))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('shows why: measured over the keyboard the short feedback moves, measured once it has gone it stays', () => {
    // the 640 x 900 case: a 236 px keyboard, a right answer's panel at 445-665 and the row's own place at 689
    const panel = { top: 445, bottom: 665 }
    expect(feedbackScrollBy(panel, feedbackView(HEADER_ROOM, rowHeld(900, 236), 900))).toBeGreaterThan(0)
    expect(feedbackScrollBy(panel, feedbackView(HEADER_ROOM, { top: 689, bottom: 689 + ROW_H }, 900))).toBe(0)
  })

  it('waits for the keyboard to go, then measures on the next frame, once', () => {
    const reveal = vi.fn()
    const keyboard = new Keyboard()
    afterKeyboardCloses(reveal, keyboard, false)
    expect(reveal).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    keyboard.hide()
    expect(reveal).not.toHaveBeenCalled()
    vi.advanceTimersByTime(FRAME)
    expect(reveal).toHaveBeenCalledTimes(1)
    // the fallback wait does not run it again
    vi.advanceTimersByTime(KEYBOARD_CLOSE_WAIT)
    expect(reveal).toHaveBeenCalledTimes(1)
  })

  it('stops waiting after a while if the keyboard never says it has gone', () => {
    const reveal = vi.fn()
    afterKeyboardCloses(reveal, new Keyboard(), false)
    vi.advanceTimersByTime(KEYBOARD_CLOSE_WAIT - 1)
    expect(reveal).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1 + FRAME)
    expect(reveal).toHaveBeenCalledTimes(1)
    expect(KEYBOARD_CLOSE_WAIT).toBeGreaterThan(300)
  })

  it('measures at once with no keyboard showing, or with focus still in a math box (the keyboard stays)', () => {
    const reveal = vi.fn()
    afterKeyboardCloses(reveal, undefined, false)
    const hidden = new Keyboard()
    hidden.visible = false
    afterKeyboardCloses(reveal, hidden, false)
    afterKeyboardCloses(reveal, new Keyboard(), true)
    expect(reveal).toHaveBeenCalledTimes(3)
  })

  it('never moves the page for a question already left (Next pressed before the keyboard went)', () => {
    const reveal = vi.fn()
    const keyboard = new Keyboard()
    const cancel = afterKeyboardCloses(reveal, keyboard, false)
    cancel()
    keyboard.hide()
    vi.advanceTimersByTime(KEYBOARD_CLOSE_WAIT + FRAME)
    expect(reveal).not.toHaveBeenCalled()
    // and between the keyboard going and the frame after it
    const late = new Keyboard()
    const cancelLate = afterKeyboardCloses(reveal, late, false)
    late.hide()
    cancelLate()
    vi.advanceTimersByTime(KEYBOARD_CLOSE_WAIT + FRAME)
    expect(reveal).not.toHaveBeenCalled()
  })

  it('is how the practice runner reveals the feedback, cancelled when the question changes', () => {
    const effect = runnerSrc.slice(runnerSrc.indexOf("if (stage !== 'done') return"), runnerSrc.indexOf('}, [stage])'))
    expect(effect).toContain('const keyboard = getLoadedMathLive() ? window.mathVirtualKeyboard : undefined')
    expect(effect).toMatch(/return afterKeyboardCloses\(\s*\(\) => revealFeedback\(/)
    expect(effect).toContain("document.activeElement?.localName === 'math-field'")
    // focus moves first, so the math box has lost it by the time the keyboard is asked about
    expect(effect.indexOf('button?.focus({ preventScroll: true })')).toBeLessThan(effect.indexOf('afterKeyboardCloses('))
  })
})

/**
 * On the last question, Next is taken 400 ms after the Check and puts the bonus offer or the summary
 * in the question's place, with the stage still done, so a reveal still waiting for the keyboard
 * (up to KEYBOARD_CLOSE_WAIT) is not cancelled. The panel it measures has left the page by then.
 */
describe('a reveal that runs after the question has gone', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('leaves the page alone once the bonus offer or the summary has taken the question’s place', () => {
    const scrollBy = vi.fn()
    vi.stubGlobal('window', { innerHeight: 900, scrollBy })
    vi.stubGlobal('document', { documentElement: {} })
    vi.stubGlobal('getComputedStyle', () => ({ scrollPaddingTop: `${HEADER_ROOM}px` }))
    const panel = (isConnected: boolean) => ({ isConnected, getBoundingClientRect: () => ({ top: 0, bottom: 0 }) }) as unknown as HTMLElement
    // a detached panel measures all zeros, which reads as a feedback above the view: up 72 px
    expect(feedbackScrollBy({ top: 0, bottom: 0 }, feedbackView(HEADER_ROOM, null, 900))).toBe(-HEADER_ROOM)
    revealFeedback(panel(false), null, 'smooth')
    expect(scrollBy).not.toHaveBeenCalled()
    // the same box still on the page is brought into view as before
    revealFeedback(panel(true), null, 'smooth')
    expect(scrollBy).toHaveBeenCalledWith({ top: -HEADER_ROOM, behavior: 'smooth' })
  })
})
