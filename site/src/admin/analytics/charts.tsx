/**
 * Hand-drawn charts for the analytics page (no chart library): a line chart with a crosshair
 * tooltip, a sparkline, bars, a funnel, a histogram (columns), a reach curve, a mastery spread and
 * stat tiles. Colours come from the site's tokens, so dark mode follows; marks carry colour and
 * text stays in ink tokens. Every chart has a "Show as table" with the same numbers.
 *
 * Series marks (chartTones.ts; docs/REDESIGN.md section 6, rechecked on the redesign's surfaces by
 * admin/contrast.test.ts: 3:1 or more against the panel, the muted panel under a bar and the page,
 * in both themes): the first series is white (brand-600), solid; the second is accent-500 (near
 * black on grey, a light grey on graphite) and dashed, with a diamond for its point, so the two
 * differ by line and shape as well as by colour.
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { StatCard } from '../../components/progress/StatCard'
import { ATTEMPTED_STRIPES, LEVEL_FILL, LEVEL_LABEL } from '../../components/progress/masteryLevels'
import { cx } from '../../components/ui/cx'
import type { MasteryLevel } from '../../lib/progress/types'
import {
  EMPTY,
  TICK_FONT,
  allHidden,
  areaPath,
  fitTicks,
  fmtCount,
  hoverIndex,
  linePath,
  linePoints,
  nearestIndex,
  niceScale,
  tickAlign,
  tipLeft,
  type HoverPoint,
} from './chartMath'
import { summaryClass } from '../parts'
import { TONES } from './chartTones'

/** A series' swatch for a legend or the tooltip: a short stroke in its colour and its dash. */
function Swatch({ tone, width = 18 }: { tone: number; width?: number }) {
  const t = TONES[tone % TONES.length]
  return (
    <svg aria-hidden="true" width={width} height={4} viewBox={`0 0 ${width} 4`} className="shrink-0 overflow-visible">
      <line x1={0} x2={width} y1={2} y2={2} className={t.stroke} strokeWidth={2} strokeDasharray={t.dash === undefined ? undefined : '4 3'} />
    </svg>
  )
}

/** The words for a hidden cell (a spread built from fewer than 5). */
export const HIDDEN = 'Hidden'
export const HIDDEN_NOTE = 'A spread is hidden when any group in it has fewer than 5.'

// ---------------------------------------------------------------------------
// Frames
// ---------------------------------------------------------------------------

/** A heading row across the whole table (e.g. a lesson above its skills). */
export interface GroupRow {
  group: ReactNode
}

export interface TableData {
  head: string[]
  rows: (ReactNode[] | GroupRow)[]
}

const isGroup = (row: ReactNode[] | GroupRow): row is GroupRow => !Array.isArray(row)

