import { MathText } from '../math/MathText'
import { cx } from '../ui/cx'
import { CheckIcon } from '../ui/Icon'

/** "What you'll learn": the lesson's "I can …" goals, under the lesson title. */
export function LessonGoals({ goals, className }: { goals: readonly string[]; className?: string }) {
  if (goals.length === 0) return null
  return (
    <section aria-labelledby="lesson-goals" className={className}>
      <h2 id="lesson-goals" className="font-sans text-xs font-bold uppercase tracking-[0.12em] text-muted">
        What you’ll learn
      </h2>
      <ul className="mt-2 space-y-1.5">
        {goals.map((g) => (
          <li key={g} className={cx('flex gap-2.5 text-[0.95rem] leading-snug text-ink')}>
            <span aria-hidden="true" className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
              <CheckIcon size={13} strokeWidth={2.4} />
            </span>
            <MathText source={g} />
          </li>
        ))}
      </ul>
    </section>
  )
}
