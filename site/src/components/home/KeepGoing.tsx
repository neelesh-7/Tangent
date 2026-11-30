import { useId, useRef } from 'react'
import type { Course } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import type { NextStep } from '../../lib/nextStep'
import type { ProgressState } from '../../lib/progress/types'
import { ExamCard, UpcomingExamCard, VECTORS_EXAM_TITLE } from '../course/AssessmentCards'
import { AFTER_BROWSE, STAGE_PRESETS, useStageSection } from '../stage'

export interface KeepGoingProps {
  course: Course
  progress: ProgressState
  /** Up next's step. Keep going shows both cards whatever it is, the exam included (owner, Nov 28: both cards). */
  step?: NextStep | null
}

/**
 * Returning visitors: the course exam and, beside it, the Vectors exam as coming soon (owner, Nov 28),
 * always both, side by side from 768 px up like the two columns of How Tangent works, with no
 * visible title (its heading is for screen readers). Right after the browse section, it takes the
 * ring back to a calm setting for reading (STAGE_PRESETS.quiet: large, dim, no unit labels, no
 * cards opening), blending in over a longer scroll (AFTER_BROWSE) so the covers turn calmly from
 * facing the viewer.
 */
export function KeepGoing({ course, progress }: KeepGoingProps) {
  const titleId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  useStageSection(sectionRef, STAGE_PRESETS.quiet, AFTER_BROWSE)
  useStaggerIn(gridRef)
  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="tg-home-pad pt-[calc(3.5rem+4vw)] pb-[calc(1rem+2vw)]">
      <h2 id={titleId} className="sr-only">
        Keep going
      </h2>
      <div ref={gridRef} className="grid gap-x-col-gap gap-y-[calc(2rem+2vw)] md:grid-cols-2">
        <ExamCard course={course} progress={progress} headingLevel={3} />
        <UpcomingExamCard title={VECTORS_EXAM_TITLE} note="Opens once the Vectors lessons are recorded." />
      </div>
    </section>
  )
}
