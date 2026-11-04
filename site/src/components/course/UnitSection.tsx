import { useId } from 'react'
import type { Course, Unit } from '../../content/types'
import { unitMastery } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { MasteryBar } from '../progress/MasteryBar'
import { cx } from '../ui/cx'
import { ChevronDownIcon } from '../ui/Icon'
import { lessonCounts, unitSectionId } from './courseHelpers'
import { LessonRow } from './LessonRow'

export interface UnitSectionProps {
  course: Course
  unit: Unit
  progress: ProgressState
  /** phones: the unit collapses into an accordion */
  collapsible: boolean
  open: boolean
  onToggle: () => void
}

/** A unit in the course outline: header with mastery, then its lessons. */
export function UnitSection({ course, unit, progress, collapsible, open, onToggle }: UnitSectionProps) {
  const headingId = useId()
  const panelId = useId()
  const counts = lessonCounts(unit)
  const summary = unitMastery(progress, unit)
  const expanded = !collapsible || open
  const meta = `${counts.total} lessons${counts.ready < counts.total ? ` · ${counts.ready === 0 ? 'coming soon' : `${counts.ready} ready`}` : ''}`

  return (
    <section
      id={unitSectionId(unit)}
      aria-labelledby={headingId}
      data-unit-id={unit.id}
      className="scroll-mt-[calc(var(--app-header-h)+4.25rem)] lg:scroll-mt-[calc(var(--app-header-h)+1.5rem)]"
    >
      {collapsible ? (
        <h2 id={headingId} className="font-sans tracking-normal">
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
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 font-display text-lg font-extrabold text-brand-ink">
              {unit.number}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[1.05rem] font-bold leading-tight text-ink">{unit.title}</span>
              <span className="mt-0.5 block text-xs font-medium text-muted">
                {meta} · {Math.round(summary.pct)}% mastered
              </span>
            </span>
            <ChevronDownIcon size={20} className={cx('text-muted transition-transform duration-300', open && 'rotate-180')} />
          </button>
        </h2>
      ) : (
        <header className="mb-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent-ink">Unit {unit.number}</p>
            <h2 id={headingId} className="mt-1 text-2xl font-extrabold leading-tight text-ink sm:text-[1.75rem]">
              {unit.title}
            </h2>
            <p className="mt-2 max-w-2xl text-[0.95rem] leading-relaxed text-muted">{unit.summary}</p>
          </div>
          <div className="text-sm">
            <MasteryBar summary={summary} label={`Unit ${unit.number} mastery`} />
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
              <div className="mt-3">
                <MasteryBar summary={summary} label={`Unit ${unit.number} mastery`} />
              </div>
            </div>
          ) : null}
          <ol
            className={cx(
              'divide-y divide-line overflow-hidden border border-line bg-surface',
              collapsible ? 'rounded-b-card border-t-line' : 'rounded-card shadow-card',
            )}
          >
            {unit.lessons.map((lesson) => (
              <LessonRow key={lesson.id} course={course} unit={unit} lesson={lesson} progress={progress} />
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
