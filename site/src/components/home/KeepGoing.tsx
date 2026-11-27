import { useId, useRef } from 'react'
import type { Course } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import type { NextStep } from '../../lib/nextStep'
import type { ProgressState } from '../../lib/progress/types'
import { ChallengeCard, ExamCard } from '../course/AssessmentCards'
import { challengeInfo, examInfo } from '../course/assessmentInfo'
import { AFTER_BROWSE, STAGE_PRESETS, useStageSection } from '../stage'
import { SectionTitle } from './SectionTitle'

/** Whether Keep going has anything to show: the challenge once unlocked, the exam once it has questions, never what Up next already offers. */
function keepGoingCards(course: Course, progress: ProgressState, step: NextStep | null): { exam: boolean; challenge: boolean } {
  return {
    exam: examInfo(course).questions > 0 && step?.kind !== 'exam',
    challenge: step?.kind !== 'challenge' && challengeInfo(progress, course).unlocked,
  }
}

/**
 * Returning visitors: the mastery challenge (once unlocked) and the course exam, as flat panels side
 * by side. Right after the browse section, it takes the ring back to a calm setting for reading
 * (STAGE_PRESETS.quiet: large, dim, no unit labels, no cards opening), blending in over a longer
 * scroll (AFTER_BROWSE) so the covers turn calmly from facing the viewer.
 */
export function KeepGoing({ course, progress, step }: { course: Course; progress: ProgressState; step: NextStep | null }) {
  const titleId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const show = keepGoingCards(course, progress, step)
  useStageSection(sectionRef, STAGE_PRESETS.quiet, AFTER_BROWSE)
  useStaggerIn(gridRef, { deps: [show.exam, show.challenge] })
  if (!show.exam && !show.challenge) return null
  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="tg-home-pad pt-[calc(3.5rem+4vw)] pb-[calc(1rem+2vw)]">
      <SectionTitle id={titleId}>Keep going</SectionTitle>
      <div ref={gridRef} className="mt-[calc(1.5rem+2vw)] grid gap-col-gap lg:grid-cols-2 lg:items-start">
        {show.challenge ? <ChallengeCard course={course} progress={progress} /> : null}
        {show.exam ? <ExamCard course={course} progress={progress} headingLevel={3} /> : null}
      </div>
    </section>
  )
}
