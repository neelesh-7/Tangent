/**
 * How tall a SelectMenu may be. It opens beside its trigger (above it for "top-*", below for
 * "bottom-*"), and whatever passes the edge of the nearest box that clips it (the video player is
 * overflow-hidden) or of the window is cut off. So the menu takes the room it has there and scrolls
 * inside if its rows need more: the player's speed menu has 44 px rows, taller than a small player
 * has room for above its control bar.
 */

export type MenuPlacement = 'bottom-end' | 'bottom-start' | 'top-end' | 'top-start'

export interface Band {
  top: number
  bottom: number
}

/** the menu's distance from its trigger (mt-2 / mb-2) */
export const MENU_GAP = 8
/** space kept clear between a menu that has to scroll and the edge it would otherwise run into */
export const MENU_EDGE = 8
/** never shorter than its heading and two rows, even with less room (it is cut, not crushed) */
export const MENU_MIN = 120

/** The part of the clipping box (or of the page, without one) that the window shows. */
export function visibleBand(clip: Band | null, viewportHeight: number): Band {
  return {
    top: Math.max(clip?.top ?? 0, 0),
    bottom: Math.min(clip?.bottom ?? viewportHeight, viewportHeight),
  }
}

/**
 * The menu's max height in px, for a trigger at `anchor` inside `bounds` and a menu `natural` px tall
 * uncapped; null when it fits whole (even if that takes it closer than MENU_EDGE to the edge: a scroll
 * bar for a few px would be worse).
 */
export function menuRoom(placement: MenuPlacement, anchor: Band, bounds: Band, natural: number): number | null {
  const space = placement.startsWith('top') ? anchor.top - MENU_GAP - bounds.top : bounds.bottom - anchor.bottom - MENU_GAP
  if (natural <= space) return null
  return Math.max(MENU_MIN, Math.floor(space - MENU_EDGE))
}

/** The nearest ancestor that clips what overflows it (overflow other than visible), or null. */
export function clippingAncestor(el: Element): Element | null {
  for (let e = el.parentElement; e && e !== document.documentElement; e = e.parentElement) {
    const cs = getComputedStyle(e)
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') return e
  }
  return null
}
