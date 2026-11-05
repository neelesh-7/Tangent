import { SITE_NAME } from '../../config'
import { cx } from './cx'

/**
 * The Tangent mark: a curve with a marigold tangent line touching it at one
 * point, on a cobalt tile. Geometry is exact — the line is the true tangent of
 * the quadratic Bézier at t = 0.35.
 */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={cx('shrink-0', className)} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" className="fill-brand-600" />
      <path d="M5 24.5Q13 2 27 22.5" fill="none" strokeWidth="2.6" strokeLinecap="round" className="stroke-white" />
      <path d="M4.1 19.4 19.4 8.1" fill="none" strokeWidth="2.4" strokeLinecap="round" className="stroke-accent-400" />
      <circle cx="11.34" cy="14.02" r="3" className="fill-accent-400 stroke-brand-600" strokeWidth="1.6" />
    </svg>
  )
}

/** Mark + wordmark. Purely visual; wrap it in a link with an accessible name. */
export function Logo({
  size = 30,
  className,
  showWordmark = true,
  wordmarkClassName,
}: {
  size?: number
  className?: string
  showWordmark?: boolean
  /** e.g. hide the wordmark on very narrow screens */
  wordmarkClassName?: string
}) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <LogoMark size={size} />
      {showWordmark ? (
        <span className={cx('font-display text-[1.3rem] font-extrabold leading-none tracking-[-0.035em] text-ink', wordmarkClassName)}>{SITE_NAME}</span>
      ) : null}
    </span>
  )
}
