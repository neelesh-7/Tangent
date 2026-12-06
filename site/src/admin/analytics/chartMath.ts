/**
 * Pure helpers for the analytics charts (charts.tsx) and tables: scales, SVG paths, reach curves,
 * funnels, spreads with small cells hidden, and number formats. No React, no DOM.
 */
import { BANDS, MIN_CELL, levelOfBand } from '../../lib/stats/contract'

/** What an empty or hidden cell shows: an en dash (the site's rule for empty score cells). */
export const EMPTY = '–'

/** A clean axis top and step for values up to `max`: steps of 1, 2 or 5 × 10^k, at least 1 (counts). */
export function niceScale(max: number, ticks = 4): { top: number; step: number; values: number[] } {
  const m = Number.isFinite(max) && max > 0 ? max : 0
  const raw = Math.max(1, m / ticks)
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((f) => f * pow).find((s) => s >= raw - 1e-9) ?? 10 * pow
  const top = Math.max(step, Math.ceil(m / step - 1e-9) * step)
  const values: number[] = []
  for (let v = 0; v <= top + 1e-9; v += step) values.push(Math.round(v * 1e6) / 1e6)
  return { top, step, values }
}

/** Points of a series in a w × h box, y = 0 at the bottom; one value sits in the middle. */
export function linePoints(values: readonly number[], top: number, w: number, h: number): [number, number][] {
  const n = values.length
  const t = top > 0 ? top : 1
  return values.map((v, i) => [n <= 1 ? w / 2 : (i / (n - 1)) * w, h - (Math.max(0, Math.min(v, t)) / t) * h])
}

const r2 = (v: number) => Math.round(v * 100) / 100

