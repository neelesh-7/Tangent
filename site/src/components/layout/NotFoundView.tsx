import type { ReactNode } from 'react'
import { paths } from '../course/courseHelpers'
import { Button } from '../ui/Button'
import { ArrowRightIcon, HomeIcon } from '../ui/Icon'
import { Container } from './Container'
import { useDocumentTitle } from './useDocumentTitle'

export interface NotFoundViewProps {
  title?: string
  message?: ReactNode
  /** extra actions shown before the defaults */
  actions?: ReactNode
}

/** Friendly 404 body, used by the catch-all route and by pages with unknown slugs. */
export function NotFoundView({
  title = 'This page went off on a tangent.',
  message = 'We couldn’t find what you were looking for. The link might have a typo, or it points to a lesson we haven’t recorded yet.',
  actions,
}: NotFoundViewProps) {
  useDocumentTitle('Page not found')
  return (
    <Container className="py-14 sm:py-20">
      <div className="grid items-center gap-10 md:grid-cols-[1fr_1.05fr] md:gap-14">
        <div className="animate-rise">
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-accent-ink">Error 404</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] text-ink sm:text-5xl">{title}</h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted sm:text-lg">{message}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {actions}
            <Button to="/" size="lg" leading={<HomeIcon size={18} />}>
              Back to home
            </Button>
            <Button to={paths.units()} size="lg" variant="secondary" trailing={<ArrowRightIcon size={18} />}>
              All units
            </Button>
          </div>
        </div>
        <OffTangentIllustration />
      </div>
    </Container>
  )
}

// The illustration is real maths: f(x) = 0.3x³ − 1.1x + 0.2 and its exact tangent at x = −1.45.
const W = 420
const H = 280
const X0 = -2.8
const X1 = 3.2
const Y0 = -2.5
const Y1 = 3.5
const f = (x: number) => 0.3 * x ** 3 - 1.1 * x + 0.2
const df = (x: number) => 0.9 * x ** 2 - 1.1
const sx = (x: number) => ((x - X0) / (X1 - X0)) * W
const sy = (y: number) => H - ((y - Y0) / (Y1 - Y0)) * H
const curvePath = Array.from({ length: 81 }, (_, i) => {
  const x = X0 + ((X1 - X0) * i) / 80
  return `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(1)} ${sy(f(x)).toFixed(1)}`
}).join(' ')
const A = -1.45
const tangentAt = (x: number) => f(A) + df(A) * (x - A)
const escapeX = A + (3.2 - f(A)) / df(A) // where the line leaves the top of the paper
const solidStart = { x: sx(A - 0.95), y: sy(tangentAt(A - 0.95)) }
const touch = { x: sx(A), y: sy(f(A)) }
const solidEnd = { x: sx(A + 0.7), y: sy(tangentAt(A + 0.7)) }
const escape = { x: sx(escapeX), y: sy(tangentAt(escapeX)) }
const arrow = (() => {
  const dx = escape.x - touch.x
  const dy = escape.y - touch.y
  const len = Math.hypot(dx, dy)
  const ux = dx / len
  const uy = dy / len
  const back = { x: escape.x - ux * 14, y: escape.y - uy * 14 }
  return `M${(back.x - uy * 9).toFixed(1)} ${(back.y + ux * 9).toFixed(1)} L${escape.x.toFixed(1)} ${escape.y.toFixed(1)} L${(back.x + uy * 9).toFixed(1)} ${(back.y - ux * 9).toFixed(1)}`
})()

/** A curve whose tangent line escapes off the edge of the graph paper. */
function OffTangentIllustration() {
  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-surface shadow-card" aria-hidden="true">
      <div className="bg-graph absolute inset-0 opacity-80" />
      <svg viewBox={`0 0 ${W} ${H}`} className="relative block h-auto w-full">
        <text
          x={W / 2 + 40}
          y={H / 2 + 62}
          textAnchor="middle"
          className="fill-surface-2 font-display"
          style={{ fontSize: 168, fontWeight: 800, letterSpacing: '-0.05em' }}
        >
          404
        </text>
        <line x1="0" y1={sy(0)} x2={W} y2={sy(0)} className="stroke-line-strong" strokeWidth="1.5" />
        <line x1={sx(0)} y1="0" x2={sx(0)} y2={H} className="stroke-line-strong" strokeWidth="1.5" />
        <path d={curvePath} fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="stroke-brand-600" />
        <line x1={solidStart.x} y1={solidStart.y} x2={solidEnd.x} y2={solidEnd.y} strokeWidth="3.5" strokeLinecap="round" className="stroke-accent-500" />
        <line
          x1={solidEnd.x}
          y1={solidEnd.y}
          x2={escape.x}
          y2={escape.y}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="1 10"
          className="stroke-accent-500"
        />
        <path d={arrow} fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-accent-500" />
        <circle cx={touch.x} cy={touch.y} r="7.5" className="fill-accent-500 stroke-surface" strokeWidth="3" />
      </svg>
    </div>
  )
}
