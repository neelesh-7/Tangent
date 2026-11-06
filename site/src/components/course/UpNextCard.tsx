import type { NextStep } from '../../lib/nextStep'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowRightIcon, GraduationIcon, PencilIcon, PlayIcon, SparkleIcon, StarIcon, type IconComponent } from '../ui/Icon'
import { VisuallyHidden } from '../ui/VisuallyHidden'

const ICON: Record<NextStep['kind'], IconComponent> = {
  video: PlayIcon,
  lesson: PlayIcon,
  practice: PencilIcon,
  'unit-test': StarIcon,
  exam: GraduationIcon,
  challenge: SparkleIcon,
}

export interface UpNextCardProps {
  step: NextStep
  /** eyebrow; default "Up next for you" */
  eyebrow?: string
  /** "card": stands alone; "flat": sits inside another surface (home hero) */
  tone?: 'card' | 'flat'
  className?: string
}

/** The one recommended next step, with the page's single filled button. */
export function UpNextCard({ step, eyebrow = 'Up next for you', tone = 'card', className }: UpNextCardProps) {
  const Icon = ICON[step.kind]
  return (
    <section
      aria-label={eyebrow}
      className={cx(
        'relative flex flex-col gap-4 overflow-hidden rounded-card p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5',
        tone === 'card' ? 'border border-brand-200 bg-surface shadow-card dark:border-brand-800' : 'border border-line bg-surface/90 shadow-card backdrop-blur',
        className,
      )}
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-600" />
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-ink">
          <Icon size={20} />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-ink">{eyebrow}</p>
          <p className="mt-0.5 font-display text-lg font-bold leading-snug text-ink">{step.label}</p>
          <p className="mt-0.5 text-sm text-muted">{step.meta}</p>
        </div>
      </div>
      <Button to={step.href} trailing={<ArrowRightIcon size={18} />} className="w-full shrink-0 sm:w-auto">
        {step.action ?? 'Go'}
        <VisuallyHidden>: {step.label}</VisuallyHidden>
      </Button>
    </section>
  )
}