export function linePath(points: readonly [number, number][]): string {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${r2(x)} ${r2(y)}`).join(' ')
}

/** The area under a line down to the baseline at `h`. */
export function areaPath(points: readonly [number, number][], h: number): string {
  if (points.length === 0) return ''
  const first = points[0]
  const last = points[points.length - 1]
  return `${linePath(points)} L${r2(last[0])} ${r2(h)} L${r2(first[0])} ${r2(h)} Z`
}

/** The index nearest to x (0..w) for n evenly spaced points. */
export function nearestIndex(x: number, w: number, n: number): number {
  if (n <= 1 || w <= 0) return 0
  return Math.max(0, Math.min(n - 1, Math.round((x / w) * (n - 1))))
}

/** A chart's point under the pointer: its index, and how many points it was picked from. */
export interface HoverPoint {
  i: number
  n: number
}

/**
 * The hovered index for a chart that now has `n` points, or null when the point was picked from
 * data of another length (the range changed under the pointer) or is out of range.
 */
export function hoverIndex(h: HoverPoint | null, n: number): number | null {
  return h !== null && h.n === n && Number.isInteger(h.i) && h.i >= 0 && h.i < n ? h.i : null
}

/**
 * "At least this far": everyone who reached bucket j also passed every bucket before it, so each
 * value is the largest at or after it. Turns per-bucket "reach" counts into a curve that never
 * rises, even when a browser skipped a bucket.
 */
export function reachCurve(values: readonly number[]): number[] {
  const out = [...values]
  for (let i = out.length - 2; i >= 0; i--) out[i] = Math.max(out[i], out[i + 1])
  return out
}

/** n / d, or null when there is nothing to divide by. */
export function share(n: number, d: number): number | null {
  return d > 0 ? n / d : null
}

export interface FunnelStep {
  label: string
  value: number
  /** share of the first step */
  ofFirst: number | null
  /** share of the step before (null for the first) */
  ofPrev: number | null
}

export function funnel(steps: readonly { label: string; value: number }[]): FunnelStep[] {
  const first = steps[0]?.value ?? 0
  return steps.map((s, i) => ({ label: s.label, value: s.value, ofFirst: share(s.value, first), ofPrev: i === 0 ? null : share(s.value, steps[i - 1].value) }))
}

/**
 * A spread with small cells hidden, the server's rule (server/adminAnalytics.ts suppressCells): when
 * any cell holds 1 to min - 1, the whole spread is null, so no cell can be worked out from the total
 * or from the others. A spread already partly hidden (null) is hidden whole. All zeros stay zeros
 * (nothing to hide).
 */
export function suppress(cells: readonly (number | null)[], min: number = MIN_CELL): (number | null)[] {
  return cells.some((c) => c === null || (c > 0 && c < min)) ? cells.map(() => null) : [...cells]
}

/** True when a whole spread is hidden. */
export const allHidden = (cells: readonly (number | null)[]): boolean => cells.length > 0 && cells.every((c) => c === null)

export const LEVEL_LABELS = ['R', 'Level 1', 'Level 2', 'Level 3', 'Level 4'] as const
export const BAND_LABELS = BANDS.map((b) => (b === 0 ? 'Under 50' : b === 100 ? '100' : `${b}s`))

/** Score-band counts (7, in BANDS order) as Ontario levels R, 1, 2, 3, 4; a level with a hidden band is hidden. */
export function levelsOfBands(bands: readonly (number | null)[]): (number | null)[] {
  const out: (number | null)[] = [0, 0, 0, 0, 0]
  BANDS.forEach((band, i) => {
    const level = levelOfBand(band)
    const v = bands[i] ?? null
    const cur = out[level]
    out[level] = v === null || cur === null ? null : cur + v
  })
  return out
}

// ---------------------------------------------------------------------------
// Formats
// ---------------------------------------------------------------------------

const whole = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('en-CA', { notation: 'compact', maximumFractionDigits: 1 })

/** 1284 → "1,284"; 12900 → "12.9K"; null → "–". */
export function fmtCount(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return EMPTY
  return Math.abs(n) >= 10_000 ? compact.format(n) : whole.format(n)
}

/** A count (fmtCount) and its noun, singular for exactly one: (1, 'browser-day') → "1 browser-day", (12900, 'open') → "12.9K opens". */
export function fmtCountOf(n: number | null | undefined, one: string, many = `${one}s`): string {
  return `${fmtCount(n)} ${n === 1 ? one : many}`
}

/** 0.4567 → "46%"; under 10 % keeps one decimal ("4.5%"); null → "–". */
export function fmtPct(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return EMPTY
  const p = x * 100
  if (p > 0 && p < 10) return `${(Math.round(p * 10) / 10).toString()}%`
  return `${Math.round(p)}%`
}

/** Seconds as "45 s", "12 min", "3.4 h" or "1,250 h". */
export function fmtDuration(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return EMPTY
  if (sec < 60) return `${Math.round(sec)} s`
  if (sec < 3600) return `${Math.round(sec / 60)} min`
  const h = sec / 3600
  return h < 100 ? `${(Math.round(h * 10) / 10).toString()} h` : `${whole.format(Math.round(h))} h`
}

const dayShort = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const dayLong = new Intl.DateTimeFormat('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

function dayDate(day: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null
}

/** '2026-11-17' → "Nov 17" (the calendar day as written, never shifted by the viewer's time zone). */
export function fmtDay(day: string, long = false): string {
  const d = dayDate(day)
  if (!d) return day
  return (long ? dayLong : dayShort).format(d)
}

/** 0..23 → "12 a.m.", "9 a.m.", "12 p.m.", "5 p.m." */
export function fmtHour(h: number): string {
  const n = ((Math.floor(h) % 24) + 24) % 24
  return `${n % 12 === 0 ? 12 : n % 12} ${n < 12 ? 'a.m.' : 'p.m.'}`
}

/** A bucket of an "answered k questions" reach (0 started, 1..99, 100 finished) as words. */
export function reachLabel(bucket: number): string {
  if (bucket === 0) return 'Started'
  if (bucket === 100) return 'Finished'
  return `Answered ${bucket}`
}

/**
 * About every n-th label of a long axis, always keeping the first and the last. A label at most half
 * a step before the last one is dropped, so the last two never sit side by side.
 */
export function sparseTicks(n: number, most = 6): number[] {
  if (n <= 0) return []
  if (n <= most) return Array.from({ length: n }, (_, i) => i)
  const step = Math.ceil((n - 1) / (most - 1))
  const out: number[] = []
  for (let i = 0; i < n - 1; i += step) out.push(i)
  if (n - 1 - out[out.length - 1] <= step / 2) out.pop()
  out.push(n - 1)
  return out
}

// ---------------------------------------------------------------------------
// Axis labels and tooltips, laid out in px from the plot's measured width
// ---------------------------------------------------------------------------

/** The axis labels' font size in px (0.7rem at the browser's usual 16 px), until it is measured. */
export const TICK_FONT = 11.2
/** The least room, in px, kept between two axis labels. */
export const TICK_GAP = 6

/**
 * About how wide a label is, in px at `font` px, from its letters. The widths per letter are a
 * little over the site's font (Inter Tight, narrower than these per-letter guesses), so labels laid
 * out with them keep at least their gap.
 */
export function labelWidth(text: string, font: number = TICK_FONT): number {
  let em = 0
  for (const ch of text) {
    if (ch === ' ') em += 0.3
    else if ("fijlrtI1.,:;'!|()".includes(ch)) em += 0.4
    else if ('mwMW%@'.includes(ch)) em += 0.9
    else if (ch >= 'A' && ch <= 'Z') em += 0.7
    else em += 0.58
  }
  return Math.ceil(em * font)
}

/** How a label sits on its point: the first starts there, the last ends there, the rest (and a lone one) are centred. */
export function tickAlign(i: number, n: number): 'start' | 'center' | 'end' {
  if (n > 1 && i === 0) return 'start'
  if (n > 1 && i === n - 1) return 'end'
  return 'center'
}

/** The [left, right] px of a label `w` wide at point i of n, on a row `width` wide. */
export function tickSpan(i: number, n: number, w: number, width: number): [number, number] {
  const x = n <= 1 ? width / 2 : (i / (n - 1)) * width
  const align = tickAlign(i, n)
  const left = align === 'start' ? x : align === 'end' ? x - w : x - w / 2
  return [left, left + w]
}

/** True when the labels at `ticks` (in order) all stay inside the row and keep `gap` px between neighbours. */
export function ticksFit(ticks: readonly number[], n: number, widthOf: (i: number) => number, width: number, gap: number = TICK_GAP): boolean {
  let prev = -Infinity
  for (const i of ticks) {
    const [left, right] = tickSpan(i, n, widthOf(i), width)
    // half a px of slack for rounding at the two ends, which sit exactly on the row's edges
    if (left < -0.5 || right > width + 0.5 || left < prev + gap) return false
    prev = right
  }
  return true
}

/**
 * The axis labels to show for `labels` on a row `width` px wide: every step-th point from the first,
 * at the smallest step that shows no more than `most` and keeps `gap` px between labels, then the
 * last (a label too close to it is dropped). The first label starts at the left edge and the last
 * ends at the right edge, so each needs about one and a half labels of room from its neighbour, which
 * a count picked from the screen size alone did not leave. Without a width (the server render, before
 * the first measure) only the first and the last show; on a row too narrow for both, only the last.
 */
export function fitTicks(
  labels: readonly string[],
  width: number | null,
  { most = 7, gap = TICK_GAP, font = TICK_FONT }: { most?: number; gap?: number; font?: number } = {},
): number[] {
  const n = labels.length
  if (n === 0) return []
  if (n === 1) return [0]
  if (width === null) return [0, n - 1]
  const widths = labels.map((l) => labelWidth(l, font))
  const widthOf = (i: number) => widths[i]
  for (let step = 1; step < n - 1; step++) {
    const t: number[] = []
    for (let i = 0; i < n - 1; i += step) t.push(i)
    while (t.length > 1 && !ticksFit([t[t.length - 1], n - 1], n, widthOf, width, gap)) t.pop()
    t.push(n - 1)
    if (t.length <= most && ticksFit(t, n, widthOf, width, gap)) return t
  }
  return ticksFit([0, n - 1], n, widthOf, width, gap) ? [0, n - 1] : [n - 1]
}

/**
 * The left edge, in px from the plot's left, of a tooltip `tipW` wide for the point at x on a plot
 * `plotW` wide: `gap` px right of the point, or left of it when the right would pass the plot's edge,
 * or, when neither side has room, slid back as far as it must to stay inside the plot (against the
 * left edge when it is wider than the plot).
 */
export function tipLeft(x: number, tipW: number, plotW: number, gap = 8): number {
  if (x + gap + tipW <= plotW) return x + gap
  if (x - gap - tipW >= 0) return x - gap - tipW
  return Math.max(0, plotW - tipW)
}
