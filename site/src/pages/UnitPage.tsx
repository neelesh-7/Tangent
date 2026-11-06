import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { UnitTestCard } from '../components/course/AssessmentCards'
import { hasSkillActivity, skillStats } from '../components/course/assessmentInfo'
import { formatClock, lessonNumber, lessonState, paths, questionCount, safeLessonStatus, unitHeading, unitLabel } from '../components/course/courseHelpers'
import { ExtensionBadge } from '../components/course/LessonRow'
import { LessonStatusIcon } from '../components/course/LessonStatusIcon'
import { SkillGrid } from '../components/course/SkillGrid'
import { SkillMastery } from '../components/course/SkillMastery'
import { UpNextCard } from '../components/course/UpNextCard'
import { Container } from '../components/layout/Container'
import { NotFoundView } from '../components/layout/NotFoundView'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { LEVEL_LABEL, LEVEL_SWATCH } from '../components/progress/masteryLevels'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { cx } from '../components/ui/cx'
import { EmptyState } from '../components/ui/EmptyState'
import { ArrowLeftIcon, ArrowRightIcon, ChevronRightIcon, ClockIcon, PencilIcon, PlayIcon, PrinterIcon } from '../components/ui/Icon'
import { VisuallyHidden } from '../components/ui/VisuallyHidden'
import { getCourse, getSkill } from '../content'
import type { Course, Lesson, Unit } from '../content/types'
import { nextStep, type NextStep } from '../lib/nextStep'
import { skillLevel } from '../lib/progress/selectors'
import type { ProgressState } from '../lib/progress/types'
import { useProgress } from '../lib/progress/store'

export default function UnitPage() {
  const { courseSlug = '', unitSlug = '' } = useParams()
  const course = getCourse(courseSlug)
  const unit = course?.units.find((u) => u.slug === unitSlug)
  if (!course || !unit) {
    return <NotFoundView title="We couldn’t find that unit." message="It may have moved, or the link is missing a piece. Every unit is listed on the course page." />
  }
  return <UnitView key={unit.id} course={course} unit={unit} />
}

