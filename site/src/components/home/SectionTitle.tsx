import { useRef, type ReactNode } from 'react'
import { useParallax, useReveal } from '../../lib/motion'
import { cx } from '../ui/cx'

/**
 * How fast a section's title moves with the scroll (lib/motion parallax, data-speed): a little
 * slower than the page, so it is at most about 3% of the screen's height off its place (29 px at
 * 900 px tall, 32 at 1024), less than the gap to the text under it (1.5rem + 2vw: 39 px at 768 px
 * wide), which keeps its place.
 */
export const TITLE_SPEED = '0.94'

/**
 * A section's title (imdday's "Lineup", "Timetable"), left-aligned to the content edge, rising into
 * place line by line as it scrolls in (useReveal; at once with motion reduced). Owner, Nov 28: "make
 * all these title size much smaller", down from the huge size: a section's h2 or h3 is the medium
 * size; as a page's own title (the Units page's h1) it is the large size, like every page title
 * (PageHeader).
 *
 * A section's title also drifts with the scroll (parallax, docs/REDESIGN.md section 4): its wrapper
 * moves a little slower than the page from 768 px up, never with motion reduced. Only the title: the
 * text under it, which a student reads, stays still. A page's own title (h1) stays put, as every
 * page title does.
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
  const driftRef = useRef<HTMLDivElement>(null)
  useReveal(ref)
  // (the parallax moves the wrapper, the reveal the heading's lines: never the same element's transform)
  useParallax(driftRef)
  const heading = (
    <Tag ref={ref} id={id} className={cx(Tag === 'h1' ? 'text-large' : 'text-medium', 'text-ink', className)}>
      {children}
    </Tag>
  )
  if (Tag === 'h1') return heading
  return (
    <div ref={driftRef} data-speed={TITLE_SPEED}>
      {heading}
    </div>
  )
}
