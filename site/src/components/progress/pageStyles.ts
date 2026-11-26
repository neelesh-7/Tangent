/**
 * Class strings and a focus helper for My progress, Settings, Account, Privacy and the error pages
 * (docs/REDESIGN.md section 6). The layout components that use them are in PageSections.tsx.
 */
import { cx } from './styles'

/** An inline link inside text: the text's own white, so it is always underlined (index.css). */
export const inlineLinkClass = 'rounded-sm font-medium text-ink underline decoration-1 underline-offset-[0.18em] hover:decoration-2'

/** A text link on a line of its own: the same look, 44 px tall (WCAG 2.5.5). */
export const lineLinkClass = cx(inlineLinkClass, 'inline-flex min-h-11 items-center')

/**
 * Indents a row's opened panel to the row's title column (the label column plus the gap) from
 * 768 px up; on a phone the panel takes the full width.
 */
export const panelIndentClass = 'md:pl-[calc(var(--left-col)+var(--col-gap))]'

/**
 * A whole row that is one button (it opens the details under it): the row grid, a hover cue on the
 * title, and the focus outline drawn just inside the row so the lines above and below never hide it.
 */
export const rowButtonClass = 'group/row grid-row-cols w-full items-start text-left focus-visible:outline-offset-[-2px]'

/**
 * The page title as a place to put focus when the control that had it is gone (a reset, a sign-in
 * that swaps the page): the heading gets tabindex -1 so it can take focus without joining the tab
 * order. PageHeader renders the heading, so this is set on the element itself.
 */
export function focusableTitle(id: string): HTMLElement | null {
  const el = typeof document === 'undefined' ? null : document.getElementById(id)
  if (el && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
  return el
}
