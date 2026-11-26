/**
 * Motion timings shared by every page and the 3D stage (docs/REDESIGN.md section 4), plus the
 * small pure helpers behind them. Nothing here imports gsap, so it is safe in any chunk.
 */

/** Name the house ease is registered under in gsap (see loadGsap). */
export const EASE_OUT = 'tangentOut'

/** The same curve for CSS transitions, so CSS and GSAP motion feel alike. */
export const EASE_OUT_CSS = 'cubic-bezier(0.19, 1, 0.22, 1)'

/** Control points of EASE_OUT: an expo-like "fast out, long settle". */
export const EASE_OUT_POINTS = [0.19, 1, 0.22, 1] as const

export const MOTION = {
  /** Headings: masked lines rise from below. */
  reveal: { duration: 0.9, stagger: 0.08, start: 'top 85%' },
  /** Rows and list items: fade and rise. */
  rows: { y: 24, duration: 0.7, stagger: 0.06, start: 'top 85%' },
  /** Panels opening to their auto height (unit rows); children stagger in. */
  expand: { duration: 0.5, ease: 'power3.out', stagger: 0.05, childY: 12, childDuration: 0.4 },
  /** The header collapsing to initials and back. */
  nav: { duration: 0.3, ease: 'power3.out' },
  /** A new route fading in. */
  page: { duration: 0.4 },
  /** The ring's hovered card flying forward (the stage uses this). */
  card: { duration: 0.6 },
  /** Parallax only from this width up; on phones titles stay put. */
  parallaxMedia: '(min-width: 768px)',
} as const

/**
 * CSS-style cubic-bezier(x1, y1, x2, y2) as an easing function (progress 0..1 in, eased value out).
 * Newton steps with a bisection fallback, the way browsers solve it.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (p: number) => number {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx

  const solveT = (x: number): number => {
    let t = x
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x
      if (Math.abs(err) < 1e-7) return t
      const d = slopeX(t)
      if (Math.abs(d) < 1e-6) break
      t -= err / d
    }
    let lo = 0
    let hi = 1
    t = x
    for (let i = 0; i < 60 && hi - lo > 1e-7; i++) {
      const v = sampleX(t)
      if (Math.abs(v - x) < 1e-7) return t
      if (v < x) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return t
  }

  return (p) => (p <= 0 ? 0 : p >= 1 ? 1 : sampleY(solveT(p)))
}

/**
 * Reads a `data-speed` value. 1 (or missing, or not a number) means "scrolls normally", so null:
 * nothing to animate. Values are kept within 0.5..1.5 so a typo can't fling a title off screen.
 */
export function parseSpeed(value: string | null | undefined): number | null {
  if (value == null || value.trim() === '') return null
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  const speed = Math.min(1.5, Math.max(0.5, n))
  return speed === 1 ? null : speed
}

/**
 * Parallax offsets (px) at the start and end of an element's trip through the viewport.
 * An element at `speed` should appear to move at speed x the scroll, so its offset grows by
 * (1 - speed) per pixel scrolled; centring the range keeps it at its layout position when it is
 * in the middle of the screen. `travel` is the trip length: viewport height + element height.
 */
export function parallaxRange(speed: number, travel: number): [from: number, to: number] {
  const half = ((1 - speed) * travel) / 2
  return [-half, half]
}

/**
 * True when a "once" scroll trigger starting at `start` can never fire because the page cannot
 * scroll that far (a heading near the bottom of a short page). ScrollTrigger enters only once the
 * scroll position passes `start`; one pixel of slack covers fractional scroll positions.
 */
export function triggerUnreachable(start: number, maxScroll: number): boolean {
  return start > maxScroll - 1
}
