import type { VideoChapter } from '../../content/types'
import { CaretText } from '../lesson/CaretText'
import { cx } from '../ui/cx'
import { formatClock } from '../ui/format'
import { ListIcon } from '../ui/Icon'

export interface ChapterListProps {
  chapters: VideoChapter[]
  /** index of the chapter being played, or -1 */
  currentIndex: number
  onSelect: (chapter: VideoChapter) => void
  className?: string
}

/**
 * Clickable chapter list; the chapter currently playing is highlighted. A title's typed powers
 * ("y = e^(8x)") show raised, as in the notes (CaretText).
 */
export function ChapterList({ chapters, currentIndex, onSelect, className }: ChapterListProps) {
  if (chapters.length === 0) return null
  return (
    <section aria-label="Video chapters" className={cx('rounded-card border border-line bg-surface', className)}>
      <h2 className="flex items-center gap-2 border-b border-line px-4 py-3 font-sans text-sm font-bold tracking-normal text-ink">
        <ListIcon size={16} className="text-muted" />
        Chapters
        <span className="font-medium text-muted">· {chapters.length}</span>
      </h2>
      <ol className="p-1.5">
        {chapters.map((chapter, i) => {
          const current = i === currentIndex
          return (
            <li key={`${chapter.t}-${chapter.title}`}>
              <button
                type="button"
                onClick={() => onSelect(chapter)}
                aria-current={current ? 'true' : undefined}
                className={cx(
                  'flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors',
                  current ? 'bg-brand-50 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
                )}
              >
                <span
                  className={cx(
                    'w-12 shrink-0 rounded-md py-0.5 text-center font-mono text-xs font-semibold tabular-nums',
                    current ? 'bg-brand-600 text-on-brand' : 'bg-surface-2 text-muted',
                  )}
                >
                  {formatClock(chapter.t)}
                </span>
                <span className={cx('min-w-0 flex-1 leading-snug', current && 'font-semibold')}>
                  <span className="sr-only">Jump to </span>
                  <CaretText text={chapter.title} />
                </span>
                {current ? <EqualizerBars /> : null}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** Tiny "now playing" bars (static under reduced motion). */
function EqualizerBars() {
  return (
    <span aria-hidden="true" className="flex h-3.5 items-end gap-[2px] text-brand-ink">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-[3px] origin-bottom animate-pulse rounded-full bg-current"
          style={{ height: `${[60, 100, 75][i]}%`, animationDelay: `${i * 0.18}s`, animationDuration: '0.9s' }}
        />
      ))}
    </span>
  )
}
