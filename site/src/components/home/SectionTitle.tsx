import { useRef, type ReactNode } from 'react'
import { useReveal } from '../../lib/motion'
import { cx } from '../ui/cx'

/**
 * A section's title (imdday's "Lineup", "Timetable"), left-aligned to the content edge, rising into
 * place line by line as it scrolls in (useReveal; at once with motion reduced). Owner, Nov 28: "make
 * all these title size much smaller", down from the huge size: a section's h2 or h3 is the medium
 * size; as a page's own title (the Units page's h1) it is the large size, like every page title
 * (PageHeader).
 */
export function SectionTitle({
  id,
  as: Tag = 'h2',
  className,
  children,
}: {
  id?: string
  as?: 'h1' | 'h2' | 'h3'
  className?: string
  /** plain text only (the reveal splits it into lines) */
  children: ReactNode
}) {
  const ref = useRef<HTMLHeadingElement>(null)
  useReveal(ref)
  return (
    <Tag ref={ref} id={id} className={cx(Tag === 'h1' ? 'text-large' : 'text-medium', 'text-ink', className)}>
      {children}
    </Tag>
  )
}
