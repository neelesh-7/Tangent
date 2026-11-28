import { useId } from 'react'
import { cx } from '../ui/cx'

/**
 * "Your progress" in the lesson's header, beside What you'll learn (lessonProgressFacts): the video
 * watched and the best practice score, one fact per line, in words.
 */
export function LessonProgress({ facts, className }: { facts: readonly string[]; className?: string }) {
  const id = useId()
  if (facts.length === 0) return null
  return (
    <section aria-labelledby={id} className={cx('min-w-0', className)}>
      <h2 id={id} className="font-sans text-sm font-medium uppercase tracking-[0.12em] text-muted">
        Your progress
      </h2>
      <ul className="mt-3 space-y-1 text-body text-ink">
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </section>
  )
}
