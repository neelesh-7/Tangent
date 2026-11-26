import { MathText } from '../math/MathText'
import { cx } from '../ui/cx'
import { SparkleIcon } from '../ui/Icon'

/** The lesson's short "Key ideas" summary (`lesson.notes`). */
export function KeyIdeas({ notes, className }: { notes: string; className?: string }) {
  return (
    <section aria-labelledby="key-ideas" className={cx('rounded-card border border-line bg-surface p-5 sm:p-6', className)}>
      <h2 id="key-ideas" className="flex items-center gap-2.5 text-[1.375rem] font-medium leading-tight text-ink sm:text-2xl">
        <SparkleIcon size={20} className="shrink-0 text-ink" />
        Key ideas
      </h2>
      <MathText source={notes} block className="prose-notes mt-3 text-body text-ink" />
    </section>
  )
}
