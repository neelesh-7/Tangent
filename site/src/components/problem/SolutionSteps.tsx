import type { SolutionStep } from '../../engine/types'
import { MathText, Tex } from '../math/MathText'
import { cx } from '../ui/cx'

export interface SolutionStepsProps {
  steps: SolutionStep[]
  className?: string
}

/** Numbered worked solution, in the same method the video teaches. */
export function SolutionSteps({ steps, className }: SolutionStepsProps) {
  if (steps.length === 0) return null
  return (
    // the printable worksheet shows these too (print/WorksheetSheet.tsx): its paper is laid out for
    // these exact sizes, so the screen restyle leaves them alone
    <ol role="list" className={cx('space-y-4', className)}>
      {steps.map((step, i) => (
        <li key={i} className="flex gap-2.5 sm:gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold tabular-nums text-brand-ink"
          >
            {i + 1}
          </span>
          <div className="min-w-0 flex-1 space-y-1.5 text-base leading-relaxed text-ink sm:text-[1.05rem]">
            <span className="sr-only">Step {i + 1}: </span>
            <MathText block source={step.text} />
            {step.math ? <Tex latex={step.math} display className="tg-tex-left text-ink" /> : null}
          </div>
        </li>
      ))}
    </ol>
  )
}
