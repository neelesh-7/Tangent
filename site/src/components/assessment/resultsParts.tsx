/**
 * Components shared by every results screen: a results section and the Up next button ("Go over
 * these" is problem/GoOverLessons.tsx, the helpers are in ./results.ts).
 */
import { useId, type ReactNode } from 'react'
import type { NextStep } from '../../lib/nextStep'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowRightIcon } from '../ui/Icon'
import { WIDE_COLUMN } from './introParts'

/** Primary "Up next" button from nextStep (WP3); nothing when there is no next step. */
export function UpNextButton({ step, variant = 'primary' }: { step: NextStep | null; variant?: 'primary' | 'secondary' }) {
  if (!step) return null
  return (
    <Button to={step.href} size="lg" variant={variant} wrap trailing={<ArrowRightIcon size={18} className="shrink-0" />}>
      <span className="flex min-w-0 flex-col items-start leading-tight">
        <span>Up next: {step.label}</span>
        {/* no opacity: on the white pill the grey text is 5.1:1; at 80% it fell to 3.4:1 */}
        {step.meta ? <span className="text-sm font-normal">{step.meta}</span> : null}
      </span>
    </Button>
  )
}

/**
 * One part of a results screen ("By category", "Go over these"): a medium heading and a line under it
 * in the wide column (the score header's eyebrow and ring take the left column), then its rows.
 */
export function ResultsSection({
  title,
  lead,
  children,
  className,
  headingId,
  aside,
}: {
  title: ReactNode
  lead?: ReactNode
  children?: ReactNode
  className?: string
  /** id for the heading (aria-labelledby) */
  headingId?: string
  /** controls beside the heading (a filter) */
  aside?: ReactNode
}) {
  const autoId = useId()
  const id = headingId ?? autoId
  return (
    <section aria-labelledby={id} className={cx('mt-[calc(2.5rem+3vw)]', WIDE_COLUMN, className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <h2 id={id} className="text-medium text-ink">
          {title}
        </h2>
        {aside}
      </div>
      {lead ? <p className="mt-2 max-w-[62ch] text-body text-muted">{lead}</p> : null}
      {children}
    </section>
  )
}