export function DataTable({ head, rows, className }: TableData & { className?: string }) {
  return (
    // -mx-1 px-1: 4 px of room inside the scroll box on each side, so the focus outline (2 px wide,
    // 2 px out) of a link in the first column, which has no left padding, is not clipped (as JobsList)
    <div className={cx('-mx-1 overflow-x-auto px-1', className)}>
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line text-sm text-muted">
            {head.map((h, i) => (
              <th key={i} scope="col" className={cx('px-2 py-1.5 font-medium first:pl-0', i > 0 && 'text-right')}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) =>
            isGroup(row) ? (
              <tr key={r} className="border-b border-line">
                <th scope="colgroup" colSpan={head.length} className="px-0 pt-5 pb-2 text-sm font-medium text-ink">
                  {row.group}
                </th>
              </tr>
            ) : (
              <tr key={r} className="border-b border-line last:border-b-0">
                {row.map((cell, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className="px-2 py-2 pl-0 font-medium text-ink">
                      {cell}
                    </th>
                  ) : (
                    <td key={i} className="px-2 py-2 text-right tabular-nums text-muted">
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  )
}

/** "Show as table" under a chart. */
export function TableDetails(props: TableData) {
  return (
    <details className="mt-2 text-sm">
      <summary className={summaryClass}>Show as table</summary>
      <DataTable {...props} className="mt-2" />
    </details>
  )
}

/** A titled chart block inside a panel. */
export function ChartBlock({ title, note, children, className }: { title: ReactNode; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cx('min-w-0', className)}>
      <h3 className="text-body font-medium text-ink">{title}</h3>
      {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
      <div className="mt-4">{children}</div>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-line bg-surface-2 px-3 py-4 text-center text-sm text-muted">{children}</p>
}

// ---------------------------------------------------------------------------
// Stat tiles
// ---------------------------------------------------------------------------

/** One tile a row on the narrowest phones (the dashboard's icon rail takes 4rem of them), then 2, 3, 4. */
export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cx('grid grid-cols-1 gap-3 min-[22rem]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4', className)}>{children}</dl>
}

/** One headline number (StatCard), with an optional comparison line. */
export function StatTile({ label, value, hint, unit }: { label: string; value: ReactNode; hint?: ReactNode; unit?: string }) {
  return <StatCard label={label} value={value} hint={hint} unit={unit} />
}

// ---------------------------------------------------------------------------
// Line chart (time series and curves)
// ---------------------------------------------------------------------------

export interface LineSeries {
  label: string
  values: readonly number[]
}

const W = 1000
const H = 300

/**
 * An element's layout width and font size in px, kept current by a ResizeObserver; null until it is
 * measured (always on the server). Measured as the element mounts, so the first paint already uses it.
 */
function useMeasure<T extends HTMLElement>(): [(el: T | null) => (() => void) | undefined, { width: number; font: number } | null] {
  const [box, setBox] = useState<{ width: number; font: number } | null>(null)
  const ref = useCallback((el: T | null) => {
    if (!el) return undefined
    const measure = () => {
      // fractional, not offsetWidth's whole px, so a tooltip placed from it can't end half a px past the edge
      const width = el.getBoundingClientRect().width
      const font = Number.parseFloat(getComputedStyle(el).fontSize) || TICK_FONT
      setBox((b) => (b && b.width === width && b.font === font ? b : { width, font }))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, box]
}

export interface LineChartProps {
  /** one per point, shown on the axis and in the tooltip */
  labels: readonly string[]
  series: readonly LineSeries[]
  format?: (v: number, i: number) => string
  axisFormat?: (v: number) => string
  top?: number
  height?: number
  ariaLabel: string
  table?: boolean
}

/**
 * Lines over evenly spaced points. A crosshair follows the pointer (or the arrow keys once focused)
 * and one tooltip lists every series at that point. `top` fixes the axis top (1 for shares).
 *
 * The point under the pointer is kept with the number of points it was picked from, so when the
 * data gets shorter (a shorter range, a slower report arriving) an old point is dropped, never read
 * past the end.
 */
export function LineChart(props: LineChartProps) {
  const [hover, setHover] = useState<HoverPoint | null>(null)
  const n = props.labels.length
  return <LinePlot {...props} hover={hoverIndex(hover, n)} onHover={(i) => setHover(i === null ? null : { i, n })} />
}

/**
 * The drawing of a LineChart at one hover point (`hover` from hoverIndex; any other index is
 * ignored, so a stale one can't break the page). Exported for tests.
 */
export function LinePlot({
  labels,
  series,
  format = fmtCount,
  axisFormat,
  top,
  height = 180,
  ariaLabel,
  table = true,
  hover: rawHover,
  onHover,
}: LineChartProps & { hover: number | null; onHover: (i: number | null) => void }) {
  const n = labels.length
  const hover = rawHover !== null && Number.isInteger(rawHover) && rawHover >= 0 && rawHover < n ? rawHover : null
  const max = Math.max(0, ...series.flatMap((s) => s.values))
  const scale = top !== undefined ? { top, values: [0, top / 4, top / 2, (3 * top) / 4, top] } : niceScale(max)
  const axis = axisFormat ?? ((v: number) => fmtCount(v))
  // The label row is exactly as wide as the plot: its measured width picks the axis labels (so
  // they fit this chart, one column or two, not the screen) and keeps the tooltip inside the plot.
  const [rowRef, row] = useMeasure<HTMLDivElement>()
  const ticks = useMemo(() => fitTicks(labels, row?.width ?? null, { font: row?.font }), [labels, row])
  const pts = series.map((s) => linePoints(s.values, scale.top, W, H))
  const pos = (i: number) => (n <= 1 ? 50 : (i / (n - 1)) * 100)

  // The tooltip's width follows its text (two series are wider), so it is measured whenever what
  // it shows or the plot width (row, which caps it) changes; layout effects run before paint, so
  // it never shows at a stale place.
  const tipRef = useRef<HTMLDivElement>(null)
  const [tipW, setTipW] = useState<number | null>(null)
  useLayoutEffect(() => {
    // w-max keeps this width the same wherever the tooltip sits, so one measure places it; the
    // updater skips a re-render when the width is unchanged
    const w = tipRef.current?.getBoundingClientRect().width
    if (w !== undefined) setTipW((p) => (p === w ? p : w))
  }, [hover, labels, series, format, row])
  const tipAt = hover !== null && row !== null && tipW !== null ? tipLeft((pos(hover) / 100) * row.width, tipW, row.width) : null

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onHover(nearestIndex(((e.clientX - r.left) / Math.max(1, r.width)) * W, W, n))
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      onHover(Math.max(0, Math.min(n - 1, (hover ?? n - 1) + (e.key === 'ArrowLeft' ? -1 : 1))))
    } else if (e.key === 'Escape') onHover(null)
  }

  if (n === 0) return <Empty>Nothing to show for these days.</Empty>
  return (
    <div>
      {series.length > 1 ? (
        <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          {series.map((s, i) => (
            <li key={s.label} className="flex items-center gap-2">
              <Swatch tone={i} />
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex gap-2">
        <div className="relative w-10 shrink-0 text-right text-[0.7rem] tabular-nums text-faint" style={{ height }} aria-hidden="true">
          {scale.values.map((v) => (
            <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - v / scale.top) * 100}%` }}>
              {axis(v)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="img"
            aria-label={ariaLabel}
            tabIndex={0}
            className="relative rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-brand-500"
            style={{ height }}
            onPointerMove={onMove}
            onPointerLeave={() => onHover(null)}
            onFocus={() => onHover(hover ?? n - 1)}
            onBlur={() => onHover(null)}
            onKeyDown={onKey}
          >
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
              {scale.values.map((v) => (
                <line
                  key={v}
                  x1={0}
                  x2={W}
                  y1={H - (v / scale.top) * H}
                  y2={H - (v / scale.top) * H}
                  className="stroke-line"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {series.length === 1 && n > 1 ? <path d={areaPath(pts[0], H)} className={TONES[0].fill} /> : null}
              {pts.map((p, i) => (
                <path
                  key={series[i].label}
                  d={linePath(p)}
                  fill="none"
                  className={TONES[i % TONES.length].stroke}
                  strokeDasharray={TONES[i % TONES.length].dash}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {n === 1 ? series.map((s, i) => <Dot key={s.label} left={50} top={pts[i][0][1] / H} tone={i} />) : null}
            {hover !== null ? (
              <>
                <div className="pointer-events-none absolute inset-y-0 w-px bg-field" style={{ left: `${pos(hover)}%` }} />
                {series.map((s, i) => (
                  <Dot key={s.label} left={pos(hover)} top={pts[i][hover][1] / H} tone={i} />
                ))}
                <div
                  ref={tipRef}
                  className={cx(
                    // as wide as its text, but never wider than the plot (a long series name wraps instead)
                    'pointer-events-none absolute top-0 z-10 w-max max-w-full min-w-[min(8rem,100%)] rounded-xl border border-line-strong bg-surface px-3 py-2 text-xs shadow-pop',
                    // placed in px once the plot and the tooltip are measured; before that (the server render) beside the point
                    tipAt === null && (pos(hover) > 55 ? '-translate-x-full -ml-2' : 'ml-2'),
                  )}
                  style={{ left: tipAt === null ? `${pos(hover)}%` : `${tipAt}px` }}
                >
                  <div className="mb-0.5 font-medium text-muted">{labels[hover]}</div>
                  {series.map((s, i) => (
                    <div key={s.label} className="flex items-center gap-1.5">
                      <Swatch tone={i} width={14} />
                      <span className="font-medium whitespace-nowrap tabular-nums text-ink">{format(s.values[hover] ?? 0, hover)}</span>
                      {series.length > 1 ? <span className="text-muted">{s.label}</span> : null}
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>
          <div ref={rowRef} className="relative mt-1 h-4 text-[0.7rem] text-faint" aria-hidden="true">
            {ticks.map((i) => {
              const align = tickAlign(i, n)
              return (
                <span
                  key={i}
                  className={cx('absolute whitespace-nowrap', align === 'end' ? '-translate-x-full' : align === 'center' && '-translate-x-1/2')}
                  style={{ left: `${pos(i)}%` }}
                >
                  {labels[i]}
                </span>
              )
            })}
          </div>
        </div>
      </div>
      {table ? (
        <TableDetails head={['', ...series.map((s) => s.label)]} rows={labels.map((l, i) => [l, ...series.map((s) => format(s.values[i] ?? 0, i))])} />
      ) : null}
    </div>
  )
}

function Dot({ left, top, tone }: { left: number; top: number; tone: number }) {
  return (
    <span
      aria-hidden="true"
      className={cx('pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 ring-2 ring-surface', TONES[tone % TONES.length].point, TONES[tone % TONES.length].bg)}
      style={{ left: `${left}%`, top: `${top * 100}%` }}
    />
  )
}

/** A small trend line with no axes, for a stat tile. */
export function Sparkline({ values, label, className }: { values: readonly number[]; label: string; className?: string }) {
  const pts = linePoints(values, Math.max(1, ...values), 100, 24)
  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" role="img" aria-label={label} className={cx('h-6 w-full overflow-visible', className)}>
      <path
        d={linePath(pts)}
        fill="none"
        className={TONES[0].stroke}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Bars, funnel, histogram
// ---------------------------------------------------------------------------

export interface BarItem {
  key: string
  label: ReactNode
  /** null: hidden (fewer than 5) */
  value: number | null
  /** text after the value, e.g. a share */
  note?: string
  href?: string
}

/**
 * Horizontal bars, value at the tip. In a narrow box (a phone, a side column) each label sits on
 * its own line above its bar, so the bar keeps a usable width; the box's own width decides, not
 * the screen's.
 */
export function Bars({
  items,
  format = fmtCount,
  max,
  valueHead = 'Count',
  empty = 'Nothing counted yet.',
}: {
  items: readonly BarItem[]
  format?: (v: number) => string
  max?: number
  valueHead?: string
  empty?: string
}) {
  if (items.length === 0) return <Empty>{empty}</Empty>
  const top = max ?? Math.max(1, ...items.map((i) => i.value ?? 0))
  return (
    <div className="@container">
      <ul className="space-y-2.5 @sm:space-y-2">
        {items.map((item) => (
          <li
            key={item.key}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 text-sm @sm:grid-cols-[minmax(0,10rem)_1fr_auto] @xl:grid-cols-[minmax(0,14rem)_1fr_auto]"
          >
            <span className="col-span-2 truncate text-ink @sm:col-span-1" title={typeof item.label === 'string' ? item.label : undefined}>
              {item.href ? (
                <a href={item.href} className="underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
                  {item.label}
                </a>
              ) : (
                item.label
              )}
            </span>
            <span className="h-2.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset" aria-hidden="true">
              {item.value !== null ? (
                <span className={cx('block h-full rounded-r-full', TONES[0].bg)} style={{ width: `${Math.min(100, (item.value / top) * 100)}%` }} />
              ) : null}
            </span>
            <span className="text-right tabular-nums text-muted">
              <span className="font-medium text-ink">{item.value === null ? HIDDEN : format(item.value)}</span>
              {item.note ? <span className="ml-1 text-xs">{item.note}</span> : null}
            </span>
          </li>
        ))}
      </ul>
      <TableDetails head={['', valueHead]} rows={items.map((i) => [i.label, `${i.value === null ? HIDDEN : format(i.value)}${i.note ? ` ${i.note}` : ''}`])} />
    </div>
  )
}

export interface FunnelRow {
  label: string
  value: number
  ofFirst: number | null
  ofPrev: number | null
}

/**
 * Steps as bars against the first step, with the share kept from the step before. The value column
 * has one fixed width, so every bar is drawn against the same track. In a box narrower than 32rem
 * (a phone, half of the page) each label sits on its own line above its bar, and the value column
 * narrows (its "of the step before" may wrap), so the bar keeps at least about 94 px on a 320 px
 * screen beside the dashboard's icon rail.
 */
export function Funnel({ steps, pct }: { steps: readonly FunnelRow[]; pct: (x: number | null) => string }) {
  const first = steps[0]?.value ?? 0
  if (first === 0) return <Empty>Nothing counted yet.</Empty>
  return (
    <div className="@container">
      <ol className="space-y-2.5 @lg:space-y-1.5">
        {steps.map((s, i) => (
          <li key={s.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 text-sm @lg:grid-cols-[minmax(0,12rem)_1fr_auto]">
            <span className="col-span-2 truncate text-ink @lg:col-span-1">{s.label}</span>
            <span className="h-5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset" aria-hidden="true">
              <span className={cx('block h-full rounded-full', TONES[0].bg)} style={{ width: `${Math.min(100, (s.value / first) * 100)}%` }} />
            </span>
            <span className="w-24 text-right tabular-nums text-muted @lg:w-36">
              <span className="font-medium text-ink">{fmtCount(s.value)}</span> <span className="text-xs">{pct(s.ofFirst)}</span>
              {i > 0 && s.ofPrev !== null ? <span className="block text-[0.7rem] text-faint @lg:whitespace-nowrap">{pct(s.ofPrev)} of the step before</span> : null}
            </span>
          </li>
        ))}
      </ol>
      <TableDetails
        head={['Step', 'Count', 'Of the first step', 'Of the step before']}
        rows={steps.map((s, i) => [s.label, fmtCount(s.value), pct(s.ofFirst), i === 0 ? EMPTY : pct(s.ofPrev)])}
      />
    </div>
  )
}

/**
 * Columns, one per bin, value on the cap. Hidden bins (null) show as a hatched stub; a spread that
 * is wholly hidden says so instead.
 */
export function Histogram({
  bins,
  format = fmtCount,
  height = 120,
  labelEvery = 1,
  valueHead = 'Count',
  empty = 'Nothing counted yet.',
}: {
  bins: readonly { label: string; value: number | null }[]
  format?: (v: number) => string
  height?: number
  /** label every n-th bin under the axis (the table has them all) */
  labelEvery?: number
  valueHead?: string
  empty?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  if (allHidden(bins.map((b) => b.value))) return <Empty>{`${HIDDEN}: ${HIDDEN_NOTE.toLowerCase()}`}</Empty>
  const total = bins.reduce((a, b) => a + (b.value ?? 0), 0)
  if (total === 0 && bins.every((b) => b.value !== null)) return <Empty>{empty}</Empty>
  const top = Math.max(1, ...bins.map((b) => b.value ?? 0))
  const many = bins.length > 12
  return (
    <div>
      <div className="flex items-end gap-0.5" style={{ height: height + 18 }} onPointerLeave={() => setHover(null)}>
        {bins.map((b, i) => (
          <div
            key={i}
            className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            onPointerEnter={() => setHover(i)}
            title={`${b.label}: ${b.value === null ? HIDDEN : format(b.value)}`}
          >
            {!many || hover === i ? (
              <span className={cx('mb-0.5 text-[0.7rem] tabular-nums', hover === i ? 'font-medium text-ink' : 'text-muted')}>
                {b.value === null ? HIDDEN : format(b.value)}
              </span>
            ) : null}
            {b.value === null ? (
              <span aria-hidden="true" className="block h-3 w-full max-w-6 rounded-t border border-dashed border-field" />
            ) : (
              <span
                aria-hidden="true"
                className={cx('block w-full max-w-6 rounded-t', TONES[0].bg, hover === i && 'opacity-80')}
                style={{ height: `${Math.max(b.value > 0 ? 2 : 0, (b.value / top) * height)}px` }}
              />
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-0.5 border-t border-line pt-1" aria-hidden="true">
        {bins.map((b, i) => (
          <span
            key={i}
            className={cx(
              'min-w-0 flex-1 text-[0.7rem] leading-tight text-faint',
              // sparse labels may run over their empty neighbours; every-bin labels wrap instead
              labelEvery > 1
                ? cx('whitespace-nowrap', i === 0 ? 'text-left' : 'text-center', i % (2 * labelEvery) !== 0 && 'max-sm:invisible')
                : 'text-center [overflow-wrap:anywhere]',
            )}
          >
            {i % labelEvery === 0 ? b.label : ''}
          </span>
        ))}
      </div>
      {bins.some((b) => b.value === null) ? <p className="mt-1 text-xs text-faint">{HIDDEN_NOTE}</p> : null}
      <TableDetails head={['', valueHead]} rows={bins.map((b) => [b.label, b.value === null ? HIDDEN : format(b.value)])} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Reach curve and mastery spread
// ---------------------------------------------------------------------------

/**
 * How far people got: one point per step (a tenth of a video, a question), as a share of those who
 * started. The tooltip and table give the count too.
 */
export function ReachCurve({
  labels,
  values,
  ariaLabel,
  unitWord = 'browsers',
  empty = 'Nobody started in these dates.',
}: {
  labels: readonly string[]
  values: readonly number[]
  ariaLabel: string
  unitWord?: string
  /** what shows when nobody started (account figures cover all time, so they say so) */
  empty?: string
}) {
  const base = values[0] ?? 0
  if (base === 0) return <Empty>{empty}</Empty>
  const shares = values.map((v) => v / base)
  const pctText = (x: number) => `${Math.round(x * 100)}%`
  return (
    <LineChart
      labels={labels}
      series={[{ label: `Share of ${unitWord} who started`, values: shares }]}
      top={1}
      axisFormat={pctText}
      format={(x, i) => `${pctText(x)} (${fmtCount(values[i] ?? 0)})`}
      ariaLabel={ariaLabel}
      height={150}
    />
  )
}

const LEVELS: readonly MasteryLevel[] = ['not-started', 'attempted', 'familiar', 'proficient', 'mastered']

/**
 * Accounts per mastery level (5 cells, small ones hidden) as one segmented bar. When any level is
 * hidden the bar would mislead (its parts wouldn't add up), so only the levels that show are listed.
 */
export function MasterySpread({ cells }: { cells: readonly (number | null)[] }) {
  if (allHidden(cells)) return <span className="text-xs text-faint">{HIDDEN}</span>
  const words = (i: number) => `${fmtCount(cells[i])} ${LEVEL_LABEL[LEVELS[i]].toLowerCase()}`
  if (cells.some((c) => c === null)) {
    const shown = LEVELS.map((_, i) => i).filter((i) => i > 0 && (cells[i] ?? 0) > 0)
    return <span className="text-xs text-muted">{[...shown.map(words), 'others hidden'].join(', ')}</span>
  }
  const total = (cells as readonly number[]).reduce((a, b) => a + b, 0)
  const label = LEVELS.map((_, i) => words(i)).join(', ')
  return (
    <div className="min-w-32">
      <div role="img" aria-label={label} className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset">
        {LEVELS.map((level, i) => {
          const v = cells[i] ?? 0
          if (level === 'not-started' || v === 0 || total === 0) return null
          return (
            <span
              key={level}
              className={cx('h-full first:rounded-l-full', LEVEL_FILL[level])}
              style={{ width: `${(v / total) * 100}%`, ...(level === 'attempted' ? { backgroundImage: ATTEMPTED_STRIPES } : {}) }}
            />
          )
        })}
      </div>
      <span aria-hidden="true" className="mt-0.5 block text-[0.7rem] text-faint">
        {words(3)}, {words(4)}
      </span>
    </div>
  )
}
