import { cx } from '../ui/cx'
import { CheckIcon } from '../ui/Icon'
import { ContentText } from './ContentText'

/**
 * "What you'll learn": the lesson's "I can …" goals, under the lesson title. Its title is a section
 * title, so it takes the medium size like every other one on the page (owner, Nov 28), with the
 * list under it as under "Key ideas". A power typed in a goal ("xe^(2x)") shows raised, as on the
 * printed notes.
 */
export function LessonGoals({ goals, className }: { goals: readonly string[]; className?: string }) {
  if (goals.length === 0) return null
  return (
    <section aria-labelledby="lesson-goals" className={cx('min-w-0', className)}>
      <h2 id="lesson-goals" className="text-medium text-ink">
        What you’ll learn
      </h2>
      <ul className="mt-4 max-w-[62ch] space-y-2">
        {goals.map((g) => (
          <li key={g} className="flex gap-3 text-body text-ink">
            {/* the tick sits on the first line of the goal (text-body is 1.35 lines high). Grey like the
                Up next icon tile: a goal is not marked right or wrong, so it takes no hue (REDESIGN.md
                section 3) */}
            <span aria-hidden="true" className="mt-[calc((1.35em-1.25rem)/2)] grid size-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-ink">
              <CheckIcon size={13} strokeWidth={2.4} />
            </span>
            <ContentText source={g} />
          </li>
        ))}
      </ul>
    </section>
  )
}
