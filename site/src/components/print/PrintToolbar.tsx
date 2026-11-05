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

/**
 * Screen-only bar above a printable: back link, the versions of this sheet
 * (blank / filled in, worksheet / solutions …) and Print. Hidden in print.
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
    <div data-print-hide className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[52rem] flex-wrap items-center gap-x-2 gap-y-2 px-4 py-2.5">
        <Link to={backTo} className="mr-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeftIcon size={16} />
          <span className="max-sm:sr-only">{backLabel}</span>
        </Link>
        {choices && choices.length > 0 ? (
          <nav aria-label={choicesLabel ?? 'Version'} className="order-last w-full sm:order-none sm:w-auto">
            <ul className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface-2 p-1">
              {choices.map((c) => (
                <li key={c.label} className="shrink-0">
                  <Link
                    to={c.to}
                    replace
                    aria-current={c.current ? 'page' : undefined}
                    className={cx(
                      'inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-semibold whitespace-nowrap transition-colors',
                      c.current ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink',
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
