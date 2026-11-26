import { MathText } from '../math/MathText'
import { cx } from '../ui/cx'
import { CheckIcon } from '../ui/Icon'

/** "What you'll learn": the lesson's "I can …" goals, under the lesson title. */
export function LessonGoals({ goals, className }: { goals: readonly string[]; className?: string }) {
  if (goals.length === 0) return null
  return (
    <section aria-labelledby="lesson-goals" className={cx('min-w-0', className)}>
      <h2 id="lesson-goals" className="font-sans text-sm font-medium uppercase tracking-[0.12em] text-muted">
        What you’ll learn
      </h2>
      <ul className="mt-3 max-w-[62ch] space-y-2">
        {goals.map((g) => (
          <li key={g} className="flex gap-3 text-body text-ink">
            {/* the tick sits on the first line of the goal (text-body is 1.35 lines high) */}
            <span aria-hidden="true" className="mt-[calc((1.35em-1.25rem)/2)] grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
              <CheckIcon size={13} strokeWidth={2.4} />
            </span>
            <MathText source={g} />
          </li>
        ))}
      </ul>
    </section>
  )
}
