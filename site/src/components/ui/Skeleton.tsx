import type { CSSProperties } from 'react'
import { cx } from './cx'

export interface SkeletonProps {
  className?: string
  /** "text" lines are short and rounded; "block" fills the box */
  shape?: 'block' | 'text' | 'circle'
  style?: CSSProperties
}

/** Shimmering placeholder while something loads. Hidden from assistive tech. */
export function Skeleton({ className, shape = 'block', style }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      style={style}
      className={cx(
        'skeleton-shimmer block',
        shape === 'circle' ? 'rounded-full' : shape === 'text' ? 'h-3.5 rounded-full' : 'rounded-card',
        className,
      )}
    />
  )
}
