import type { ElementType, HTMLAttributes, ReactNode } from 'react'
import { cx } from '../ui/cx'

const widths = {
  narrow: 'max-w-3xl',
  default: 'max-w-6xl',
  wide: 'max-w-7xl',
} as const

/** Centred page column with responsive side padding (16 px on phones). */
export function Container({
  as: Tag = 'div',
  size = 'default',
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: ElementType; size?: keyof typeof widths; children?: ReactNode }) {
  return (
    <Tag className={cx('mx-auto w-full px-4 sm:px-6 lg:px-8', widths[size], className)} {...rest}>
      {children}
    </Tag>
  )
}
