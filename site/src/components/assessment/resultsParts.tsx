/** Components shared by every results screen: a results section, "Go over these" and the Up next button (helpers live in ./results.ts). */
import { useId, type ReactNode } from 'react'
import { getLesson, getSkill } from '../../content/index'
import type { NextStep } from '../../lib/nextStep'
import { paths } from '../course/courseHelpers'
import { RewatchLink } from '../problem/FeedbackPanel'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowRightIcon, TargetIcon } from '../ui/Icon'
import { WIDE_COLUMN } from './introParts'
import type { MissedSkill } from './results'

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
 * One part of a results screen ("By skill", "Go over these"): a medium heading and a line under it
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

/** "Go over these": each missed skill with its video moment and a 4-question skill practice. */
export function GoOverThese({ skills, className }: { skills: readonly MissedSkill[]; className?: string }) {
  if (skills.length === 0) return null
  return (
    <ul role="list" className={cx('divide-y divide-line border-y border-line', className)}>
      {skills.map((m) => {
        const title = getSkill(m.skillId)?.title ?? m.skillId
        const lessonTitle = getLesson(m.lessonId)?.lesson.title
        return (
          // the skill over its two ways back (the rewatch link's label can be long): stacked at every width
          <li key={m.skillId} className="flex flex-col gap-2 py-4">
            <div className="min-w-0">
              <p className="text-body font-medium text-ink">{title}</p>
              <p className="text-body text-muted">
                {m.missed === 1 ? '1 question missed' : `${m.missed} questions missed`}
                {lessonTitle ? ` · ${lessonTitle}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {m.problem.video ? <RewatchLink video={m.problem.video} /> : null}
              {m.lessonId ? (
                <Button to={paths.skillPractice(m.lessonId, m.skillId)} size="sm" variant="secondary" leading={<TargetIcon size={16} />}>
                  Practice this skill
                </Button>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
