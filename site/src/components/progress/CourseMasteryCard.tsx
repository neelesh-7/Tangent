import { useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import { lessonPath } from '../../content'
import type { Course, Lesson, Unit } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import { courseMastery, lessonStatus, quizResult, skillLevel, unitMastery } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { lessonNumber, paths, unitLabel } from '../course/courseHelpers'
import { RowArrow, RowList } from '../ui/Rows'
import { plural } from './format'
import { ArrowRightIcon, CheckIcon } from './icons'
import { MasteryBar } from './MasteryBar'
import { MasterySquares } from './MasterySquares'
import { skillTitle } from './names'
import { OntarioLevelBadge } from './OntarioLevelBadge'
import { buttonClass } from './styles'

/**
 * Overall course mastery, then one row per unit (imdday's lineup: the unit number in the label
 * column, its title, mastery bar and best unit test) with its lessons under it, each a row whose
 * whole area is the lesson link (48 px or more), with the skill squares and the Proficient count.
 */
export function CourseMasteryCard({ course, state }: { course: Course; state: ProgressState }) {
  const titleId = useId()
  const listRef = useRef<HTMLElement>(null)
  const units = course.units.filter((u) => u.lessons.some((l) => l.status === 'ready'))
  const comingSoon = course.units.length - units.length
  const eyebrow = [course.code, course.level].filter(Boolean).join(' · ')
  useStaggerIn(listRef, { deps: [units.length] })

  return (
    <section aria-labelledby={titleId}>
      <div className="grid grid-cols-1 gap-y-2 md:grid-cols-[var(--left-col)_minmax(0,1fr)] md:gap-x-col-gap">
        <p className="text-body text-muted md:pt-[0.35em]">{eyebrow}</p>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <h3 id={titleId} className="min-w-0 text-medium text-ink">
              {course.title}
            </h3>
            <Link to={paths.units()} className={buttonClass('ghost', 'md', '-mr-2.5')}>
              All units
              <ArrowRightIcon size={16} />
            </Link>
          </div>
          <MasteryBar summary={courseMastery(state, course)} label="Course mastery" showLegend className="mt-6 max-w-3xl" />
        </div>
      </div>

      <RowList ref={listRef} as="ul" className="mt-[calc(1.5rem+2vw)]">
        {units.map((unit) => (
          <UnitMastery key={unit.id} unit={unit} state={state} />
        ))}
      </RowList>

      {comingSoon > 0 ? <p className="mt-5 text-body text-muted">{plural(comingSoon, 'more unit')} coming later.</p> : null}
    </section>
  )
}

function UnitMastery({ unit, state }: { unit: Unit; state: ProgressState }) {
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
          <MasteryBar summary={unitMastery(state, unit)} label={`${label}: ${unit.title}`} showLabel={false} size="sm" className="mt-4 max-w-3xl" />
          <BestUnitTest unit={unit} state={state} />
        </div>
        <span aria-hidden="true" />
      </div>
      <ol aria-label={`Lessons in ${label}`} className="pb-[calc(var(--row-pad)*0.6)]">
        {lessons.map((lesson) => (
          <LessonRow key={lesson.id} unit={unit} lesson={lesson} state={state} />
        ))}
      </ol>
    </li>
  )
}

/** "Unit test best: 16/20 · Level 4" from finished timed unit tests on this unit. */
function BestUnitTest({ unit, state }: { unit: Unit; state: ProgressState }) {
  let best: ReturnType<typeof quizResult> = null
  for (const s of state.sessions) {
    if (s.mode !== 'unit-test' || s.finishedAt === null || s.variant === 'untimed' || s.scope?.kind !== 'unit' || s.scope.id !== unit.id) continue
    const r = quizResult(s)
    if (r && (!best || r.pct > best.pct)) best = r
  }
  if (!best) return null
  return (
    <p className="mt-3 flex flex-wrap items-center gap-2 text-body text-muted">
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
 * A lesson under its unit: the number in the label column, the title (a link whose click area is
 * the whole row) with what was watched and practised, then the skill squares and the count. The
 * squares sit above the link so their names still show on hover.
 */
function LessonRow({ unit, lesson, state }: { unit: Unit; lesson: Lesson; state: ProgressState }) {
  const st = lessonStatus(state, lesson)
  const parts: string[] = []
  if (lesson.video) parts.push(st.videoCompleted ? 'Video watched' : st.videoPct > 0 ? `Video ${st.videoPct}%` : 'Video not started')
  // a set left part-way shows here too: its answers already count everywhere else on the page
  if (lesson.practice) parts.push(st.practiceBest !== null ? `Practice best ${st.practiceBest}%` : st.practiceStarted ? 'Practice started' : 'No practice yet')
  const levels = lesson.skills.map((id) => skillLevel(state, id))

  return (
    <li className="group/lesson relative grid-row-cols min-h-12 items-start py-3">
      <span className="pt-px text-body text-ink tabular-nums">{lessonNumber(unit, lesson)}</span>
      <div className="min-w-0 lg:flex lg:items-start lg:justify-between lg:gap-x-8">
        <div className="min-w-0">
          <Link
            to={lessonPath(lesson.id)}
            className="rounded-sm font-medium text-ink underline-offset-[0.15em] after:absolute after:inset-0 after:content-[''] hover:underline"
          >
            {lesson.title}
          </Link>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            {st.videoCompleted ? <CheckIcon size={14} className="shrink-0 text-success" /> : null}
            {parts.join(' · ')}
          </p>
        </div>
        <div className="relative z-10 mt-2.5 flex w-fit flex-wrap items-center gap-x-3 gap-y-1.5 lg:mt-0.5 lg:shrink-0 lg:justify-end">
          <MasterySquares levels={levels} labels={lesson.skills.map(skillTitle)} size="md" />
          <span className="text-sm text-muted tabular-nums">
            <span className="font-medium text-ink">
              {st.proficientOrHigher} of {st.totalSkills}
            </span>{' '}
            {st.totalSkills === 1 ? 'skill' : 'skills'} Proficient or higher
          </span>
        </div>
      </div>
      <span aria-hidden="true" className="grid min-h-6 place-items-center text-body text-ink">
        <RowArrow className="group-hover/lesson:-rotate-45" />
      </span>
    </li>
  )
}
