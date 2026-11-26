import { useRef, type ReactNode } from 'react'
import { useReveal } from '../../lib/motion'
import { cx } from '../ui/cx'

/**
 * A section's huge title (imdday's "Lineup", "Timetable"), left-aligned to the content edge, rising
 * into place line by line as it scrolls in (useReveal; at once with motion reduced).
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
    <Tag ref={ref} id={id} className={cx('text-huge text-ink', className)}>
      {children}
    </Tag>
  )
}
