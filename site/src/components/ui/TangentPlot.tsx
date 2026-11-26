import { useEffect, useRef } from 'react'
import { Tex } from '../math/MathText'
import { cx } from './cx'
import { usePrefersReducedMotion } from './useMediaQuery'

/*
 * Live graph of f(x) = x³ − 3x with its tangent line sliding along the curve.
 * The tangent and readout are updated imperatively each frame (no React
 * re-renders). Pointer movement over the graph steers the tangent point.
 * Respects prefers-reduced-motion (static, still steerable) and pauses when
 * off-screen or in a background tab.
 */

const W = 560
const H = 420
const XMIN = -2.45
const XMAX = 2.45
const YMIN = -4.3
const YMAX = 4.3
const KX = W / (XMAX - XMIN)
const KY = H / (YMAX - YMIN)
const AMP = 1.95 // auto-animation sweeps x in [−AMP, AMP]
const SPEED = 0.5 // radians per second
const TANGENT_HALF = 150 // px either side of the touch point
const STATIC_A = 1.45

const f = (x: number) => x ** 3 - 3 * x
const df = (x: number) => 3 * x ** 2 - 3
const sx = (x: number) => (x - XMIN) * KX
const sy = (y: number) => H - (y - YMIN) * KY

const CURVE = Array.from({ length: 161 }, (_, i) => {
  const x = XMIN + ((XMAX - XMIN) * i) / 160
  return `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(2)} ${sy(f(x)).toFixed(2)}`
}).join(' ')

const GRID_X = Array.from({ length: 9 }, (_, i) => i - 4).filter((v) => v >= XMIN && v <= XMAX)
const GRID_Y = Array.from({ length: 9 }, (_, i) => i - 4)

const fmt = (n: number) => {
  const s = (Math.abs(n) < 0.005 ? 0 : n).toFixed(2)
  return s.startsWith('-') ? `−${s.slice(1)}` : s
}

