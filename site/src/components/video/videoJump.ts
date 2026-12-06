/**
 * A jump to the player from the notes ("Watch this part"), the transcript or a chapter: the scroll that
 * brings the player into view, and the check that it got there (VideoPlayer's reveal). Simulations on
 * Dec 5 found the smooth scroll cut short on phones, the picture left under the header; see
 * videoJump.test.ts.
 */
import { guardedScroll, type GuardedScrollOptions } from '../../lib/motion'
import { prefersReducedMotion } from '../ui/useMediaQuery'
import { remPx, revealScroll, scrollRoom, type Band } from './revealOnPlay'

/**
 * A jump that comes up short is redone up to this many times: smoothly, then (the last time) without
 * the animation, so it always ends in place.
 */
export const JUMP_TRIES = 2

/** The fixed header's height in rem. */
const HEADER_REM = 3.5

/**
 * True when a jump to the player has nothing (more) to do. A player that fits the room the page keeps
 * clear shows whole: its top at or below the header's bottom (`header`, px), its bottom above the
 * room's bottom plus `margin` (on phones the top of the tab bar, or of a pinned Up next bar; elsewhere
 * the bottom of the window). A player taller than the room (a phone on its side) shows its control bar
 * (revealScroll has nothing to do). Half a pixel either way counts as in place.
 */
export function jumpLanded(player: Band, room: Band, header: number, margin: number): boolean {
  if (player.bottom - player.top > room.bottom - room.top) return revealScroll(player, room, margin) === 0
  return player.top >= header - 0.5 && player.bottom <= room.bottom + margin + 0.5
}

function playerInView(el: HTMLElement): boolean {
  const rem = remPx()
  return jumpLanded(el.getBoundingClientRect(), scrollRoom(), rem * HEADER_REM, rem)
}

/** One jump scroll: the player's top under the header or, for a player taller than the room, its bottom lined up with the room's. */
function scrollToPlayer(el: HTMLElement, behavior: ScrollBehavior): void {
  const r = el.getBoundingClientRect()
  // A phone on its side: the player is taller than the room between the header and the tab bar, and
  // its top under the header would put its control bar under the tab bar. Line its bottom up instead.
  const room = scrollRoom()
  if (r.bottom - r.top > room.bottom - room.top) {
    const d = revealScroll(r, room, remPx())
    if (d !== 0) window.scrollBy({ top: d, behavior })
    return
  }
  el.scrollIntoView({ block: 'start', behavior })
}

/**
 * Brings the player (`el`) into view for a jump from the notes or the transcript, and makes sure it
 * lands there: a scroll cut short (the page re-measured or changed under it part way) is redone once it
 * has ended, smoothly and then at once (guardedScroll; it stops as soon as the learner scrolls
 * themselves). With motion reduced every scroll is instant. Returns the function that stops the check.
 * (`options` are for tests.)
 */
export function revealPlayer(el: HTMLElement, options: Omit<GuardedScrollOptions, 'tries'> = {}): () => void {
  if (playerInView(el)) return () => {}
  const reduced = prefersReducedMotion()
  return guardedScroll(
    (attempt) => scrollToPlayer(el, reduced || attempt === JUMP_TRIES ? 'auto' : 'smooth'),
    () => playerInView(el),
    { ...options, tries: JUMP_TRIES },
  )
}
