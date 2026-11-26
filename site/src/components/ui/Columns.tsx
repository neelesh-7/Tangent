import { useRef, type ReactNode } from 'react'
import { useParallax } from '../../lib/motion'
import { cx } from './cx'

export interface ColumnItem {
  /** stable key; defaults to the position */
  id?: string
  /** the column title, in the medium size */
  title: ReactNode
  /** the column text (a string becomes a paragraph) */
  body: ReactNode
  /**
   * Parallax speed (data-speed): 0.9 lags behind the page, 1.1 runs ahead, 1 stays put. Only from
   * 768 px up and only when motion is allowed; leave it out for a column that does not drift.
   */
  speed?: number
}

export interface ColumnsProps {
  /** two or three columns */
  items: ColumnItem[]
  /** heading level of the column titles; default 3 */
  level?: 2 | 3 | 4
  /** start at the rows' title column (left column plus gap), as imdday's columns do */
  offset?: boolean
  className?: string
}

/**
 * Two or three columns of a medium title over body text (imdday's "Getting there"; Tangent's
 * "How Tangent works"). They stack on phones, sit side by side from 768 px (three columns from
 * 1024 px, the third under the first two in between), and drift at their own speeds when given one.
 */
export function Columns({ items, level = 3, offset, className }: ColumnsProps) {
  const Heading = level === 2 ? 'h2' : level === 3 ? 'h3' : 'h4'
  const ref = useRef<HTMLDivElement>(null)
  const drifts = items.some((item) => typeof item.speed === 'number')
  // the ref is only attached when a column drifts, so a still set never loads GSAP for nothing
  useParallax(ref, { deps: [items.map((item) => item.speed ?? '').join(',')] })

  return (
    <div
      ref={drifts ? ref : undefined}
      className={cx(
        'grid grid-cols-1 gap-x-col-gap gap-y-10',
        items.length >= 3 ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2',
        offset && 'pl-[calc(var(--left-col)+var(--col-gap))]',
        className,
      )}
    >
      {items.map((item, i) => (
        <div key={item.id ?? i} data-speed={item.speed} className="min-w-0">
          <Heading className="text-medium text-ink">{item.title}</Heading>
          {typeof item.body === 'string' ? <p className="mt-4 text-body text-muted">{item.body}</p> : <div className="mt-4 text-body text-muted">{item.body}</div>}
        </div>
      ))}
    </div>
  )
}
