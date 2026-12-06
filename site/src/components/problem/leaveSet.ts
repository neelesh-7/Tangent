/**
 * A set counts once it is finished: after its last question, "See results", or at the bonus offer
 * "No thanks, see my results" or the end of the bonus question (PracticeRunner). A learner who
 * answers every question and then leaves instead (closes the tab, reloads, or opens another page,
 * at the offer or before pressing See results) has still done the whole set, so leaving finishes
 * it the same way: it counts for the score, the sets done and Up next. Leaving with a question
 * still to answer leaves the set as it is, not finished (its answers still count).
 */

export interface SetOnLeave {
  /** the set's progress session has begun and isn't finished yet */
  open: boolean
  /** every question of the set (not the bonus question) has its checked result */
  allChecked: boolean
  /** the bonus question was checked, and right ("Bonus earned" was on screen) */
  bonusRight: boolean
}

/** How leaving now finishes the set, or null when it stays as it is. */
export function leaveOutcome(s: SetOnLeave): { bonusRedeemed: boolean } | null {
  return s.open && s.allChecked ? { bonusRedeemed: s.bonusRight } : null
}

/** Where the leaving came from: the page going away, or the runner (another page of the app). */
export type LeaveVia = 'pagehide' | 'unmount'

/**
 * Finishes the set (`finish`) when the learner leaves it answered (leaveOutcome on `read()`): on
 * `pagehide` from `target` (the window: the tab closes, a reload, another site, or the page goes
 * into the back/forward cache), and when the returned cleanup runs (the runner's effect returns it:
 * the runner unmounts). Never when the bonus offer appears: a bonus taken after it must still count.
 */
export function finishOnLeave(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  read: () => SetOnLeave,
  finish: (bonusRedeemed: boolean, via: LeaveVia) => void,
): () => void {
  const leave = (via: LeaveVia) => {
    const out = leaveOutcome(read())
    if (out) finish(out.bonusRedeemed, via)
  }
  const onPageHide = () => leave('pagehide')
  target.addEventListener('pagehide', onPageHide)
  return () => {
    target.removeEventListener('pagehide', onPageHide)
    leave('unmount')
  }
}
