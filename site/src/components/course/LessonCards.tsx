import { useRef } from 'react'
import type { Course, Lesson, Unit } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import { Button } from '../ui/Button'
import { ArrowRightIcon, TargetIcon } from '../ui/Icon'
import { Row, RowArrow, RowList } from '../ui/Rows'
import { lessonNumber, paths } from './courseHelpers'

/**
 * Under the lesson video once a learner has mistakes here: a flat panel in the accent tint, its icon
 * tile at the top left like Up next's. Its title is a section title, in the medium size like every
 * other one on the lesson page (owner, Nov 28), so its line is as tall as the tile beside it. Its
 * button is the site's white pill, like every other main button (owner: buttons are white pills).
 */
export function ReviewCard({ lessonId, count }: { lessonId: string; count: number }) {
  return (
    <section aria-label="Review your mistakes" className="relative overflow-hidden rounded-card border border-line bg-accent-soft p-3.5 sm:p-5">
      <div className="flex items-start gap-3 sm:gap-4">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-400 text-ink sm:size-11 dark:text-canvas">
          <TargetIcon size={22} />
        </span>
        <div className="min-w-0">
          <h2 className="text-medium text-ink">Review your mistakes from this lesson</h2>
          <p className="mt-3 max-w-[62ch] text-body text-ink">
            {count} {count === 1 ? 'question' : 'questions'} to learn from. We’ll build a fresh set aimed at exactly those mistakes.
          </p>
          <Button to={paths.review(lessonId)} className="mt-4" trailing={<ArrowRightIcon size={16} />}>
            Start my review
          </Button>
        </div>
      </div>
    </section>
  )
}

/** The arrow column of a pager row: back for the previous lesson, on for the next; it tilts on hover. */
function PagerArrow({ back = false }: { back?: boolean }) {
  return (
    <span aria-hidden="true" className="grid min-h-11 place-items-center text-label text-ink">
      <RowArrow className={back ? 'rotate-180 group-hover/row:rotate-[225deg]' : 'group-hover/row:-rotate-45'} />
    </span>
  )
}

/**
 * Previous / next ready lesson as the site's rows (docs/REDESIGN.md section 3): the lesson number in
 * the left column, the title (the whole row is its link), "Previous" or "Next" under it and an arrow;
 * a "coming soon" teaser row when the next lesson isn't out yet. The rows rise in as they scroll into view.
 */
export function LessonPager({
  course,
  prev,
  next,
  upcoming,
  className,
}: {
  course: Course
  prev?: { unit: Unit; lesson: Lesson }
  next?: { unit: Unit; lesson: Lesson }
  upcoming?: { unit: Unit; lesson: Lesson }
  className?: string
}) {
  const listRef = useRef<HTMLElement>(null)
  useStaggerIn(listRef, { deps: [prev?.lesson.id, next?.lesson.id, upcoming?.lesson.id] })
  if (!prev && !next && !upcoming) return null
  return (
    <nav aria-label="Lessons" className={className}>
      <RowList as="ul" ref={listRef}>
        {prev ? (
          <Row
            label={lessonNumber(prev.unit, prev.lesson)}
            title={
              <>
                <span className="sr-only">Previous lesson: </span>
                {prev.lesson.title}
              </>
            }
            titleAs="p"
            to={paths.lesson(course, prev.unit, prev.lesson)}
            stretch
            meta={<span aria-hidden="true">Previous</span>}
            aside={<PagerArrow back />}
          />
        ) : null}
        {next ? (
          <Row
            label={lessonNumber(next.unit, next.lesson)}
            title={
              <>
                <span className="sr-only">Next lesson: </span>
                {next.lesson.title}
              </>
            }
            titleAs="p"
            to={paths.lesson(course, next.unit, next.lesson)}
            stretch
            meta={<span aria-hidden="true">Next</span>}
            aside={<PagerArrow />}
          />
        ) : upcoming ? (
          <Row
            label={lessonNumber(upcoming.unit, upcoming.lesson)}
            title={upcoming.lesson.title}
            titleAs="p"
            titleClassName="text-medium text-muted"
            meta="Up next · coming soon"
          />
        ) : null}
      </RowList>
    </nav>
  )
}
