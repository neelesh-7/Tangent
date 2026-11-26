// The quiet weekly streak: shown only once it has been earned, never nags, and can be hidden in Settings.
import { useEffect, useId, useRef, useState } from 'react'
import type { ProgressState } from '../../lib/progress/types'
import { FlameIcon } from './icons'
import { StatCard } from './StatCard'
import { STREAK_RULE, bestLine, thisWeekLine, useVisibleStreak } from './streak'
import { cx } from './styles'

/**
 * The streak among the Progress page's numbers (a dt/dd pair; put it in a <dl>), as one of its
 * columns. Nothing until earned.
 */
export function StreakStat({ state, className }: { state: ProgressState; className?: string }) {
  const st = useVisibleStreak(state)
  if (!st) return null
  return (
    <StatCard
      variant="column"
      label="Weekly streak"
      value={st.weeks}
      unit={st.weeks === 1 ? 'week' : 'weeks'}
      icon={<FlameIcon size={18} />}
      tone={st.weeks > 0 ? 'accent' : 'default'}
      hint={
        <>
          {thisWeekLine(st)}
          <br />
          {bestLine(st)}
        </>
      }
      className={className}
    />
  )
}

/**
 * Small chip for the home page ("3-week streak", marigold flame) with a
 * tap-to-open explanation. Renders nothing until the first counted week, or
 * when hidden in Settings. Never in the header.
 */
export function WeeklyStreakChip({ state, className }: { state: ProgressState; className?: string }) {
  const st = useVisibleStreak(state)
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!st) return null
  const label = st.weeks > 0 ? `${st.weeks}-week streak` : 'Weekly streak'
  return (
    <div ref={rootRef} className={cx('relative inline-block', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={cx(
          'inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors',
          st.weeks > 0 ? 'border-accent-400/60 bg-accent-soft text-ink hover:border-accent-500' : 'border-line bg-surface text-muted hover:text-ink',
        )}
      >
        <FlameIcon size={18} className={st.weeks > 0 ? 'text-accent-ink' : 'text-faint'} />
        {label}
      </button>
      {open ? (
        <div
          id={panelId}
          className="absolute left-0 z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-card border border-line bg-surface p-4 text-sm shadow-pop motion-safe:animate-pop-in"
        >
          <p className="text-ink">{STREAK_RULE}</p>
          <p className="mt-2 font-medium text-ink">{thisWeekLine(st)}</p>
          <p className="mt-0.5 text-muted">{bestLine(st)}</p>
        </div>
      ) : (
        <div id={panelId} hidden />
      )}
    </div>
  )
}
