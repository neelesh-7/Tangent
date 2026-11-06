import { Link } from 'react-router-dom'
import type { Course, Lesson, Unit } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { MasterySquares } from '../progress/MasterySquares'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ClockIcon, PencilIcon, PlayIcon } from '../ui/Icon'
import { VisuallyHidden } from '../ui/VisuallyHidden'
import { formatClock, lessonLevels, lessonNumber, lessonState, paths, questionCount, safeLessonStatus } from './courseHelpers'
import { LessonStatusIcon } from './LessonStatusIcon'

export interface LessonRowProps {
  course: Course
  unit: Unit
  lesson: Lesson
  progress: ProgressState
  /** heading level for the lesson title; default 3 */
  headingLevel?: 3 | 4
  /** marks the lesson holding the learner's Up next step */
  upNext?: boolean
}

/** Shown on lessons beyond the 2007 Ontario expectations that the class still teaches and tests. */
export const EXTENSION_HINT = 'Beyond the Ontario curriculum expectations, but taught and tested in class'

export function ExtensionBadge() {
  return (
    <Badge tone="neutral" size="sm" title={EXTENSION_HINT}>
      Extension
    </Badge>
  )
}

/**
 * One lesson in a course outline: status, title (stretched link), summary,
 * video length, skill mastery squares and quick Watch / Practise actions.
 * Lessons without a recorded video are dimmed, labelled "Video coming soon"
 * and not clickable.
 */
export function LessonRow({ course, unit, lesson, progress, headingLevel = 3, upNext = false }: LessonRowProps) {
  const ready = lesson.status === 'ready'
  const status = safeLessonStatus(progress, lesson)
  const state = lessonState(lesson, status)
  const levels = ready ? lessonLevels(progress, lesson) : []
  const href = paths.lesson(course, unit, lesson)
  const Heading = headingLevel === 3 ? 'h3' : 'h4'
  const practiceQs = questionCount(lesson.practice)

  return (
    <li
      className={cx(
        'relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-3.5 px-4 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4 sm:px-5',
        ready ? 'transition-colors hover:bg-surface-2/70' : 'bg-surface-2/35',
      )}
    >
      <div className="row-span-2 pt-0.5 sm:row-span-1">
        <LessonStatusIcon state={state} status={status} />
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-mono text-xs font-semibold text-muted">{lessonNumber(unit, lesson)}</span>
          <Heading className={cx('font-sans text-[1.02rem] font-bold leading-snug tracking-normal', ready ? 'text-ink' : 'text-muted')}>
            {ready ? (
              <Link
                to={href}
                className="rounded-md outline-none after:absolute after:inset-0 after:content-[''] hover:text-brand-ink focus-visible:after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand-500"
              >
                {lesson.title}
              </Link>
            ) : (
              lesson.title
            )}
          </Heading>
          {lesson.extension ? <ExtensionBadge /> : null}
          {ready ? null : (
            <Badge tone="outline" size="sm">
              Video coming soon
            </Badge>
          )}
          {upNext ? (
            <Badge tone="brand" size="sm">
              Up next
            </Badge>
          ) : null}
        </div>
        <p className="mt-1 text-sm leading-relaxed text-muted">{lesson.summary}</p>

        {ready ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-muted">
            {lesson.video ? (
              <span className="inline-flex items-center gap-1.5">
                <ClockIcon size={14} />
                <span>
                  <VisuallyHidden>Video length </VisuallyHidden>
                  {formatClock(lesson.video.durationSec)}
                </span>
              </span>
            ) : null}
            {practiceQs > 0 ? <span>{practiceQs} practice questions</span> : null}
            {status?.practiceBest != null ? <span className="text-ink">Practice best {Math.round(status.practiceBest)}%</span> : null}
            {levels.length > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <VisuallyHidden>Skill mastery:</VisuallyHidden>
                <MasterySquares levels={levels} size="sm" />
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {ready ? (
        <div className="relative z-10 col-start-2 mt-3 flex flex-wrap items-center gap-1.5 sm:col-start-3 sm:row-start-1 sm:mt-0 sm:self-center">
          <Button to={href} size="sm" variant="secondary" className="max-sm:px-2.5" leading={<PlayIcon size={14} />}>
            Watch<VisuallyHidden>: {lesson.title}</VisuallyHidden>
          </Button>
          {lesson.practice ? (
            <Button to={paths.practice(lesson.id)} size="sm" variant="ghost" className="max-sm:px-2.5" leading={<PencilIcon size={15} />}>
              Practise<VisuallyHidden>: {lesson.title}</VisuallyHidden>
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}
