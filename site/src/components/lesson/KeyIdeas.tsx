import { MathText } from '../math/MathText'
import { cx } from '../ui/cx'
import { SparkleIcon } from '../ui/Icon'

/**
 * The lesson's short "Key ideas" summary (`lesson.notes`). Its title is a section title, so it takes
 * the medium size like every other one (owner, Nov 28), with the icon sized to the text.
 */
export function KeyIdeas({ notes, className }: { notes: string; className?: string }) {
  return (
    <section aria-labelledby="key-ideas" className={cx('rounded-card border border-line bg-surface p-5 sm:p-6', className)}>
      <h2 id="key-ideas" className="flex items-center gap-[0.35em] text-medium text-ink">
        <SparkleIcon size={20} className="size-[0.75em] shrink-0 text-ink" />
        Key ideas
      </h2>
      <MathText source={notes} block className="prose-notes mt-4 text-body text-ink" />
    </section>
  )
}
