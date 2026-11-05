import { MathText } from '../math/MathText'
import { cx } from '../ui/cx'
import { SparkleIcon } from '../ui/Icon'

/** The lesson's short "Key ideas" summary (`lesson.notes`). */
export function KeyIdeas({ notes, className }: { notes: string; className?: string }) {
  return (
    <section aria-labelledby="key-ideas" className={cx('rounded-card border border-line bg-surface p-5 sm:p-6', className)}>
      <h2 id="key-ideas" className="flex items-center gap-2 text-xl font-bold text-ink">
        <SparkleIcon size={20} className="text-accent-500" />
        Key ideas
      </h2>
      <MathText source={notes} block className="prose-notes mt-3 text-[0.98rem] text-ink" />
    </section>
  )
}
