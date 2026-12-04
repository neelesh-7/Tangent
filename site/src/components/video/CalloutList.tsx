import { useId } from 'react'
import { MathText } from '../math/MathText'
import { Badge, type BadgeTone } from '../ui/Badge'
import { cx } from '../ui/cx'
import { formatClock } from '../ui/format'
import { CALLOUT_LABEL, type PreparedCallout } from './callouts'

export interface CalloutListProps {
  callouts: PreparedCallout[]
  /** keys of the callouts on screen right now (highlighted) */
  activeKeys?: readonly string[]
  onSelect: (callout: PreparedCallout) => void
  className?: string
}

/**
 * The tag before each note: an outline pill, the redesign's tag (R568, owner: buttons and tags are
 * white pills, imdday style), for a key step and a title. A correction keeps the warning tint: its
 * hue means something.
 */
const CALLOUT_TONE: Record<PreparedCallout['kind'], BadgeTone> = {
  correction: 'warning',
  'key-step': 'outline',
  title: 'outline',
}

/**
 * "Notes & corrections" under the video: every on-screen callout in time
 * order, each with a timestamp that jumps the video there.
 */
export function CalloutList({ callouts, activeKeys = [], onSelect, className }: CalloutListProps) {
  const headingId = useId()
  const baseId = useId()
  if (callouts.length === 0) return null
  return (
    <section aria-labelledby={headingId} className={cx('rounded-card border border-line bg-surface', className)}>
      <h2 id={headingId} className="flex items-center gap-2 border-b border-line px-4 py-3 font-sans text-sm font-bold tracking-normal text-ink">
        <NotesIcon />
        Notes &amp; corrections
        <span className="font-medium text-muted">· {callouts.length}</span>
      </h2>
      <ol className="p-1.5">
        {callouts.map((c, i) => {
          const current = activeKeys.includes(c.key)
          const textId = `${baseId}-${i}`
          return (
            <li
              key={c.key}
              className={cx(
                'relative flex items-start gap-3 rounded-xl px-2.5 py-2.5 transition-colors',
                current ? 'bg-brand-50' : 'hover:bg-surface-2',
              )}
            >
              {/* the whole row is the button's hit area (stretched ::after); the text stays readable outside it */}
              <button
                type="button"
                onClick={() => onSelect(c)}
                aria-describedby={textId}
                aria-current={current ? 'true' : undefined}
                className={cx(
                  'mt-px w-12 shrink-0 rounded-md border py-px text-center font-mono text-xs font-semibold tabular-nums',
                  // focus: the outline moves from the button to the row-sized ::after
                  "outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand-500",
                  // a white pill for the current row, an outline one at rest (owner: buttons and tags are white pills)
                  current ? 'border-transparent bg-brand-600 text-on-brand' : 'border-field bg-transparent text-ink',
                )}
              >
                <span className="sr-only">Play from </span>
                {formatClock(c.t)}
              </button>
              <div id={textId} className="min-w-0 flex-1 text-sm leading-relaxed text-ink">
                <Badge tone={CALLOUT_TONE[c.kind]} size="sm" className="mr-2 align-[0.1em]">
                  {CALLOUT_LABEL[c.kind]}
                </Badge>
                <MathText source={c.text} />
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function NotesIcon() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="shrink-0 text-muted">
      <path d="M6 3.5h8.5L19 8v12.5H6Z" />
      <path d="M14 3.5V8h5M9 12.5h6M9 16h4" />
    </svg>
  )
}
