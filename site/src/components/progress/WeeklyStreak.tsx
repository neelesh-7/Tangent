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
 * The streak's look: an outline tag like the outline Badge (docs/REDESIGN.md section 3: no
 * grey-filled pills), as tall as the white review pill beside it on the home page. White text and a
 * form-field border (3:1 on the page and both panels in both themes; over the ring's covers the
 * white text carries it, as on the outline "Coming soon" label). No hover look: it is a tag that
 * opens an explanation, not a link, so only the keyboard focus ring shows.
 */
const STREAK_TAG_CLASS = cx(
  'inline-flex min-h-11 items-center gap-2 rounded-full border border-field bg-transparent px-4 py-1.5 text-sm font-medium whitespace-nowrap text-ink',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 focus-visible:ring-2 focus-visible:ring-canvas',
)

/**
 * The home page's streak ("3-week streak" with a flame), with a tap-to-open explanation. Renders
 * nothing until the first counted week, or when hidden in Settings. Never in the header.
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
        className={STREAK_TAG_CLASS}
      >
        <FlameIcon size={16} className="shrink-0" />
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
