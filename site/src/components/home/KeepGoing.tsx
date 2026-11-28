import { useId, useRef } from 'react'
import type { Course } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import type { NextStep } from '../../lib/nextStep'
import type { ProgressState } from '../../lib/progress/types'
import { ExamCard, UpcomingExamCard, VECTORS_EXAM_TITLE } from '../course/AssessmentCards'
import { examInfo } from '../course/assessmentInfo'
import { AFTER_BROWSE, STAGE_PRESETS, useStageSection } from '../stage'

/** Keep going shows the course exam once it has questions, unless Up next already offers it. */
function showsExam(course: Course, step: NextStep | null): boolean {
  return examInfo(course).questions > 0 && step?.kind !== 'exam'
}

/**
 * Returning visitors: the course exam and, beside it, the Vectors exam as coming soon (owner, Nov 28),
 * as flat panels side by side with no visible title (its heading is for screen readers). Right after
 * the browse section, it takes the ring back to a calm setting for reading (STAGE_PRESETS.quiet:
 * large, dim, no unit labels, no cards opening), blending in over a longer scroll (AFTER_BROWSE) so
 * the covers turn calmly from facing the viewer.
 */
export function KeepGoing({ course, progress, step }: { course: Course; progress: ProgressState; step: NextStep | null }) {
  const titleId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const exam = showsExam(course, step)
  useStageSection(sectionRef, STAGE_PRESETS.quiet, AFTER_BROWSE)
  useStaggerIn(gridRef, { deps: [exam] })
  if (!exam) return null
  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="tg-home-pad pt-[calc(3.5rem+4vw)] pb-[calc(1rem+2vw)]">
      <h2 id={titleId} className="sr-only">
        Keep going
      </h2>
      <div ref={gridRef} className="grid gap-col-gap lg:grid-cols-2 lg:items-start">
        <ExamCard course={course} progress={progress} headingLevel={3} />
        <UpcomingExamCard title={VECTORS_EXAM_TITLE} note="Opens once the Vectors lessons are recorded." />
      </div>
    </section>
  )
}
