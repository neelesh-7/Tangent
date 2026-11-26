import type { ElementType, HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** element to render; default "div" */
  as?: ElementType
  /** inner padding preset; default "md" */
  padding?: 'none' | 'sm' | 'md' | 'lg'
  /** hover and focus states, for cards that contain a stretched link */
  interactive?: boolean
  /** "raised": the panel with a hairline shadow under it; "flat": the panel alone; "muted": surface-2 */
  tone?: 'raised' | 'flat' | 'muted'
  children?: ReactNode
}

const paddings = { none: '', sm: 'p-4', md: 'p-5 sm:p-6', lg: 'p-6 sm:p-8' } as const
// flat panels in the imdday look: a 1 px line, no heavy shadow; raised keeps a one-pixel shadow so
// it still reads apart from flat
const CARD_TONES = {
  raised: 'border border-line bg-surface shadow-[0_1px_0_rgb(0_0_0/0.12)]',
  flat: 'border border-line bg-surface',
  muted: 'border border-line bg-surface-2',
} as const

/** An interactive card answers the pointer with its border and a tint, never by lifting. */
const CARD_INTERACTIVE =
  'transition-[background-color,border-color] duration-200 ease-out hover:border-field hover:bg-surface-2 focus-within:border-brand-500'

/** A flat panel with a 1 px border (the card radius). */
export function Card({ as: Tag = 'div', padding = 'md', interactive, tone = 'raised', className, children, ...rest }: CardProps) {
  return (
    <Tag className={cx('relative rounded-card', CARD_TONES[tone], paddings[padding], interactive && CARD_INTERACTIVE, className)} {...rest}>
      {children}
    </Tag>
  )
}
