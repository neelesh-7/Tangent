/**
 * After a Check in practice the page has to show the verdict: "Not quite", your answer beside the
 * correct one, and why. A miss always opens the worked solution under them, so the feedback is often
 * taller than the screen (about 1,400 px at 1280 px wide). The old keyboard rule scrolled "Next
 * question" to the bottom edge after the feedback, which put the whole top of a long feedback above
 * the screen (the simulations' 1280 x 700 case: the verdict at -772 px). Now the action row stays
 * on screen (pinned on phones, sticky from `sm` up) and the page stops with the feedback's top just
 * under the header.
 */
import { describe, expect, it } from 'vitest'
import { feedbackScrollBy, feedbackView, ROW_GAP, type Span } from './feedbackScroll'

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
