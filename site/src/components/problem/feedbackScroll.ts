/**
 * Where the page stops after a Check in practice (PracticeRunner). The top of the feedback is what
 * has to be on screen: right or "Not quite", your answer beside the correct one, and why. A miss
 * always opens the worked solution under it, so the feedback is often taller than the screen; the
 * page then stops with its top just under the header and the solution running on below. The action
 * row with "Next question", where focus moves, stays on screen at the bottom (ActionBar: pinned on
 * phones, `sticky` from `sm` up), so it is never scrolled to at the cost of the verdict.
 */

/** A box on screen: px from the top of the window. */
export interface Span {
  top: number
  bottom: number
}

/** Room left between the feedback and the action row (px). */
export const ROW_GAP = 16

/** The header's room when the page's scroll padding can't be read: a 3.5rem header and 1rem (index.css). */
const HEADER_ROOM = 72

/**
 * How far to scroll (px, down is positive) so the feedback `panel` shows in `view`, the part of the
 * screen between the header and the action row: not at all when all of it is in view; when it fits,
 * just far enough to show all of it; otherwise to its top, at the top of the view.
 */
export function feedbackScrollBy(panel: Span, view: Span): number {
  const topInView = panel.top >= view.top
  if (topInView && panel.bottom <= view.bottom) return 0
  if (topInView && panel.bottom - panel.top <= view.bottom - view.top) return panel.bottom - view.bottom
  return panel.top - view.top
}

/**
 * The view after a Check: from the header's room (the page's scroll padding, index.css) down to the
 * action row's top. `row` is where the row is now, `innerHeight` the window's height. Pinned (phones)
 * or held at the bottom (sticky), the row stays where it is; in its own place it moves with the
 * page, never above the bottom of the screen, so the bottom of the screen less its height is as low
 * as it can be once the page has moved.
 */
export function feedbackView(headerRoom: number, row: Span | null, innerHeight: number): Span {
  const rowTop = row ? Math.min(row.top, innerHeight - (row.bottom - row.top)) : innerHeight
  return { top: headerRoom, bottom: rowTop - ROW_GAP }
}

function headerRoom(): number {
  const px = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
  return Number.isFinite(px) && px > 0 ? px : HEADER_ROOM
}

/** Brings the checked question's feedback into view above the action row `row` (feedbackScrollBy). */
export function revealFeedback(panel: HTMLElement, row: HTMLElement | null, behavior: ScrollBehavior): void {
  const view = feedbackView(headerRoom(), row?.getBoundingClientRect() ?? null, window.innerHeight)
  const by = feedbackScrollBy(panel.getBoundingClientRect(), view)
  if (by !== 0) window.scrollBy({ top: by, behavior })
}
