import type { ElementType, HTMLAttributes, ReactNode } from 'react'
import { cx } from '../ui/cx'

/**
 * imdday's grid: every page starts at the same left edge as the header, on the same fluid side
 * padding (--pad: 16 px on a phone, 9rem at most). The sizes only cap how wide the content may
 * get, padding not included:
 *   wide: the header, the footer and full-grid pages, 110rem (centred on very wide screens)
 *   default: the full grid, like wide, up to 1535 px; 72rem from 1536 px (2xl)
 *   narrow: a reading column of 48rem
 * The two smaller sizes keep the wide grid's left edge (they are not centred), so a page's title
 * sits under the logo at every width.
 *
 * Why default waits for 2xl: a 72rem cap starts to bite at 1435 px, so from there to about 1500 px
 * a page's right edge stopped a few pixels short of the header's (4 px at 1440), which reads as a
 * mistake. Below 1536 px default pages now end exactly where the header ends; from 1536 px the cap
 * leaves them 96 px or more short of it, which reads as the reading width it is.
 */
const widths = {
  narrow: 'max-w-[calc(48rem+2*var(--pad))]',
  default: 'max-w-[calc(110rem+2*var(--pad))] 2xl:max-w-[calc(72rem+2*var(--pad))]',
  wide: 'max-w-[calc(110rem+2*var(--pad))]',
} as const

/** the wide grid's left margin: 0 until the screen is wider than 110rem of content */
const gridLeft = 'mr-auto ml-[max(0px,calc((100%_-_110rem)_/_2_-_var(--pad)))]'

/** A page column on the site's grid (see `widths`). */
export function Container({
  as: Tag = 'div',
  size = 'default',
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: ElementType; size?: keyof typeof widths; children?: ReactNode }) {
  return (
    <Tag className={cx('w-full px-pad', widths[size], size === 'wide' ? 'mx-auto' : gridLeft, className)} {...rest}>
      {children}
    </Tag>
  )
}
