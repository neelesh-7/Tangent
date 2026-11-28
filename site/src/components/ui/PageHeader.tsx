import { useRef, type ReactNode } from 'react'
import { useReveal } from '../../lib/motion'
import { cx } from './cx'

export interface PageHeaderProps {
  /** a short label in the left column on wide screens, above the title on phones ("Lesson 1.5") */
  eyebrow?: ReactNode
  /** the page title, in the large size; pass a string so a new title re-runs its reveal */
  title: ReactNode
  /**
   * "page" (default): the large size at every width, for page titles (owner, Nov 28: "make all
   * these title size much smaller", down from the huge size). "large" for long names such as a
   * unit's title: the same large size from 640 px up but the medium size on phones, so
   * "Derivatives of Exponential & Logarithmic Functions" takes two lines at 375 px instead of four
   */
  titleSize?: 'page' | 'large'
  /** heading level of the title; default 1 */
  level?: 1 | 2 | 3
  /** a line or two under the title (a string becomes a paragraph) */
  description?: ReactNode
  /** "body" (default) for running text, "medium" for a short lead */
  descriptionSize?: 'body' | 'medium'
  /** buttons or links under the description */
  actions?: ReactNode
  /** anything else that belongs to the header (chips, meta), under the description */
  children?: ReactNode
  /** id for the title, for aria-labelledby */
  titleId?: string
  /** reveal the title line by line as it scrolls in; default true (motion settings still apply) */
  reveal?: boolean
  className?: string
}

/**
 * The shared page title block (docs/REDESIGN.md section 3): on wide screens it sits on the imdday
 * grid, the eyebrow in the left label column and the title in the wide column (without an
 * eyebrow the title starts at the content edge, like imdday's section titles); on phones
 * everything stacks. The title rises into place line by line (useReveal) unless motion is reduced,
 * when it is simply there. Put it inside the page's Container: it brings no side padding.
 */
/**
 * The "large" title size: medium on phones, large from 640 px up. Exported so a page with a large
 * title sets its own section titles in it too and none of them outgrows the h1 (the Unit page).
 */
export const LARGE_TITLE = 'text-medium sm:text-large'

/** The title's type size for each `titleSize`. */
const TITLE_SIZE = { page: 'text-large', large: LARGE_TITLE } as const

export function PageHeader({
  eyebrow,
  title,
  titleSize = 'page',
  level = 1,
  description,
  descriptionSize = 'body',
  actions,
  children,
  titleId,
  reveal = true,
  className,
}: PageHeaderProps) {
  const Heading = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3'
  const titleRef = useRef<HTMLHeadingElement>(null)
  const text = typeof title === 'string' || typeof title === 'number' ? String(title) : null
  // a new title reverts the split and splits the new text (see reveal() in lib/motion/presets.ts)
  useReveal(titleRef, { deps: [text, reveal] })

  const shows = (node: ReactNode) => node !== undefined && node !== null && node !== false && node !== ''
  const hasEyebrow = shows(eyebrow)
  const hasDescription = shows(description)
  const hasChildren = shows(children)
  const hasActions = shows(actions)
  // the column the title and everything under it take on wide screens
  const column = hasEyebrow ? 'md:col-start-2' : 'md:col-span-2'
  const descriptionClass = cx(descriptionSize === 'medium' ? 'max-w-[34ch] text-medium' : 'max-w-[62ch] text-body', 'text-muted')

  return (
    <div
      className={cx(
        'grid grid-cols-1 gap-y-3 pb-row-pad pt-[calc(var(--row-pad)*1.75)] md:grid-cols-[var(--left-col)_minmax(0,1fr)] md:gap-x-col-gap md:gap-y-6',
        className,
      )}
    >
      {hasEyebrow ? <p className="text-label text-muted md:row-start-1 md:pt-[0.12em]">{eyebrow}</p> : null}
      <Heading ref={reveal ? titleRef : undefined} id={titleId} className={cx(TITLE_SIZE[titleSize], 'text-ink md:row-start-1', column)}>
        {title}
      </Heading>
      {hasDescription || hasChildren || hasActions ? (
        <div className={cx('mt-2 min-w-0 md:mt-0', column)}>
          {hasDescription ? typeof description === 'string' ? <p className={descriptionClass}>{description}</p> : <div className={descriptionClass}>{description}</div> : null}
          {hasChildren ? <div className={hasDescription ? 'mt-5' : undefined}>{children}</div> : null}
          {hasActions ? <div className={cx('flex flex-wrap items-center gap-3', (hasDescription || hasChildren) && 'mt-6')}>{actions}</div> : null}
        </div>
      ) : null}
    </div>
  )
}
