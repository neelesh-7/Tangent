import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import type { FigureSpec } from '../../engine/types'
import { compileExpression, describeExpression, formatTick, niceTicks, sampleFunction, type Point } from './plot'
import './graph.css'

export interface GraphProps {
  spec: FigureSpec
  /** accessible title; defaults to a description of the plotted functions */
  title?: string
  /** extra accessible description */
  description?: string
  className?: string
}

/** Curve and label colours, in order (graph.css: white then the mark colours on screen, pen colours on paper). */
const SERIES = ['stroke-(--graph-1)', 'stroke-(--graph-2)', 'stroke-(--graph-3)', 'stroke-(--graph-4)', 'stroke-(--graph-5)']
const SERIES_TEXT = ['fill-(--graph-label-1)', 'fill-(--graph-label-2)', 'fill-(--graph-label-3)', 'fill-(--graph-label-4)', 'fill-(--graph-label-5)']

/** Text halo so labels stay legible over gridlines and curves. */
const HALO = '[paint-order:stroke] stroke-surface [stroke-width:3px] [stroke-linejoin:round]'

const PAD = { top: 12, right: 14, bottom: 26, left: 34 }
const DEFAULT_WIDTH = 440

function useContainerWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null)
  const [width, setWidth] = useState(DEFAULT_WIDTH)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0)
      if (w > 0) setWidth(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

/**
 * Lightweight SVG plotter for FigureSpec: gridlines, axes with ticks and
 * labels, function curves (broken at discontinuities) and labelled points.
 * Renders at the container's pixel width so text stays crisp and readable.
 */
export function Graph({ spec, title, description, className }: GraphProps) {
  const [containerRef, width] = useContainerWidth<HTMLDivElement>()
  const uid = useId().replace(/:/g, '')
  const [xMin, xMax] = spec.xRange
  const [yMin, yMax] = spec.yRange

  const xSpan = xMax - xMin || 1
  const ySpan = yMax - yMin || 1
  // close to equal scale when the ranges are similar, but never too tall or flat
  const aspect = Math.min(1, Math.max(0.55, ySpan / xSpan))
  const height = Math.round(Math.min(width * aspect, 420))
  const innerW = Math.max(10, width - PAD.left - PAD.right)
  const innerH = Math.max(10, height - PAD.top - PAD.bottom)

  const sx = (x: number) => PAD.left + ((x - xMin) / xSpan) * innerW
  const sy = (y: number) => PAD.top + ((yMax - y) / ySpan) * innerH

  const curves = useMemo(
    () =>
      spec.functions.map((f) => {
        const fn = compileExpression(f.expr)
        return { ...f, segments: fn ? sampleFunction(fn, spec.xRange, spec.yRange, 600) : [] }
      }),
    [spec.functions, spec.xRange, spec.yRange],
  )

  const xTicks = niceTicks(xMin, xMax, Math.max(4, Math.round(innerW / 56))).ticks
  const yTicks = niceTicks(yMin, yMax, Math.max(4, Math.round(innerH / 44))).ticks

  const axisY = yMin <= 0 && yMax >= 0 ? sy(0) : sy(yMin) // x-axis position
  const axisX = xMin <= 0 && xMax >= 0 ? sx(0) : sx(xMin) // y-axis position

  const toPath = (pts: Point[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join('')

  const autoTitle =
    title ??
    (spec.functions.length
      ? `Graph of ${spec.functions.map((f) => (f.label ? `${f.label}: ` : 'y = ') + describeExpression(f.expr)).join('; ')}`
      : 'Coordinate grid')
  const autoDesc = [
    `x from ${formatTick(xMin)} to ${formatTick(xMax)}, y from ${formatTick(yMin)} to ${formatTick(yMax)}.`,
    spec.points?.length
      ? `Marked points: ${spec.points.map((p) => `${p.label ? `${p.label} ` : ''}(${formatTick(p.x)}, ${formatTick(p.y)})`).join(', ')}.`
      : '',
    description ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  const clipId = `graph-clip-${uid}`
  const titleId = `graph-title-${uid}`
  const descId = `graph-desc-${uid}`

  return (
    <div ref={containerRef} className={['tg-graph w-full', className].filter(Boolean).join(' ')}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        className="block h-auto max-w-full select-none font-sans"
      >
        <title id={titleId}>{autoTitle}</title>
        <desc id={descId}>{autoDesc}</desc>
        <defs>
          <clipPath id={clipId}>
            <rect x={PAD.left} y={PAD.top} width={innerW} height={innerH} />
          </clipPath>
        </defs>

        {/* plot background + grid */}
        <rect x={PAD.left} y={PAD.top} width={innerW} height={innerH} className="fill-surface stroke-line" strokeWidth={1} />
        <g className="stroke-line" strokeWidth={1} aria-hidden="true">
          {xTicks.map((t) => (
            <line key={`gx${t}`} x1={sx(t)} x2={sx(t)} y1={PAD.top} y2={PAD.top + innerH} />
          ))}
          {yTicks.map((t) => (
            <line key={`gy${t}`} x1={PAD.left} x2={PAD.left + innerW} y1={sy(t)} y2={sy(t)} />
          ))}
        </g>

        {/* axes */}
        <g className="stroke-muted" strokeWidth={1.5} aria-hidden="true">
          <line x1={PAD.left} x2={PAD.left + innerW} y1={axisY} y2={axisY} />
          <line x1={axisX} x2={axisX} y1={PAD.top} y2={PAD.top + innerH} />
        </g>

        {/* tick labels: on the axes when they're visible, else along the edges */}
        <g className="fill-muted text-[11px] tabular-nums" aria-hidden="true">
          {xTicks.map((t) =>
            t === 0 && axisX === sx(0) ? null : (
              <text key={`lx${t}`} x={sx(t)} y={Math.min(axisY + 14, PAD.top + innerH + 16)} textAnchor="middle" className={HALO}>
                {formatTick(t)}
              </text>
            ),
          )}
          {yTicks.map((t) =>
            t === 0 && axisY === sy(0) ? null : (
              <text key={`ly${t}`} x={Math.max(axisX - 5, PAD.left - 5)} y={sy(t) + 4} textAnchor="end" className={HALO}>
                {formatTick(t)}
              </text>
            ),
          )}
          {axisX === sx(0) && axisY === sy(0) && (
            <text x={sx(0) - 5} y={sy(0) + 14} textAnchor="end">
              0
            </text>
          )}
        </g>
        <g className="fill-muted text-[12px] italic" aria-hidden="true">
          <text x={PAD.left + innerW - 2} y={axisY - 6} textAnchor="end" className="font-serif">
            x
          </text>
          <text x={axisX + 6} y={PAD.top + 12} className="font-serif">
            y
          </text>
        </g>

        {/* curves */}
        <g clipPath={`url(#${clipId})`} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {curves.map((c, i) =>
            c.segments.map((seg, j) => (
              <path
                key={`c${i}-${j}`}
                d={toPath(seg)}
                className={SERIES[i % SERIES.length]}
                strokeWidth={2.5}
                strokeDasharray={c.dashed ? '7 6' : undefined}
              />
            )),
          )}
        </g>

        {/* curve labels near the right-most visible point */}
        <g className="text-[12px] font-semibold" aria-hidden="true">
          {curves.map((c, i) => {
            if (!c.label) return null
            const anchor = lastVisiblePoint(c.segments, spec.yRange)
            if (!anchor) return null
            const x = Math.min(sx(anchor[0]), PAD.left + innerW - 4)
            const y = Math.max(PAD.top + 12, Math.min(sy(anchor[1]) - 8, PAD.top + innerH - 6))
            return (
              <text key={`l${i}`} x={x} y={y} textAnchor="end" className={`${SERIES_TEXT[i % SERIES_TEXT.length]} ${HALO}`}>
                {c.label}
              </text>
            )
          })}
        </g>

        {/* points */}
        <g aria-hidden="true">
          {spec.points?.map((p, i) => {
            if (p.x < xMin || p.x > xMax || p.y < yMin || p.y > yMax) return null
            const cx = sx(p.x)
            const cy = sy(p.y)
            const right = cx < PAD.left + innerW - 60
            return (
              <g key={`p${i}`}>
                <circle cx={cx} cy={cy} r={4.5} className="fill-ink stroke-surface" strokeWidth={2} />
                {p.label && (
                  <text
                    x={cx + (right ? 8 : -8)}
                    y={cy - 8}
                    textAnchor={right ? 'start' : 'end'}
                    className={`${HALO} fill-ink text-[12px] font-semibold`}
                  >
                    {p.label}
                  </text>
                )}
              </g>
            )
          })}
        </g>
      </svg>
    </div>
  )
}

function lastVisiblePoint(segments: Point[][], yRange: [number, number]): Point | null {
  for (let s = segments.length - 1; s >= 0; s--) {
    const seg = segments[s]
    for (let i = seg.length - 1; i >= 0; i--) {
      const [, y] = seg[i]
      if (y >= yRange[0] && y <= yRange[1]) return seg[i]
    }
  }
  return null
}
