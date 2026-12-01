/**
 * When the learner starts the video on a touch screen and its control bar is under the phone tab bar (or the
 * fixed header), the page scrolls just enough that the whole player shows. On a phone the lesson's title,
 * goals and progress can push the player so low that its middle (the big Play button) shows while its
 * control bar sits under the tab bar: Pause, seek, speed and captions can't be reached, and a tap meant
 * for them lands on the tab bar (live, 375 x 812: the control row at 768-812, the tab bar at 748-812).
 */
import { prefersReducedMotion } from '../ui/useMediaQuery'
import { fullscreenElement } from './fullscreen'

/** A top and bottom edge in viewport px. */
export interface Band {
  top: number
  bottom: number
}

/**
 * How far to scroll the page, in px (down is positive), when the player's control bar (its bottom edge)
 * is under the tab bar or the bottom of the screen: past `room` (the page's scroll padding) by a pixel or
 * more beyond `margin` (the 1rem that padding keeps clear of the tab bar); or up under the header: its
 * bottom edge above the room (the bar sits above that edge, so inside the margin there it is still mostly
 * under the header). A player that fits then shows whole, inside the room; one taller than the room (a
 * phone on its side) gets its bottom lined up with the room's, so the controls show and the top of the
 * picture is what is cut. 0 otherwise, even with the top of the picture under the header (the learner may
 * have scrolled there to read), and under a pixel.
 */
export function revealScroll(player: Band, room: Band, margin = 16): number {
  const fits = player.bottom - player.top <= room.bottom - room.top
  let d = 0
  if (player.bottom - (room.bottom + margin) >= 1) d = player.bottom - room.bottom
  else if (room.top - player.bottom >= 1) d = fits ? player.top - room.top : player.bottom - room.bottom
  return Math.abs(d) < 1 ? 0 : d
}

/** 1rem in px: the margin the page's scroll padding keeps from the header and the tab bar (index.css). */
export function remPx(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
}

/** The part of the screen the page keeps clear (index.css scroll padding): under the header, above the tab bar. */
export function scrollRoom(): Band {
  const cs = getComputedStyle(document.documentElement)
  return { top: parseFloat(cs.scrollPaddingTop) || 0, bottom: window.innerHeight - (parseFloat(cs.scrollPaddingBottom) || 0) }
}

/**
 * Call once as a learner's tap starts the video. On a touch screen, when the control bar of `player` is out
 * of the room, scrolls the page just enough to bring it back (revealScroll): smoothly unless motion is
 * reduced, and only this once, so a scroll the learner makes afterwards is left alone. Nothing moves with a
 * mouse or in fullscreen.
 */
export function revealForPlay(player: HTMLElement | null): void {
  if (!player || typeof window === 'undefined' || fullscreenElement()) return
  if (!window.matchMedia?.('(pointer: coarse)').matches) return
  const d = revealScroll(player.getBoundingClientRect(), scrollRoom(), remPx())
  if (d !== 0) window.scrollBy({ top: d, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}
