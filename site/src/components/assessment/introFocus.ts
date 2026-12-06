/**
 * The start screen of a unit test or the exam when it takes over from the results or a run (Retake
 * with new questions, or a run handed in in another tab): it opens at the page's top with focus on its
 * title, as Start does for question 1. Without this the screen kept the scroll of the one before (its
 * title and back link above the screen on a phone) and focus fell to the page, as the button that had
 * it was gone. The title is the h1, focusable by script only (tabindex -1), so Tab still starts from it.
 * A notice above the title ("This test was handed in in another tab.") takes the focus instead: it says
 * why the start screen is back, and a screen reader would skip it from the title on (a status line
 * that arrives with the screen is often not announced).
 * Returns the element that took focus, or null when the screen has neither.
 */
export function focusIntroTitle(
  root: ParentNode | null | undefined,
  scrollTo: (options: ScrollToOptions) => void = (options) => window.scrollTo(options),
): HTMLElement | null {
  scrollTo({ top: 0, behavior: 'auto' })
  // the first of the two in the page's order: a notice only when it sits above the title
  const target = root?.querySelector<HTMLElement>('h1, [role="status"]') ?? null
  if (!target) return null
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1
  target.focus({ preventScroll: true })
  return target
}
