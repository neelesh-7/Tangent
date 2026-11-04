import type { ElementType, HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** element to render; default "div" */
  as?: ElementType
  /** inner padding preset; default "md" */
  padding?: 'none' | 'sm' | 'md' | 'lg'
  /** hover lift + pointer, for cards that contain a stretched link */
  interactive?: boolean
  /** "raised" adds the card shadow; "flat" is border only; "muted" uses surface-2 */
  tone?: 'raised' | 'flat' | 'muted'
  children?: ReactNode
}

const paddings = { none: '', sm: 'p-4', md: 'p-5 sm:p-6', lg: 'p-6 sm:p-8' } as const
const tones = {
  raised: 'border border-line bg-surface shadow-card',
  flat: 'border border-line bg-surface',
  muted: 'border border-line bg-surface-2',
} as const

/** Rounded surface with a hairline border (14 px radius). */
export function Card({ as: Tag = 'div', padding = 'md', interactive, tone = 'raised', className, children, ...rest }: CardProps) {
  return (
    <Tag
      className={cx(
        'relative rounded-card',
        tones[tone],
        paddings[padding],
        interactive &&
          'transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift focus-within:border-brand-400',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
