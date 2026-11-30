// Layout pieces for My progress, Settings, Account and Privacy (docs/REDESIGN.md section 6): the
// imdday grid of a narrow label column, a wide content column and an arrow column, with 1 px lines.
import { useId, useRef, type ReactNode } from 'react'
import { useReveal } from '../../lib/motion'
import { cx } from './styles'

/**
 * A section of My progress: its title in the medium size at the content edge (owner, Nov 28: the
 * titles much smaller and no line of description under them), rising into place line by line as it
 * scrolls in (at once with motion reduced), then its rows.
 */
export function PageSection({
  title,
  children,
}: {
  /** plain text (the reveal splits it into lines) */
  title: string
  children: ReactNode
}) {
  const id = useId()
  const ref = useRef<HTMLHeadingElement>(null)
  useReveal(ref, { deps: [title] })
  return (
    <section aria-labelledby={id} className="mt-[calc(3rem+3vw)]">
      <h2 ref={ref} id={id} className="min-w-0 text-medium text-ink">
        {title}
      </h2>
      <div className="mt-[calc(1rem+1vw)]">{children}</div>
    </section>
  )
}

/**
 * Where a SideSection's title sits. The title is a section title, so it takes the medium size at
 * every width (owner, Nov 28), never the smaller label size. In that size a word like "Anonymous"
 * only fits the left label column from about 1,250 px, so below 85rem (1,360 px) the title sits
 * above its content, as on a phone, and never breaks inside a word; from 85rem it is in the left
 * column with the content beside it. (personalPages.test.ts checks these classes on every page.)
 */
export const SIDE_SECTION_GRID = 'grid grid-cols-1 gap-y-5 min-[85rem]:grid-cols-[var(--left-col)_minmax(0,1fr)] min-[85rem]:gap-x-col-gap'
export const SIDE_SECTION_TITLE = 'min-w-0 text-medium text-ink [overflow-wrap:anywhere]'

/**
 * A group of settings, or a part of a long text: a 1 px line above, its title in the medium size
 * (above the content below 85rem, in the left label column from there: SIDE_SECTION_GRID), and the
 * content beside it or under it. Settings and Privacy use it.
 */
export function SideSection({
  title,
  description,
  children,
  bodyClassName,
}: {
  title: string
  /** a line at the top of the content column */
  description?: ReactNode
  children: ReactNode
  bodyClassName?: string
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cx(SIDE_SECTION_GRID, 'border-t border-line py-row-pad')}>
      <h2 id={id} className={SIDE_SECTION_TITLE}>
        {title}
      </h2>
      <div className="min-w-0">
        {description ? <p className="mb-6 max-w-[62ch] text-body text-muted">{description}</p> : null}
        <div className={bodyClassName}>{children}</div>
      </div>
    </section>
  )
}

/**
 * One call to action as a row (the home page's account strip): an icon in the label column, a
 * title and a line of text, and the buttons in the arrow column (under the text on a phone).
 */
export function ActionRow({
  icon,
  title,
  titleAs: Title = 'p',
  children,
  action,
  className,
}: {
  icon: ReactNode
  title?: ReactNode
  titleAs?: 'h2' | 'h3' | 'p'
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cx('grid-row-cols items-start py-row-pad max-md:grid-cols-[var(--left-col)_minmax(0,1fr)]', className)}>
      <span aria-hidden="true" className="grid size-11 place-items-center rounded-full border border-line-strong text-ink">
        {icon}
      </span>
      <div className="min-w-0 self-center">
        {title ? <Title className="text-medium text-ink">{title}</Title> : null}
        {children ? <div className={cx('max-w-[62ch] text-body text-muted', title ? 'mt-2' : undefined)}>{children}</div> : null}
      </div>
      {/* the arrow column is as narrow as its content: w-max keeps a button's label on one line there */}
      {action ? <div className="col-start-2 mt-5 flex flex-wrap gap-3 md:col-start-3 md:mt-0 md:w-max md:self-center">{action}</div> : null}
    </div>
  )
}
