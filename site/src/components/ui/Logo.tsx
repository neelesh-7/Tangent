import { SITE_NAME } from '../../config'
import { cx } from './cx'

/**
 * Where the logo sits. "light" (the default): a white tile for the grey and graphite pages (the
 * header, the admin), with the curve drawn in the page colour. "dark": a near-black tile with a
 * white curve, for white surfaces such as the footer (the same look as the favicon).
 */
export type LogoTone = 'light' | 'dark'

const MARK: Record<LogoTone, { tile: string; curve: string; tangent: string; point: string }> = {
  light: { tile: 'fill-white', curve: 'stroke-canvas', tangent: 'stroke-canvas/55', point: 'fill-canvas stroke-white' },
  dark: { tile: 'fill-neutral-900', curve: 'stroke-white', tangent: 'stroke-white/60', point: 'fill-white stroke-neutral-900' },
}

/**
 * The Tangent mark: a curve with its tangent line touching it at one point, on a square tile. One
 * colour on the tile, like the rest of the monochrome site: the curve solid, the tangent line a
 * lighter tint of it, the point solid with a ring in the tile colour. Geometry is exact: the line
 * is the true tangent of the quadratic Bezier at t = 0.35.
 */
export function LogoMark({ size = 32, className, tone = 'light' }: { size?: number; className?: string; tone?: LogoTone }) {
  const c = MARK[tone]
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={cx('shrink-0', className)} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" className={c.tile} />
      <path d="M4.1 19.4 19.4 8.1" fill="none" strokeWidth="2.2" strokeLinecap="round" className={c.tangent} />
      <path d="M5 24.5Q13 2 27 22.5" fill="none" strokeWidth="2.8" strokeLinecap="round" className={c.curve} />
      <circle cx="11.34" cy="14.02" r="3" className={c.point} strokeWidth="1.6" />
    </svg>
  )
}

/** Mark + wordmark. Purely visual; wrap it in a link with an accessible name. */
export function Logo({
  size = 30,
  className,
  showWordmark = true,
  tone = 'light',
}: {
  size?: number
  className?: string
  showWordmark?: boolean
  tone?: LogoTone
}) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <LogoMark size={size} tone={tone} />
      {showWordmark ? (
        <span
          className={cx(
            'font-display text-[1.3rem] font-semibold leading-none tracking-[-0.025em]',
            tone === 'dark' ? 'text-neutral-900' : 'text-ink',
          )}
        >
          {SITE_NAME}
        </span>
      ) : null}
    </span>
  )
}
