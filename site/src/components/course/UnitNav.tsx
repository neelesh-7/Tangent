import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { Course, Unit } from '../../content/types'
import { unitMastery } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { cx } from '../ui/cx'
import { lessonCounts, paths } from './courseHelpers'

interface UnitNavProps {
  course: Course
  progress: ProgressState
  activeUnitId: string | null
  onSelect: (unit: Unit) => void
}

/** Desktop: sticky list of units with mastery, highlighting the one in view. */
export function UnitSidebar({ course, progress, activeUnitId, onSelect }: UnitNavProps) {
  return (
    <nav aria-label="Course units" className="sticky top-[calc(var(--app-header-h)+1.5rem)]">
      <p className="px-3 text-xs font-bold uppercase tracking-[0.12em] text-muted">Units</p>
      <ol className="mt-2 space-y-0.5">
        {course.units.map((unit) => {
          const active = unit.id === activeUnitId
          const pct = Math.round(unitMastery(progress, unit).pct)
          const counts = lessonCounts(unit)
          return (
            <li key={unit.id}>
              <Link
                to={paths.unit(course, unit)}
                replace
                preventScrollReset
                aria-current={active ? 'location' : undefined}
                onClick={() => onSelect(unit)}
                className={cx(
                  'group relative flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors',
                  active ? 'bg-surface shadow-card ring-1 ring-line' : 'hover:bg-surface-2',
                )}
              >
                <span
                  className={cx(
                    'mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg font-display text-sm font-extrabold transition-colors',
                    active ? 'bg-brand-600 text-on-brand' : 'bg-surface-2 text-muted group-hover:text-ink',
                  )}
                >
                  {unit.number}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block text-sm font-semibold leading-snug', active ? 'text-ink' : 'text-muted group-hover:text-ink')}>
                    {unit.title}
                  </span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
                      <span className="block h-full rounded-full bg-brand-500 transition-[width] duration-500" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="w-14 text-right text-[0.7rem] font-semibold tabular-nums text-muted">
                      {counts.ready === 0 ? 'Soon' : `${pct}%`}
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** Phones: horizontally scrolling unit chips under the header. */
export function UnitChips({ course, activeUnitId, onSelect, className }: Omit<UnitNavProps, 'progress'> & { className?: string }) {
  const scrollerRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const scroller = scrollerRef.current
    const active = scroller?.querySelector<HTMLElement>('[aria-current]')?.parentElement
    if (!scroller || !active) return
    // scroll only the chip row (scrollIntoView would also move the page)
    const left = active.offsetLeft - (scroller.clientWidth - active.offsetWidth) / 2
    scroller.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  }, [activeUnitId])

  return (
    <nav
      aria-label="Course units"
      className={cx('sticky top-(--app-header-h) z-30 -mx-4 border-b border-line bg-canvas/90 backdrop-blur-lg sm:-mx-6', className)}
    >
      <ol ref={scrollerRef} className="no-scrollbar flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-2.5 sm:scroll-px-6 sm:px-6">
        {course.units.map((unit) => {
          const active = unit.id === activeUnitId
          return (
            <li key={unit.id} className="snap-start">
              <Link
                to={paths.unit(course, unit)}
                replace
                preventScrollReset
                aria-current={active ? 'location' : undefined}
                onClick={() => onSelect(unit)}
                className={cx(
                  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border pl-1.5 pr-3.5 text-sm font-semibold transition-colors',
                  active ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-line bg-surface text-ink',
                )}
              >
                <span
                  className={cx(
                    'grid size-7 place-items-center rounded-full font-display text-xs font-extrabold',
                    active ? 'bg-white/20' : 'bg-surface-2 text-muted',
                  )}
                >
                  {unit.number}
                </span>
                {unit.title}
              </Link>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