function UnitView({ course, unit }: { course: Course; unit: Unit }) {
  const progress = useProgress()
  useDocumentTitle(`${unitHeading(unit)} — ${course.title}`)
  const ready = unit.lessons.filter((l) => l.status === 'ready')
  const step = useMemo(() => (ready.length > 0 ? nextStep(progress, course, { unitId: unit.id }) : null), [progress, course, unit.id, ready.length])
  const index = course.units.indexOf(unit)
  const prev = course.units[index - 1]
  const next = course.units[index + 1]
  const first = ready[0]
  // exactly one filled button per page: the Up next card, else "Start" for a new visitor
  const startHere = !step && first ? first : null

  return (
    <Container size="default" className="pb-6 pt-5 sm:pt-8">
      <nav aria-label="Breadcrumb" className="text-sm">
        <ol className="flex flex-wrap items-center gap-1 text-muted">
          <li>
            <Link to={paths.course(course)} className="inline-flex min-h-11 items-center rounded-md font-medium hover:text-ink">
              {course.code ? `${course.code} · ` : ''}
              {course.title}
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRightIcon size={14} />
          </li>
          <li aria-current="page" className="font-semibold text-ink">
            {unitLabel(unit)}
          </li>
        </ol>
      </nav>

      <header className="mt-1 animate-rise">
        <h1 className="text-3xl font-extrabold leading-[1.05] text-ink sm:text-5xl">{unitHeading(unit)}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
          {unit.lessons.length === 0 ? 'The lessons for this unit will be added once their videos are recorded.' : unit.summary}
        </p>
      </header>

      {unit.lessons.length === 0 ? (
        <ComingLater course={course} />
      ) : (
        <>
          {ready.length > 0 ? (
            <section aria-label={`${unitLabel(unit)} skills`} className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
              <SkillMastery progress={progress} scope={unit} />
              {/* the mastery line above is hidden for a new visitor: no gap left in its place */}
              <SkillGrid course={course} progress={progress} units={[unit]} upNext={step} showTitles={false} className={hasSkillActivity(progress, unit) ? 'mt-3' : undefined} />
              {startHere ? (
                <Button to={paths.lesson(course, unit, startHere)} leading={<PlayIcon size={15} />} trailing={<ArrowRightIcon size={18} />} className="mt-4 w-full sm:w-auto">
                  Start with Lesson {lessonNumber(unit, startHere)}
                </Button>
              ) : null}
            </section>
          ) : (
            <p className="mt-6 rounded-card border border-dashed border-line-strong bg-surface-2/40 px-4 py-3 text-sm text-muted">
              No videos in this unit yet. Each lesson opens here as soon as its video is recorded.
            </p>
          )}

          {step ? <UpNextCard step={step} className="mt-4" /> : null}

          <section aria-labelledby="lessons-heading" className="mt-10">
            <h2 id="lessons-heading" className="text-2xl font-extrabold text-ink">
              Lessons
            </h2>
            <ol className="mt-4 space-y-3">
              {unit.lessons.map((lesson) => (
                <LessonCard key={lesson.id} course={course} unit={unit} lesson={lesson} progress={progress} step={step} />
              ))}
            </ol>
          </section>

          {ready.length > 0 ? <SkillChips unit={unit} progress={progress} /> : null}

          <section aria-labelledby="test-heading" className="mt-10">
            <h2 id="test-heading" className="text-2xl font-extrabold text-ink">
              Unit test
            </h2>
            <UnitTestCard course={course} unit={unit} progress={progress} className="mt-4" />
          </section>

          {ready.length > 0 ? <UnitResources unit={unit} /> : null}
        </>
      )}

      <nav aria-label="Other units" className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-3 border-t border-line pt-6 sm:grid-cols-2">
        {prev ? (
          <Link to={paths.unit(course, prev)} className="group flex min-h-16 items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 hover:border-line-strong">
            <ArrowLeftIcon size={18} className="shrink-0 text-muted group-hover:text-ink" />
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-muted">Previous unit</span>
              <span className="block truncate font-semibold text-ink">{unitHeading(prev)}</span>
            </span>
          </Link>
        ) : (
          <span className="hidden sm:block" />
        )}
        {next ? (
          <Link
            to={paths.unit(course, next)}
            className="group flex min-h-16 items-center justify-end gap-3 rounded-card border border-line bg-surface px-4 py-3 text-right hover:border-line-strong"
          >
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-muted">Next unit</span>
              <span className="block truncate font-semibold text-ink">{unitHeading(next)}</span>
            </span>
            <ArrowRightIcon size={18} className="shrink-0 text-muted group-hover:text-ink" />
          </Link>
        ) : null}
      </nav>
    </Container>
  )
}

