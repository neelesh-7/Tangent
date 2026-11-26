/**
 * When a Row's panel is open (components/ui/Rows.tsx): pure state, so it can be tested without a
 * DOM. The row is open while its button pinned it, a fine pointer rests on it or keyboard focus is
 * inside it, unless Escape or the button closed it since.
 */

/**
 * Why a row is open. `pinned`: its button opened it. `hovered`, `focused`: a fine pointer rests on
 * it, keyboard focus is inside it. `dismissed`: Escape or the button closed it while hover or focus
 * would keep it open; cleared once both have left the row.
 */
export interface DisclosureState {
  pinned: boolean
  hovered: boolean
  focused: boolean
  dismissed: boolean
}

export type DisclosureEvent = 'toggle' | 'hover' | 'unhover' | 'focus' | 'blur' | 'escape'

export const CLOSED: DisclosureState = { pinned: false, hovered: false, focused: false, dismissed: false }

export function isOpen(s: DisclosureState): boolean {
  return !s.dismissed && (s.pinned || s.hovered || s.focused)
}

/** The next state after one event. */
export function disclosure(s: DisclosureState, event: DisclosureEvent): DisclosureState {
  switch (event) {
    case 'toggle':
      return isOpen(s) ? { ...s, pinned: false, dismissed: true } : { ...s, pinned: true, dismissed: false }
    case 'escape':
      return isOpen(s) ? { ...s, pinned: false, dismissed: true } : s
    case 'hover':
      return s.hovered ? s : { ...s, hovered: true }
    case 'focus':
      return s.focused ? s : { ...s, focused: true }
    case 'unhover':
      return { ...s, hovered: false, dismissed: s.focused ? s.dismissed : false }
    case 'blur':
      return { ...s, focused: false, dismissed: s.hovered ? s.dismissed : false }
  }
}

/** A fine pointer must rest this long on a row before it opens (sweeping down the list does nothing). */
export const HOVER_OPEN_MS = 120
/** ...and may leave it this long before it closes (crossing a divider never flickers it shut). */
export const HOVER_CLOSE_MS = 200
