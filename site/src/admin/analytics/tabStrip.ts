/**
 * Pure helper for the analytics tab strip (AnalyticsPage.tsx): if the five tabs are ever wider
 * than the strip (below lg they wrap instead), the current one can sit off to the right. No
 * React, no DOM.
 */

/** The strip as measured: its left edge on screen (inside any border) and its scroll box. */
export interface StripBox {
  left: number
  scrollLeft: number
  clientWidth: number
  scrollWidth: number
}

/** A tab as measured: its left edge on screen and its width. */
export interface TabBox {
  left: number
  width: number
}

/** Room kept beside the current tab, so it never sits flush against the strip's edge. */
export const TAB_MARGIN = 16

/**
 * The strip's scrollLeft that shows the whole tab with `margin` px beside it, moving as little as
 * possible and within the strip's scroll range; null when the tab is already in view (or the
 * strip cannot get any closer). A tab wider than the strip shows its start.
 */
export function revealScrollLeft(strip: StripBox, tab: TabBox, margin = TAB_MARGIN): number | null {
  // the tab's edges in the strip's scroll coordinates, wherever the strip is scrolled to now
  const start = tab.left - strip.left + strip.scrollLeft
  const end = start + tab.width
  let target = strip.scrollLeft
  if (end + margin > strip.scrollLeft + strip.clientWidth) target = end + margin - strip.clientWidth
  if (start - margin < target) target = start - margin
  const max = Math.max(0, strip.scrollWidth - strip.clientWidth)
  target = Math.round(Math.min(max, Math.max(0, target)))
  return Math.abs(target - strip.scrollLeft) < 1 ? null : target
}
