/** Components shared by every results screen: "Go over these" and the Up next button (helpers live in ./results.ts). */
import { getLesson, getSkill } from '../../content/index'
import type { NextStep } from '../../lib/nextStep'
import { paths } from '../course/courseHelpers'
import { RewatchLink } from '../problem/FeedbackPanel'
import { Button } from '../ui/Button'
import { ArrowRightIcon, TargetIcon } from '../ui/Icon'
import type { MissedSkill } from './results'

/** Primary "Up next" button from nextStep (WP3); nothing when there is no next step. */
export function UpNextButton({ step, variant = 'primary' }: { step: NextStep | null; variant?: 'primary' | 'secondary' }) {
  if (!step) return null
  return (
    <Button to={step.href} size="lg" variant={variant} wrap trailing={<ArrowRightIcon size={18} className="shrink-0" />}>
      <span className="flex min-w-0 flex-col items-start leading-tight">
        <span>Up next: {step.label}</span>
        {step.meta ? <span className="text-xs font-medium opacity-80">{step.meta}</span> : null}
      </span>
    </Button>
  )
}

/** "Go over these": each missed skill with its video moment and a 4-question skill practice. */
export function GoOverThese({ skills, className }: { skills: readonly MissedSkill[]; className?: string }) {
  if (skills.length === 0) return null
  return (
    <ul role="list" className={['divide-y divide-line', className].filter(Boolean).join(' ')}>
      {skills.map((m) => {
        const title = getSkill(m.skillId)?.title ?? m.skillId
        const lessonTitle = getLesson(m.lessonId)?.lesson.title
        return (
          <li key={m.skillId} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:gap-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{title}</p>
              <p className="text-sm text-muted">
                {m.missed === 1 ? '1 question missed' : `${m.missed} questions missed`}
                {lessonTitle ? ` · ${lessonTitle}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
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