export function TangentPlot({ className }: { className?: string }) {
  const reduced = usePrefersReducedMotion()
  const svgRef = useRef<SVGSVGElement>(null)
  const lineRef = useRef<SVGLineElement>(null)
  const dotRef = useRef<SVGCircleElement>(null)
  const haloRef = useRef<SVGCircleElement>(null)
  const dropRef = useRef<SVGLineElement>(null)
  const xRef = useRef<HTMLSpanElement>(null)
  const slopeRef = useRef<HTMLSpanElement>(null)
  const chipRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return

    const st = {
      a: reduced ? STATIC_A : 0,
      phase: 0, // seconds into the sine sweep
      steering: false,
      resumeTimer: undefined as number | undefined,
      raf: 0,
      last: 0,
      visible: true,
    }

    const draw = (x: number) => {
      const px = sx(x)
      const py = sy(f(x))
      const m = df(x)
      let ux = KX
      let uy = -KY * m
      const len = Math.hypot(ux, uy)
      ux /= len
      uy /= len
      lineRef.current?.setAttribute('x1', String(px - ux * TANGENT_HALF))
      lineRef.current?.setAttribute('y1', String(py - uy * TANGENT_HALF))
      lineRef.current?.setAttribute('x2', String(px + ux * TANGENT_HALF))
      lineRef.current?.setAttribute('y2', String(py + uy * TANGENT_HALF))
      for (const c of [dotRef.current, haloRef.current]) {
        c?.setAttribute('cx', String(px))
        c?.setAttribute('cy', String(py))
      }
      dropRef.current?.setAttribute('x1', String(px))
      dropRef.current?.setAttribute('x2', String(px))
      dropRef.current?.setAttribute('y1', String(py))
      if (xRef.current) xRef.current.textContent = fmt(x)
      if (slopeRef.current) slopeRef.current.textContent = fmt(m)
      if (chipRef.current) chipRef.current.dataset.flat = Math.abs(m) < 0.3 ? 'true' : 'false'
    }

    const tick = (now: number) => {
      const dt = st.last ? Math.min(0.05, (now - st.last) / 1000) : 0
      st.last = now
      if (!st.steering) {
        st.phase += dt
        st.a = AMP * Math.sin(st.phase * SPEED)
        draw(st.a)
      }
      st.raf = requestAnimationFrame(tick)
    }

    const start = () => {
      if (reduced || st.raf || !st.visible || document.hidden) return
      st.last = 0
      st.raf = requestAnimationFrame(tick)
    }
    const stop = () => {
      cancelAnimationFrame(st.raf)
      st.raf = 0
    }

    const toGraphX = (clientX: number) => {
      const rect = svg.getBoundingClientRect()
      const x = XMIN + ((clientX - rect.left) / rect.width) * (XMAX - XMIN)
      return Math.max(-AMP - 0.2, Math.min(AMP + 0.2, x))
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.buttons === 0) return
      st.steering = true
      window.clearTimeout(st.resumeTimer)
      st.a = toGraphX(e.clientX)
      draw(st.a)
    }
    const onLeave = () => {
      window.clearTimeout(st.resumeTimer)
      st.resumeTimer = window.setTimeout(() => {
        // continue the sweep from wherever the learner left the point
        const clamped = Math.max(-1, Math.min(1, st.a / AMP))
        st.phase = Math.asin(clamped) / SPEED
        st.steering = false
      }, 1200)
    }

    const io = new IntersectionObserver(([entry]) => {
      st.visible = entry.isIntersecting
      if (st.visible) start()
      else stop()
    })
    io.observe(svg)
    const onVisibility = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVisibility)
    svg.addEventListener('pointermove', onMove)
    svg.addEventListener('pointerdown', onMove)
    svg.addEventListener('pointerleave', onLeave)
    svg.addEventListener('pointerup', onLeave)

    draw(st.a)
    start()

    return () => {
      stop()
      io.disconnect()
      window.clearTimeout(st.resumeTimer)
      document.removeEventListener('visibilitychange', onVisibility)
      svg.removeEventListener('pointermove', onMove)
      svg.removeEventListener('pointerdown', onMove)
      svg.removeEventListener('pointerleave', onLeave)
      svg.removeEventListener('pointerup', onLeave)
    }
  }, [reduced])

  return (
    <figure className={cx('relative overflow-hidden rounded-[22px] border border-line bg-surface shadow-lift', className)}>
      <figcaption className="sr-only">
        Graph of f of x equals x cubed minus 3x, with a tangent line sliding along the curve. A readout shows the slope f
        prime of x at the point where the line touches. The tangent is horizontal, with slope zero, at x equals 1 and
        negative 1.
      </figcaption>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full touch-pan-y select-none"
        aria-hidden="true"
      >
        <defs>
          <pattern id="tg-minor" width={KX / 4} height={KY / 2} patternUnits="userSpaceOnUse" x={sx(0)} y={sy(0)}>
            <path d={`M ${KX / 4} 0 L 0 0 0 ${KY / 2}`} fill="none" className="stroke-line" strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#tg-minor)" opacity="0.7" />
        {GRID_X.map((x) => (
          <line key={`gx${x}`} x1={sx(x)} x2={sx(x)} y1={0} y2={H} className="stroke-line-strong" strokeWidth="1" opacity="0.6" />
        ))}
        {GRID_Y.map((y) => (
          <line key={`gy${y}`} x1={0} x2={W} y1={sy(y)} y2={sy(y)} className="stroke-line-strong" strokeWidth="1" opacity="0.6" />
        ))}
        {/* axes */}
        <line x1={0} x2={W} y1={sy(0)} y2={sy(0)} className="stroke-muted" strokeWidth="1.6" />
        <line x1={sx(0)} x2={sx(0)} y1={0} y2={H} className="stroke-muted" strokeWidth="1.6" />
        {[-2, -1, 1, 2].map((x) => (
          <text key={`lx${x}`} x={sx(x)} y={sy(0) + 20} textAnchor="middle" className="fill-muted font-mono" style={{ fontSize: 13 }}>
            {x < 0 ? `−${-x}` : x}
          </text>
        ))}
        {/* horizontal tangents at the turning points (faint hint) */}
        {[-1, 1].map((x) => (
          <line key={`ht${x}`} x1={sx(x) - 46} x2={sx(x) + 46} y1={sy(f(x))} y2={sy(f(x))} className="stroke-success" strokeWidth="2" strokeDasharray="3 6" strokeLinecap="round" opacity="0.55" />
        ))}

        <path d={CURVE} fill="none" className="stroke-brand-600" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <line ref={dropRef} y2={sy(0)} className="stroke-brand-400" strokeWidth="1.5" strokeDasharray="4 5" />
        <line ref={lineRef} className="stroke-accent-500" strokeWidth="4" strokeLinecap="round" />
        <circle ref={haloRef} r="15" className="fill-accent-500" opacity="0.25" />
        <circle ref={dotRef} r="7.5" className="fill-accent-500 stroke-surface" strokeWidth="3" />
      </svg>

      <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-line bg-surface/90 px-3 py-2 text-sm text-ink shadow-card backdrop-blur sm:left-4 sm:top-4 sm:px-3.5 sm:py-2.5">
        <div className="leading-snug">
          <Tex latex="f(x) = x^3 - 3x" />
        </div>
        <div className="mt-0.5 leading-snug text-brand-ink">
          <Tex latex="f'(x) = 3x^2 - 3" />
        </div>
      </div>

      <div
        ref={chipRef}
        data-flat="false"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-2 rounded-full border border-line bg-surface/95 py-1.5 pl-3 pr-3.5 font-mono text-[0.78rem] text-ink shadow-card backdrop-blur transition-colors duration-200 data-[flat=true]:border-success/40 data-[flat=true]:bg-success-soft sm:bottom-4 sm:right-4 sm:text-sm"
      >
        <span className="size-2.5 rounded-full bg-accent-500" />
        <span>
          x = <span ref={xRef} className="inline-block w-[5ch] text-right tabular-nums" />
        </span>
        <span className="text-muted">·</span>
        <span>
          slope = <span ref={slopeRef} className="inline-block w-[5.5ch] text-right font-semibold tabular-nums" />
        </span>
      </div>
    </figure>
  )
}
