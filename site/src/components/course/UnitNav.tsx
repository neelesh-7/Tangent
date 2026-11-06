import { useEffect, useRef, type MouseEvent } from 'react'
import type { Course, Unit } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { cx } from '../ui/cx'
import { hasSkillActivity, skillStats } from './assessmentInfo'
import { isComingLater, lessonCounts, unitSectionId } from './courseHelpers'

interface UnitNavProps {
  course: Course
  progress: ProgressState
  activeUnitId: string | null
  onSelect: (unit: Unit) => void
}

/** In-page jump: keep the #hash link (copyable, works without JS) but scroll smoothly ourselves. */
const jump = (unit: Unit, onSelect: (u: Unit) => void) => (e: MouseEvent<HTMLAnchorElement>) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
  e.preventDefault()
  onSelect(unit)
}

/** Desktop: sticky list of the course's units, highlighting the one in view. Each entry jumps to its section. */
export function UnitSidebar({ course, progress, activeUnitId, onSelect }: UnitNavProps) {
  return (
    <nav
      aria-label="Units on this page"
      className="no-scrollbar sticky top-[calc(var(--app-header-h)+1.5rem)] max-h-[calc(100dvh-var(--app-header-h)-3rem)] overflow-y-auto overscroll-contain pb-2"
    >
      <p className="px-3 text-xs font-bold uppercase tracking-[0.12em] text-muted">Units</p>
      <ol className="mt-2 space-y-0.5">
        {course.units.map((unit) => {
          const active = unit.id === activeUnitId
          const counts = lessonCounts(unit)
          const stats = skillStats(progress, unit)
          const later = isComingLater(unit)
          return (
            <li key={unit.id}>
              <a
                href={`#${unitSectionId(unit)}`}
                aria-current={active ? 'location' : undefined}
                onClick={jump(unit, onSelect)}
                className={cx(
                  'group relative flex items-start gap-3 rounded-xl px-3 py-2 transition-colors',
                  active ? 'bg-surface shadow-card ring-1 ring-line' : 'hover:bg-surface-2',
                )}
              >
                <span
                  className={cx(
                    'mt-0.5 grid h-7 min-w-7 shrink-0 place-items-center rounded-lg px-1 font-display text-sm font-extrabold transition-colors',
                    active ? 'bg-brand-600 text-on-brand' : 'bg-surface-2 text-muted group-hover:text-ink',
                  )}
                >
                  {unit.number}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block text-sm font-semibold leading-snug', active ? 'text-ink' : 'text-muted group-hover:text-ink')}>
                    {unit.title}
                  </span>
                  {counts.ready > 0 && !hasSkillActivity(progress, unit) ? (
                    <span className="mt-0.5 block text-[0.7rem] font-medium text-faint">
                      {counts.ready} of {counts.total} {counts.total === 1 ? 'lesson' : 'lessons'} recorded
                    </span>
                  ) : counts.ready > 0 ? (
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="h-1 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
                        <span className="block h-full rounded-full bg-brand-500 transition-[width] duration-500" style={{ width: `${stats.pct}%` }} />
                      </span>
                      <span className="w-10 text-right text-[0.7rem] font-semibold tabular-nums text-muted">
                        {stats.pct}%<span className="sr-only"> of skills Proficient or higher</span>
                      </span>
                    </span>
                  ) : (
                    <span className="mt-0.5 block text-[0.7rem] font-medium text-faint">{later ? 'Coming later' : 'Videos coming soon'}</span>
                  )}
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** Phones: horizontally scrolling unit chips (in-page jumps). */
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
      aria-label="Units on this page"
      className={cx('sticky top-(--app-header-h) z-30 -mx-4 border-b border-line bg-canvas/90 backdrop-blur-lg sm:-mx-6', className)}
    >
      <ol ref={scrollerRef} className="no-scrollbar flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-2.5 sm:scroll-px-6 sm:px-6">
        {course.units.map((unit) => {
          const active = unit.id === activeUnitId
          return (
            <li key={unit.id} className="snap-start">
              <a
                href={`#${unitSectionId(unit)}`}
                aria-current={active ? 'location' : undefined}
                onClick={jump(unit, onSelect)}
                className={cx(
                  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border pl-1.5 pr-3.5 text-sm font-semibold transition-colors',
                  active ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-line bg-surface text-ink',
                )}
              >
                <span
                  className={cx(
                    'grid h-7 min-w-7 place-items-center rounded-full px-1 font-display text-xs font-extrabold',
                    active ? 'bg-white/20' : 'bg-surface-2 text-muted',
                  )}
                >
                  {unit.number}
                </span>
                {unit.title}
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
