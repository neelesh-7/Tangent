import { useId, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { lessonPath } from '../../content'
import type { Course, Lesson, Unit } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import { lessonStatus, quizResult, type LessonStatus } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { lessonNumber, paths, unitLabel } from '../course/courseHelpers'
import { RowArrow, RowList } from '../ui/Rows'
import { plural } from './format'
import { ArrowRightIcon, CheckIcon } from './icons'
import { OntarioLevelBadge } from './OntarioLevelBadge'
import { buttonClass } from './styles'

type Statuses = ReadonlyMap<string, LessonStatus>

/** "3 of 6 videos watched · 2 of 6 practice sets done" over these lessons (each part only when some lesson has it). */
function doneLine(lessons: readonly Lesson[], statuses: Statuses): string {
  const withVideo = lessons.filter((l) => l.video)
  const withPractice = lessons.filter((l) => l.practice)
  const parts: string[] = []
  if (withVideo.length > 0) {
    const watched = withVideo.filter((l) => statuses.get(l.id)?.videoCompleted).length
    parts.push(`${watched} of ${plural(withVideo.length, 'video')} watched`)
  }
  if (withPractice.length > 0) {
    const practiced = withPractice.filter((l) => statuses.get(l.id)?.practiceBest !== null).length
    parts.push(`${practiced} of ${plural(withPractice.length, 'practice set')} done`)
  }
  return parts.join(' · ')
}

/**
 * A course's lessons on My progress: the course and how much of it is watched and practiced, then
 * one row per unit (imdday's lineup: the unit number in the label column, its title, the same two
 * counts and the best timed unit test) with its lessons under it, each a row whose whole area is
 * the lesson link (48 px or more): how much of the video was watched and the best practice score.
 */
export function CourseLessons({ course, state }: { course: Course; state: ProgressState }) {
  const titleId = useId()
  const listRef = useRef<HTMLElement>(null)
  const units = course.units.filter((u) => u.lessons.some((l) => l.status === 'ready'))
  const comingSoon = course.units.length - units.length
  const lessons = useMemo(() => units.flatMap((u) => u.lessons.filter((l) => l.status === 'ready')), [units])
  const statuses = useMemo(() => new Map(lessons.map((l) => [l.id, lessonStatus(state, l)])), [lessons, state])
  useStaggerIn(listRef, { deps: [units.length] })

  return (
    <section aria-labelledby={titleId}>
      {/* the course's title in the wide column, over its units' titles (no grade line: no description under a section title, owner, Nov 28) */}
      <div className="grid grid-cols-1 md:grid-cols-[var(--left-col)_minmax(0,1fr)] md:gap-x-col-gap">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 md:col-start-2">
          <div className="min-w-0">
            <h3 id={titleId} className="font-sans text-body font-medium tracking-normal text-ink">
              {course.title}
            </h3>
            <p className="mt-1 text-body text-muted">{doneLine(lessons, statuses)}</p>
          </div>
          <Link to={paths.units()} className={buttonClass('ghost', 'md', '-mr-2.5')}>
            All units
            <ArrowRightIcon size={16} />
          </Link>
        </div>
      </div>

      <RowList ref={listRef} as="ul" className="mt-[calc(1rem+1.5vw)]">
        {units.map((unit) => (
          <UnitLessons key={unit.id} unit={unit} state={state} statuses={statuses} />
        ))}
      </RowList>

      {comingSoon > 0 ? <p className="mt-5 text-body text-muted">{plural(comingSoon, 'more unit')} coming later.</p> : null}
    </section>
  )
}

function UnitLessons({ unit, state, statuses }: { unit: Unit; state: ProgressState; statuses: Statuses }) {
  const label = unitLabel(unit)
  const lessons = unit.lessons.filter((l) => l.status === 'ready')
  return (
    <li className="border-b border-line">
      <div className="grid-row-cols items-start pt-row-pad pb-3">
        <span className="pt-[0.12em] text-label text-ink">{label}</span>
        <div className="min-w-0">
          <h4 className="text-medium text-ink">
            <span className="sr-only">{label}: </span>
            {unit.title}
          </h4>
          <p className="mt-2 text-body text-muted">{doneLine(lessons, statuses)}</p>
          <BestUnitTest unit={unit} state={state} />
        </div>
        <span aria-hidden="true" />
      </div>
      <ol aria-label={`Lessons in ${label}`} className="pb-[calc(var(--row-pad)*0.6)]">
        {lessons.map((lesson) => (
          <LessonRow key={lesson.id} unit={unit} lesson={lesson} status={statuses.get(lesson.id) ?? null} />
        ))}
      </ol>
    </li>
  )
}

/** "Unit test best: 16/20 (80%) · Level 4" from finished timed unit tests on this unit. */
function BestUnitTest({ unit, state }: { unit: Unit; state: ProgressState }) {
  let best: ReturnType<typeof quizResult> = null
  for (const s of state.sessions) {
    if (s.mode !== 'unit-test' || s.finishedAt === null || s.variant === 'untimed' || s.scope?.kind !== 'unit' || s.scope.id !== unit.id) continue
    const r = quizResult(s)
    if (r && (!best || r.pct > best.pct)) best = r
  }
  if (!best) return null
  return (
    <p className="mt-2 flex flex-wrap items-center gap-2 text-body text-muted">
      <span>
        Unit test best:{' '}
        <span className="font-medium text-ink tabular-nums">
          {best.earned}/{best.possible}
        </span>{' '}
        ({best.pct}%)
      </span>
      <OntarioLevelBadge level={best.level} size="sm" />
    </p>
  )
}

/**
 * A lesson under its unit: the number in the label column, then the title (a link whose click area
 * is the whole row) with how much of the video was watched and the best practice score.
 */
function LessonRow({ unit, lesson, status }: { unit: Unit; lesson: Lesson; status: LessonStatus | null }) {
  const parts: string[] = []
  if (lesson.video) parts.push(status?.videoCompleted ? 'Video watched' : status && status.videoPct > 0 ? `Video ${status.videoPct}%` : 'Video not started')
  // a set left part-way shows here too: its answers already count everywhere else on the page
  if (lesson.practice) {
    parts.push(status && status.practiceBest !== null ? `Practice best ${status.practiceBest}%` : status?.practiceStarted ? 'Practice started' : 'No practice yet')
  }

  return (
    <li className="group/lesson relative grid-row-cols min-h-12 items-start py-3">
      <span className="pt-px text-body text-ink tabular-nums">{lessonNumber(unit, lesson)}</span>
      <div className="min-w-0">
        <Link
          to={lessonPath(lesson.id)}
          className="rounded-sm font-medium text-ink underline-offset-[0.15em] after:absolute after:inset-0 after:content-[''] hover:underline"
        >
          {lesson.title}
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
          {status?.videoCompleted ? <CheckIcon size={14} className="shrink-0 text-success" /> : null}
          {parts.join(' · ')}
        </p>
      </div>
      <span aria-hidden="true" className="grid min-h-6 place-items-center text-body text-ink">
        <RowArrow className="group-hover/lesson:-rotate-45" />
      </span>
    </li>
  )
}