function LessonCard({ course, unit, lesson, progress, step }: { course: Course; unit: Unit; lesson: Lesson; progress: ProgressState; step: NextStep | null }) {
  const ready = lesson.status === 'ready'
  const status = safeLessonStatus(progress, lesson)
  const state = lessonState(lesson, status)
  const href = paths.lesson(course, unit, lesson)
  const isNext = step?.lessonId === lesson.id
  const practiceQs = questionCount(lesson.practice)
  const num = lessonNumber(unit, lesson)

  return (
    <li
      className={cx(
        'relative overflow-hidden rounded-card border bg-surface',
        ready ? 'border-line shadow-card' : 'border-dashed border-line-strong bg-surface-2/40',
        isNext && 'border-brand-300 dark:border-brand-700',
      )}
    >
      {isNext ? <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-600" /> : null}
      <div className="flex items-start gap-3.5 p-4 sm:p-5">
        <LessonStatusIcon state={state} status={status} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-xs font-semibold text-muted">{num}</span>
            <h3 className={cx('font-sans text-[1.05rem] font-bold leading-snug tracking-normal', ready ? 'text-ink' : 'text-muted')}>
              {ready ? (
                <Link to={href} className="rounded-md hover:text-brand-ink">
                  {lesson.title}
                </Link>
              ) : (
                lesson.title
              )}
            </h3>
            {lesson.extension ? <ExtensionBadge /> : null}
            {ready ? null : (
              <Badge tone="outline" size="sm" icon={<ClockIcon size={11} />}>
                Video coming soon
              </Badge>
            )}
            {isNext ? (
              <Badge tone="brand" size="sm">
                Up next for you
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted">{lesson.summary}</p>
        </div>
      </div>

      {ready ? (
        <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
          <div className="bg-surface p-4 sm:px-5">
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted">Learn</p>
            {lesson.video ? (
              <Link to={href} className="group mt-2 flex min-h-11 items-center gap-3 rounded-lg">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-ink">
                  <PlayIcon size={15} className="ml-0.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink group-hover:text-brand-ink">
                    Video · {formatClock(lesson.video.durationSec)}
                    <VisuallyHidden>: {lesson.title}</VisuallyHidden>
                  </span>
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                    <span className="block h-full rounded-full bg-brand-500" style={{ width: `${status?.videoPct ?? 0}%` }} />
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{status && status.videoPct > 0 ? `${status.videoPct}% watched` : 'Not watched yet'}</span>
                </span>
              </Link>
            ) : (
              <p className="mt-2 text-sm text-muted">Notes only.</p>
            )}
          </div>
          <div className="bg-surface p-4 sm:px-5">
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted">Practice</p>
            {lesson.practice ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-ink">
                    {practiceQs} questions · ~{lesson.practice.targetMinutes} min
                  </p>
                  <p className="text-xs text-muted">{status?.practiceBest != null ? `Best ${Math.round(status.practiceBest)}%` : 'Instant feedback on every question'}</p>
                </div>
                <Button to={paths.practice(lesson.id)} size="sm" variant="secondary" leading={<PencilIcon size={15} />}>
                  Practise<VisuallyHidden>: {lesson.title}</VisuallyHidden>
                </Button>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">Practice coming soon.</p>
            )}
          </div>
        </div>
      ) : null}
    </li>
  )
}

/** "Practise a skill": 4-question practice for any one skill of the unit's recorded lessons, grouped by lesson. */
function SkillChips({ unit, progress }: { unit: Unit; progress: ProgressState }) {
  const stats = skillStats(progress, unit)
  const lessons = unit.lessons.filter((l) => l.status === 'ready' && l.skills.length > 0)
  return (
    <section aria-labelledby="skills-chips-heading" className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="skills-chips-heading" className="text-2xl font-extrabold text-ink">
          Practise a skill
        </h2>
        <p className="text-sm text-muted">
          4 questions each{hasSkillActivity(progress, unit) ? ` · ${stats.count} of ${stats.total} Proficient or higher` : ''}
        </p>
      </div>
      <div className="mt-4 space-y-5">
        {lessons.map((lesson) => (
          <div key={lesson.id}>
            <h3 className="font-sans text-sm font-semibold tracking-normal text-muted">
              <span className="font-mono text-xs">{lessonNumber(unit, lesson)}</span> {lesson.title}
            </h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {lesson.skills.map((id) => {
                const level = skillLevel(progress, id)
                const title = getSkill(id)?.title ?? id
                return (
                  <li key={id} className="max-w-full">
                    <Link
                      to={paths.skillPractice(lesson.id, id)}
                      className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-ink"
                    >
                      <span aria-hidden="true" className={cx('inline-block size-3.5 shrink-0 rounded-[3px]', LEVEL_SWATCH[level])} />
                      <span className="truncate">{title}</span>
                      <VisuallyHidden>({LEVEL_LABEL[level]})</VisuallyHidden>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function UnitResources({ unit }: { unit: Unit }) {
  const items: { label: string; to: string }[] = [
    { label: 'Unit notes package', to: paths.unitPrint(unit.id, 'notes') },
    { label: 'Unit notes package (filled in)', to: paths.unitPrint(unit.id, 'notes-filled') },
    { label: 'Unit workbook', to: paths.unitPrint(unit.id, 'workbook') },
    { label: 'Unit workbook solutions', to: paths.unitPrint(unit.id, 'workbook-solutions') },
  ]
  return (
    <section aria-labelledby="resources-heading" className="mt-10">
      <h2 id="resources-heading" className="text-2xl font-extrabold text-ink">
        Unit resources
      </h2>
      <p className="mt-1 text-sm text-muted">Recorded lessons only. Print, or save as PDF from the print dialog.</p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {items.map((it) => (
          <li key={it.label}>
            <Link to={it.to} className="flex min-h-12 items-center gap-3 rounded-card border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:border-brand-400 hover:text-brand-ink">
              <PrinterIcon size={18} className="shrink-0 text-muted" />
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ComingLater({ course }: { course: Course }) {
  return (
    <EmptyState
      className="mt-8"
      icon={<ClockIcon size={24} />}
      title="Coming later"
      actions={
        <Button to={paths.course(course)} variant="secondary">
          Back to the course
        </Button>
      }
    >
      This unit is part of the course outline. Its lessons, practice and unit test appear here once the videos are recorded.
    </EmptyState>
  )
}
