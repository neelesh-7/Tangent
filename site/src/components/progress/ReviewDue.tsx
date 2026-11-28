// Spaced review: "Review due: N questions" on the progress page, and a small chip for the home page.
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { getLesson } from '../../content'
import { dueSkills, upcomingReviews } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { formatDay, plural } from './format'
import { ArrowRightIcon, RefreshIcon } from './icons'
import { dueReviewHref, numberedLessonTitle, skillLessonId } from './names'
import { ActionRow } from './PageSections'
import { dueQuestionCount } from './reviewCount'
import { buttonClass, cx } from './styles'
import { useMinuteClock } from './useMinuteClock'

const MAX_NAMED = 4

function useReviews(state: ProgressState) {
  const now = useMinuteClock()
  const due = useMemo(() => dueSkills(state, now), [state, now])
  const upcoming = useMemo(() => upcomingReviews(state, now), [state, now])
  return { due, questions: dueQuestionCount(due), upcoming }
}

function reviewDueLabel(questions: number): string {
  return `Review due: ${plural(questions, 'question')}`
}

/**
 * My progress: one row between lines (docs/REDESIGN.md section 6). A due review gets a call to
 * action (how many questions, the lessons they come from, the button in the arrow column);
 * otherwise a quiet line says when the next review falls due. Renders nothing before anything has
 * been scheduled. The home page's chip is ReviewDueChip below.
 */
export function ReviewDueCard({ state, className }: { state: ProgressState; className?: string }) {
  const { due, questions, upcoming } = useReviews(state)
  const lessons = useMemo(() => {
    const ids: string[] = []
    for (const d of due) {
      const lesson = skillLessonId(d.skillId, d.lessonId)
      if (lesson && !ids.includes(lesson)) ids.push(lesson)
    }
    // in course order, as the units list them
    const order = (id: string) => getLesson(id)?.index ?? Number.MAX_SAFE_INTEGER
    return ids.sort((a, b) => order(a) - order(b))
  }, [due])
  if (questions === 0 && upcoming.length === 0) return null

  if (questions === 0) {
    const next = upcoming[0]
    return (
      <ActionRow icon={<RefreshIcon size={20} />} className={className}>
        <p>
          <span className="font-medium text-ink">No reviews due.</span> Next spaced review:{' '}
          <time dateTime={new Date(next.dueAt).toISOString()} className="font-medium text-ink">
            {formatDay(next.dueAt)}
          </time>
          .
        </p>
      </ActionRow>
    )
  }

  const named = lessons.slice(0, MAX_NAMED)
  const more = lessons.length - named.length
  return (
    <ActionRow
      icon={<RefreshIcon size={20} />}
      title={reviewDueLabel(questions)}
      className={className}
      action={
        <Link to={dueReviewHref()} className={buttonClass('primary', 'md', 'shrink-0')}>
          Start review
          <ArrowRightIcon size={18} />
        </Link>
      }
    >
      <p>Fresh questions like ones you got right before, spaced about a day, a week, then three weeks apart, so they stick for the exam.</p>
      {named.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Lessons in this review">
          {named.map((id) => (
            <li key={id} className="rounded-full border border-field px-3 py-1 text-sm font-medium text-ink">
              {numberedLessonTitle(id)}
            </li>
          ))}
          {more > 0 ? <li className="px-1 py-1 text-sm font-medium text-muted">and {more} more</li> : null}
        </ul>
      ) : null}
    </ActionRow>
  )
}

/** Small home-page chip linking to /review; renders nothing when no review is due. */
export function ReviewDueChip({ state, className }: { state: ProgressState; className?: string }) {
  const { questions } = useReviews(state)
  if (questions === 0) return null
  return (
    <Link
      to={dueReviewHref()}
      className={cx(
        'inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-accent-400/60 bg-accent-soft py-1.5 pr-3 pl-1.5 text-sm font-semibold text-ink',
        'shadow-card transition-[border-color,box-shadow] hover:border-accent-500 hover:shadow-pop',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
        className,
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-400 text-ink dark:text-canvas">
        <RefreshIcon size={16} />
      </span>
      <span className="min-w-0 truncate">{reviewDueLabel(questions)}</span>
      <ArrowRightIcon size={16} className="shrink-0 text-accent-ink" />
    </Link>
  )
}
