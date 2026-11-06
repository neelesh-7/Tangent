import { useId } from 'react'
import { Link } from 'react-router-dom'
import type { Course, Unit } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { Badge } from '../ui/Badge'
import { cx } from '../ui/cx'
import { ChevronDownIcon, ChevronRightIcon, ClockIcon } from '../ui/Icon'
import { hasSkillActivity, skillStats } from './assessmentInfo'
import { UnitTestCard } from './AssessmentCards'
import { isComingLater, lessonCounts, paths, unitHeading, unitLabel, unitSectionId } from './courseHelpers'
import { LessonRow } from './LessonRow'
import { SkillMastery } from './SkillMastery'

export interface UnitSectionProps {
  course: Course
  unit: Unit
  progress: ProgressState
  /** phones: the unit collapses into an accordion */
  collapsible: boolean
  open: boolean
  onToggle: () => void
  /** lesson holding the learner's Up next step (gets an "Up next" tag) */
  upNextLessonId?: string
}

function unitMeta(unit: Unit): string {
  const c = lessonCounts(unit)
  if (c.total === 0) return 'Coming later'
  if (c.ready === 0) return `${c.total} lessons · videos coming soon`
  // the site only shows recorded lessons, so a unit's count is just its lessons
  if (c.ready === c.total) return `${c.total} ${c.total === 1 ? 'lesson' : 'lessons'}`
  return `${c.total} lessons · ${c.ready} recorded`
}

/** A unit in the course outline: header with mastery, its lessons, then the unit test. */
export function UnitSection({ course, unit, progress, collapsible, open, onToggle, upNextLessonId }: UnitSectionProps) {
  const headingId = useId()
  const panelId = useId()
  const meta = unitMeta(unit)
  const expanded = !collapsible || open
  const hasReady = unit.lessons.some((l) => l.status === 'ready')

  if (isComingLater(unit)) return <ComingLaterUnit course={course} unit={unit} />

  const stats = skillStats(progress, unit)
  const unitLink = (
    <Link
      to={paths.unit(course, unit)}
      className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-ink hover:underline"
    >
      Open {unitLabel(unit)}
      <ChevronRightIcon size={16} />
    </Link>
  )

  return (
    <section
      id={unitSectionId(unit)}
      aria-labelledby={headingId}
      data-unit-id={unit.id}
      className="scroll-mt-[calc(var(--app-header-h)+1rem)] lg:scroll-mt-[calc(var(--app-header-h)+1.5rem)]"
    >
      {collapsible ? (
        <h3 id={headingId} className="font-sans tracking-normal">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={onToggle}
            className={cx(
              'flex w-full items-center gap-3 rounded-card border border-line bg-surface px-4 py-3.5 text-left shadow-card transition-colors',
              open && 'rounded-b-none border-b-transparent shadow-none',
            )}
          >
            <span className="grid h-10 min-w-10 shrink-0 place-items-center rounded-xl bg-brand-50 px-1.5 font-display text-lg font-extrabold text-brand-ink">
              {unit.number}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[1.05rem] font-bold leading-tight text-ink">{unit.title}</span>
              <span className="mt-0.5 block text-xs font-medium text-muted">
                {meta}
                {hasReady && hasSkillActivity(progress, unit) ? ` · ${stats.count} of ${stats.total} Proficient` : ''}
              </span>
            </span>
            <ChevronDownIcon size={20} className={cx('text-muted transition-transform duration-300', open && 'rotate-180')} />
          </button>
        </h3>
      ) : (
        <header className="mb-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_15rem] sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent-ink">{unitLabel(unit)}</p>
            <h3 id={headingId} className="mt-1 text-2xl font-extrabold leading-tight text-ink sm:text-[1.75rem]">
              <Link to={paths.unit(course, unit)} className="rounded-md hover:text-brand-ink">
                {unit.title}
              </Link>
            </h3>
            <p className="mt-2 max-w-2xl text-[0.95rem] leading-relaxed text-muted">{unit.summary}</p>
          </div>
          <div className="text-sm">
            {hasReady ? <SkillMastery progress={progress} scope={unit} size="sm" /> : null}
            <p className="mt-1.5 text-xs text-muted">{meta}</p>
          </div>
        </header>
      )}

      <div
        id={panelId}
        className={cx('grid transition-[grid-template-rows] duration-300 ease-out', expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
      >
        <div className="min-h-0 overflow-hidden" inert={!expanded}>
          {collapsible ? (
            <div className="border-x border-line bg-surface px-4 pb-3 text-sm">
              <p className="leading-relaxed text-muted">{unit.summary}</p>
              {hasReady ? <SkillMastery progress={progress} scope={unit} size="sm" className="mt-3" /> : null}
            </div>
          ) : null}
          <ol
            className={cx(
              'divide-y divide-line overflow-hidden border border-line bg-surface',
              collapsible ? 'border-t-line' : 'rounded-t-card shadow-card',
            )}
          >
            {unit.lessons.map((lesson) => (
              <LessonRow key={lesson.id} course={course} unit={unit} lesson={lesson} progress={progress} headingLevel={4} upNext={lesson.id === upNextLessonId} />
            ))}
          </ol>
          <div className={cx('border border-t-0 border-line bg-surface-2/50 p-3 sm:p-4', collapsible ? 'rounded-b-card' : 'rounded-b-card shadow-card')}>
            <UnitTestCard course={course} unit={unit} progress={progress} variant="row" className="shadow-none" />
            <div className="mt-1 flex justify-end">{unitLink}</div>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Units 6–9: in the outline, nothing recorded or planned in detail yet. */
function ComingLaterUnit({ course, unit }: { course: Course; unit: Unit }) {
  return (
    <section id={unitSectionId(unit)} data-unit-id={unit.id} aria-label={unitHeading(unit)} className="scroll-mt-[calc(var(--app-header-h)+1rem)]">
      <Link
        to={paths.unit(course, unit)}
        className="group flex min-h-16 items-center gap-3 rounded-card border border-dashed border-line-strong bg-surface-2/40 px-4 py-3 transition-colors hover:bg-surface-2"
      >
        <span className="grid h-10 min-w-10 shrink-0 place-items-center rounded-xl bg-surface-2 px-1.5 font-display text-lg font-extrabold text-faint">
          {unit.number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-bold uppercase tracking-[0.12em] text-muted">{unitLabel(unit)}</span>
          <span className="block font-display text-[1.05rem] font-bold leading-tight text-muted group-hover:text-ink">{unit.title}</span>
        </span>
        <Badge tone="outline" icon={<ClockIcon size={12} />}>
          Coming later
        </Badge>
      </Link>
    </section>
  )
}
