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
  /** "card": stands alone; "flat": a plain panel over the home page's 3D ring */
  tone?: 'card' | 'flat'
  className?: string
}

/**
 * The one recommended next step, with the page's single filled button. A flat, solid panel (the
 * imdday look: a line, no shadow); data-stage-ignore keeps the ring's hover from picking a cover
 * through it on the home page.
 */
export function UpNextCard({ step, eyebrow = 'Up next for you', tone = 'card', className }: UpNextCardProps) {
  const Icon = ICON[step.kind]
  return (
    <section
      aria-label={eyebrow}
      data-stage-ignore=""
      className={cx(
        'relative flex flex-col gap-4 overflow-hidden rounded-card border bg-surface p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5',
        tone === 'card' ? 'border-brand-200 dark:border-brand-800' : 'border-line',
        className,
      )}
    >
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
