import { Link } from 'react-router-dom'
import type { Course } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { Badge } from '../ui/Badge'
import { cx } from '../ui/cx'
import { ArrowRightIcon, ClockIcon } from '../ui/Icon'
import { skillStats } from './assessmentInfo'
import { courseTouched, lessonCounts, paths } from './courseHelpers'

export interface CourseCardProps {
  course: Course
  progress: ProgressState
  /** "feature" is the large card for a ready course */
  variant?: 'feature' | 'compact'
  headingLevel?: 2 | 3
  className?: string
}

/**
 * Course tile. Ready courses link to their course page and show lesson counts
 * and "X of Y skills Proficient" once started; coming-soon courses are quiet
 * and not clickable.
 */
export function CourseCard({ course, progress, variant = 'compact', headingLevel = 3, className }: CourseCardProps) {
  const ready = course.status === 'ready'
  const counts = lessonCounts(course)
  const started = ready && courseTouched(progress, course)
  const stats = started ? skillStats(progress, course) : null
  const mastery = stats ? stats.pct : null
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const feature = variant === 'feature' && ready

  return (
    <article
      data-accent={course.accent}
      className={cx(
        'group relative flex flex-col overflow-hidden rounded-card border bg-surface',
        ready
          ? 'border-line shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift'
          : 'border-dashed border-line-strong',
        feature ? 'p-6 sm:p-7' : 'p-5',
        className,
      )}
    >
      {ready ? <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-(--accent-solid)" /> : null}

      <div className="flex flex-wrap items-center gap-2">
        {course.code ? (
          <span
            className={cx(
              'rounded-md px-2 py-1 font-mono text-xs font-semibold tracking-wide',
              ready ? 'bg-(--accent-soft) text-(--accent-ink)' : 'bg-surface-2 text-muted',
            )}
          >
            {course.code}
          </span>
        ) : null}
        <span className="text-xs font-semibold text-muted">{course.level}</span>
        <span className="ml-auto">
          {ready ? (
            mastery !== null ? (
              <Badge tone="brand">{stats && stats.count > 0 ? `${stats.count} of ${stats.total} skills Proficient` : 'In progress'}</Badge>
            ) : counts.ready < counts.total ? (
              <Badge tone="accent">Now open</Badge>
            ) : (
              <Badge tone="success">Available</Badge>
            )
          ) : (
            <Badge tone="outline" icon={<ClockIcon size={12} />}>
              Coming soon
            </Badge>
          )}
        </span>
      </div>

      <Heading
        className={cx(
          'mt-4 font-extrabold leading-[1.1] text-ink',
          feature ? 'text-[1.75rem] sm:text-3xl' : 'text-xl',
          !ready && 'text-muted',
        )}
      >
        {ready ? (
          <Link
            to={paths.course(course)}
            className="outline-none after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand-500"
          >
            {course.title}
          </Link>
        ) : (
          course.title
        )}
      </Heading>
      <p className={cx('mt-2 text-sm leading-relaxed text-muted', feature && 'sm:text-base')}>{course.summary}</p>

      {ready ? (
        <div className="mt-auto pt-5">
          {mastery !== null ? (
            <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
              <div className="h-full rounded-full bg-(--accent-solid) transition-[width] duration-700" style={{ width: `${Math.max(2, mastery)}%` }} />
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted">
              <span className="font-semibold text-ink">{course.units.length}</span> units ·{' '}
              <span className="font-semibold text-ink">{counts.total}</span> lessons
              {counts.ready < counts.total ? (
                <>
                  {' '}
                  · <span className="font-semibold text-ink">{counts.ready}</span> recorded
                </>
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-(--accent-ink)">
              {started ? 'Continue' : 'Start'}
              <ArrowRightIcon size={16} className="transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      ) : null}
    </article>
  )
}
