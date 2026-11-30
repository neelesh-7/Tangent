import { useId } from 'react'
import { cx } from '../ui/cx'

/**
 * "Your progress" under the lesson title, beside What you'll learn on wide screens and under it
 * otherwise (lessonProgressFacts): the video watched and the best practice score, one fact per line,
 * in words. Its title is a section title, in the medium size like every other one (owner, Nov 28).
 */
export function LessonProgress({ facts, className }: { facts: readonly string[]; className?: string }) {
  const id = useId()
  if (facts.length === 0) return null
  return (
    <section aria-labelledby={id} className={cx('min-w-0', className)}>
      <h2 id={id} className="text-medium text-ink">
        Your progress
      </h2>
      <ul className="mt-4 space-y-1 text-body text-ink">
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </section>
  )
}
