/**
 * The lesson transcript, built from the video's captions: sentences with
 * their start time, the line being spoken highlighted, click a line to jump
 * there, and a search box that filters the lines.
 *
 * "Follow video" keeps the current line in view by scrolling this panel only
 * (never the page). It steps aside for 5 s whenever the learner scrolls the
 * panel themselves.
 */
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { cx } from '../ui/cx'
import { formatClock } from '../ui/format'
import { SearchIcon, XIcon } from '../ui/Icon'
import { usePrefersReducedMotion } from '../ui/useMediaQuery'
import { usePlaybackSelector, type PlaybackTime } from './playbackTime'
import { matchRanges, rowIndexAt, type TranscriptRow } from './vtt'

export const FOLLOW_PAUSE_MS = 5000

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])

export interface TranscriptProps {
  rows: readonly TranscriptRow[]
  time: PlaybackTime | null
  /** jump the video to a time and play */
  onSeek: (t: number) => void
  /** false while the panel is hidden (another tab is open) */
  active?: boolean
}

function highlight(text: string, ranges: readonly [number, number][]): ReactNode {
  if (ranges.length === 0) return text
  const out: ReactNode[] = []
  let from = 0
  ranges.forEach(([a, b], i) => {
    if (a > from) out.push(text.slice(from, a))
    out.push(
      <mark key={i} className="search-hit">
        {text.slice(a, b)}
      </mark>,
    )
    from = b
  })
  if (from < text.length) out.push(text.slice(from))
  return out
}

export const Transcript = memo(function Transcript({ rows, time, onSeek, active = true }: TranscriptProps) {
  const [query, setQuery] = useState('')
  const [follow, setFollow] = useState(true)
  const [paused, setPaused] = useState(false)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const rowRefs = useRef(new Map<number, HTMLLIElement>())
  const pauseTimer = useRef<number | undefined>(undefined)
  const reduced = usePrefersReducedMotion()
  const searchId = useId()
  const countId = useId()

  const pick = useCallback((sec: number) => rowIndexAt(rows, sec), [rows])
  const current = usePlaybackSelector(time, pick)

  const q = query.trim()
  const visible = useMemo(() => {
    const all = rows.map((r, i) => ({ r, i, ranges: [] as [number, number][] }))
    if (!q) return all
    return all.map((x) => ({ ...x, ranges: matchRanges(x.r.text, q) })).filter((x) => x.ranges.length > 0)
  }, [rows, q])

  useEffect(() => () => window.clearTimeout(pauseTimer.current), [])

  /** The learner scrolled the panel: stop following for a few seconds. */
  const userScrolled = useCallback(() => {
    setPaused(true)
    window.clearTimeout(pauseTimer.current)
    pauseTimer.current = window.setTimeout(() => setPaused(false), FOLLOW_PAUSE_MS)
  }, [])

  // Keep the spoken line in view: scroll the panel, never the page.
  useEffect(() => {
    if (!active || !follow || paused || q || current < 0) return
    const scroller = scrollerRef.current
    const el = rowRefs.current.get(current)
    if (!scroller || !el) return
    const top = el.offsetTop - scroller.clientHeight * 0.3
    const within = el.offsetTop >= scroller.scrollTop + 8 && el.offsetTop + el.offsetHeight <= scroller.scrollTop + scroller.clientHeight - 8
    if (within && el.offsetTop - scroller.scrollTop < scroller.clientHeight * 0.6) return
    scroller.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' })
  }, [current, active, follow, paused, q, reduced])

  return (
    <section aria-label="Transcript" className="overflow-hidden rounded-card border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-2.5">
        <div className="relative min-w-0 flex-1 basis-48">
          <label htmlFor={searchId} className="sr-only">
            Search the transcript
          </label>
          <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.preventDefault()
                setQuery('')
              }
            }}
            placeholder="Search the transcript"
            aria-describedby={q ? countId : undefined}
            autoComplete="off"
            spellCheck={false}
            className="h-11 w-full rounded-xl border border-field bg-surface pl-9 pr-10 text-base text-ink placeholder:text-faint focus:border-brand-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
            >
              <XIcon size={16} />
              <span className="sr-only">Clear the search</span>
            </button>
          ) : null}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={follow}
          onClick={() => {
            setFollow((f) => !f)
            setPaused(false)
          }}
          className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-ink hover:bg-surface-2"
        >
          <span
            aria-hidden="true"
            className={cx('relative h-5 w-9 rounded-full transition-colors', follow ? 'bg-brand-600 dark:bg-brand-400' : 'bg-line-strong')}
          >
            <span className={cx('absolute top-0.5 size-4 rounded-full bg-surface shadow transition-[left]', follow ? 'left-[1.125rem]' : 'left-0.5')} />
          </span>
          Follow video
        </button>
      </div>

      <p id={countId} aria-live="polite" className={cx('px-3.5 text-xs text-muted', q || (follow && paused) ? 'py-2' : 'sr-only')}>
        {q
          ? visible.length === 0
            ? `No lines match “${q}”.`
            : `${visible.length} ${visible.length === 1 ? 'line matches' : 'lines match'} “${q}”. Pick one to play from there.`
          : follow && paused
            ? 'Following paused while you scroll.'
            : ''}
      </p>

      <div
        ref={scrollerRef}
        className="relative h-80 overflow-y-auto overscroll-contain px-1.5 pb-2 lg:h-[420px]"
        onWheel={userScrolled}
        onTouchMove={userScrolled}
        onPointerDown={(e) => {
          // a press on the scrollbar itself (not on a line)
          if (e.target === e.currentTarget) userScrolled()
        }}
        onKeyDown={(e) => {
          if (SCROLL_KEYS.has(e.key)) userScrolled()
        }}
      >
        <ol className="pt-1.5">
          {visible.map(({ r, i, ranges }) => {
            const on = i === current
            return (
              <li
                key={i}
                ref={(el) => {
                  if (el) rowRefs.current.set(i, el)
                  else rowRefs.current.delete(i)
                }}
              >
                <button
                  type="button"
                  onClick={() => onSeek(r.t)}
                  aria-current={on ? 'true' : undefined}
                  className={cx(
                    'flex w-full gap-3 rounded-lg border-l-[3px] px-2.5 py-2 text-left text-[0.95rem] leading-relaxed transition-colors',
                    on ? 'border-brand-600 bg-brand-50 text-ink' : 'border-transparent text-ink/85 hover:bg-surface-2 hover:text-ink',
                  )}
                >
                  <span className={cx('w-10 shrink-0 pt-[0.2rem] font-mono text-xs font-semibold tabular-nums', on ? 'text-brand-ink' : 'text-muted')}>
                    <span className="sr-only">Play from </span>
                    {formatClock(r.t)}
                  </span>
                  <span className="min-w-0 flex-1">{highlight(r.text, ranges)}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
})

/** Placeholder rows while the captions load. */
export function TranscriptSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the transcript" className="space-y-3 rounded-card border border-line bg-surface p-4">
      {[92, 78, 85, 64, 88, 70].map((w, i) => (
        <div key={i} className="flex gap-3">
          <span className="skeleton-shimmer h-4 w-10 rounded" />
          <span className="skeleton-shimmer h-4 rounded" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  )
}
