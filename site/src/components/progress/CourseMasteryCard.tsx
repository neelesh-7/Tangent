import { useId } from 'react'
import { Link } from 'react-router-dom'
import { lessonPath } from '../../content'
import type { Course, Lesson, Unit } from '../../content/types'
import { paths } from '../course/courseHelpers'
import { courseMastery, lessonStatus, quizResult, skillLevel, unitMastery } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { plural } from './format'
import { ArrowRightIcon, CheckIcon } from './icons'
import { MasteryBar } from './MasteryBar'
import { MasterySquares } from './MasterySquares'
import { numberedLessonTitle, skillTitle } from './names'
import { OntarioLevelBadge } from './OntarioLevelBadge'
import { cardClass, cx } from './styles'

/** Overall course mastery with a per-unit breakdown (and best unit test) and per-lesson skill squares. */
export function CourseMasteryCard({ course, state }: { course: Course; state: ProgressState }) {
  const titleId = useId()
  const units = course.units.filter((u) => u.lessons.some((l) => l.status === 'ready'))
  const comingSoon = course.units.length - units.length

  return (
    <section aria-labelledby={titleId} className={cx(cardClass, 'p-5 sm:p-6')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">{[course.code, course.level].filter(Boolean).join(' · ')}</p>
          <h3 id={titleId} className="mt-1 text-2xl font-semibold text-ink">
            {course.title}
          </h3>
        </div>
        <Link
          to={paths.units()}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-brand-ink hover:bg-brand-50"
        >
          All units
          <ArrowRightIcon size={16} />
        </Link>
      </div>

      <MasteryBar summary={courseMastery(state, course)} label="Course mastery" showLegend className="mt-5" />

      <ul className="mt-7 space-y-6">
        {units.map((unit) => (
          <li key={unit.id}>
            <MasteryBar summary={unitMastery(state, unit)} label={`Unit ${unit.number}: ${unit.title}`} size="sm" />
            <BestUnitTest unit={unit} state={state} />
            <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
              {unit.lessons
                .filter((l) => l.status === 'ready')
                .map((lesson) => (
                  <LessonRow key={lesson.id} lesson={lesson} state={state} />
                ))}
            </ul>
          </li>
        ))}
      </ul>

      {comingSoon > 0 ? <p className="mt-5 text-sm text-muted">{plural(comingSoon, 'more unit')} coming later.</p> : null}
    </section>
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
    <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
      <span>
        Unit test best: <span className="font-semibold text-ink tabular-nums">{best.earned}/{best.possible}</span> ({best.pct}%)
      </span>
      <OntarioLevelBadge level={best.level} size="sm" />
    </p>
  )
}

function LessonRow({ lesson, state }: { lesson: Lesson; state: ProgressState }) {
  const st = lessonStatus(state, lesson)
  const parts: string[] = []
  if (lesson.video) parts.push(st.videoCompleted ? 'Video watched' : st.videoPct > 0 ? `Video ${st.videoPct}%` : 'Video not started')
  if (lesson.practice) parts.push(st.practiceBest !== null ? `Practice best ${st.practiceBest}%` : 'No practice yet')
  const levels = lesson.skills.map((id) => skillLevel(state, id))

  return (
    <li className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <Link to={lessonPath(lesson.id)} className="font-semibold text-ink underline-offset-2 hover:text-brand-ink hover:underline">
          {numberedLessonTitle(lesson.id)}
        </Link>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          {st.videoCompleted ? <CheckIcon size={14} className="text-success" /> : null}
          {parts.join(' · ')}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:flex-nowrap">
        <MasterySquares levels={levels} labels={lesson.skills.map(skillTitle)} size="md" />
        <span className="text-xs whitespace-nowrap text-muted tabular-nums sm:text-right">
          <span className="font-semibold text-ink">
            {st.proficientOrHigher} of {st.totalSkills}
          </span>{' '}
          {st.totalSkills === 1 ? 'skill' : 'skills'} Proficient or higher
        </span>
      </div>
    </li>
  )
}
