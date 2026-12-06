import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowLeftIcon, PrinterIcon } from '../ui/Icon'

export interface PrintChoice {
  label: string
  to: string
  current: boolean
}

/** The bar's pinning (see PrintToolbar): `sticky` only from sm and from 37.5rem (600 px) tall. */
const TOOLBAR_PIN = 'top-0 z-10 sm:[@media(min-height:37.5rem)]:sticky'

/**
 * Screen-only bar above a printable, in the site's look (docs/REDESIGN.md section 6): on the page's
 * side padding, the back link (underlined, like every text link) on the left; the versions of this
 * sheet (blank / filled in, worksheet / solutions …) as a pill switch whose current version has its
 * own ring, any extra buttons, and Print as the white pill on the right. Hidden in print.
 *
 * It stays pinned to the top only where it takes a small part of the window: from 640 px wide and
 * 600 px tall. On a phone it takes two or three rows, and at 200% zoom on a laptop it would cover a
 * third of the window, so there it scrolls away with the page. On a phone the versions wrap onto a
 * second row, so all of them, the current one included, are always in view (a sideways strip hid
 * "Workbook solutions" past its edge).
 */
export function PrintToolbar({
  backTo,
  backLabel,
  choices,
  choicesLabel,
  extra,
}: {
  backTo: string
  backLabel: string
  choices?: readonly PrintChoice[]
  /** accessible name of the version switch, e.g. "Version" */
  choicesLabel?: string
  /** more buttons before Print (e.g. "New questions") */
  extra?: ReactNode
}) {
  return (
    // Opaque on purpose: the white sheet scrolls under this sticky bar, and canvas at 90% over it
    // drops the bar's white text to about 4.2:1 (lessonLook.test.ts checks it stays 4.5:1 or more)
    <div data-print-hide className={cx(TOOLBAR_PIN, 'border-b border-line bg-canvas')}>
      <div className="mx-auto flex max-w-[calc(110rem+2*var(--pad))] flex-wrap items-center gap-x-3 gap-y-2 px-pad py-2.5">
        <Link
          to={backTo}
          className="mr-auto inline-flex min-h-11 min-w-11 items-center gap-2 rounded-md text-body text-ink underline decoration-1 underline-offset-[0.22em] hover:decoration-2"
        >
          <ArrowLeftIcon size={18} />
          <span className="max-sm:sr-only">{backLabel}</span>
        </Link>
        {choices && choices.length > 0 ? (
          <nav aria-label={choicesLabel ?? 'Version'} className="order-last w-full sm:order-none sm:w-auto">
            {/* the corners match the pills' (22 px) plus the 4 px padding and the border: a full pill on one row */}
            <ul className="flex w-fit max-w-full flex-wrap gap-1 rounded-[1.6875rem] border border-line bg-surface-2 p-1">
              {choices.map((c) => (
                <li key={c.label} className="shrink-0">
                  <Link
                    to={c.to}
                    replace
                    aria-current={c.current ? 'page' : undefined}
                    className={cx(
                      // 44 px tall; the current version keeps its own ring (in grey the chips' fills are
                      // only 1.1:1 apart), as the kit's pill tabs do
                      'inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors',
                      c.current ? 'bg-surface text-ink ring-1 ring-brand-600 dark:ring-brand-400' : 'text-muted hover:text-ink',
                    )}
                  >
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        {extra}
        <Button size="sm" onClick={() => window.print()} leading={<PrinterIcon size={16} />}>
          Print
        </Button>
      </div>
    </div>
  )
}
