import { useCallback, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { getCourse } from '../content/index'
import type { Course } from '../content/types'
import { buildExam, courseReadyLessons, examBlueprint } from '../engine/assessments'
import { examBest } from '../components/course/assessmentInfo'
import { Breadcrumb } from '../components/layout/Breadcrumb'
import { LESSONS_CRUMB } from '../components/layout/crumbs'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { calculatorNote } from '../components/assessment/copy'
import { assessmentKeys } from '../components/assessment/storage'
import { TestIntro } from '../components/assessment/TestIntro'
import { TimedAssessment, type IntroRenderProps } from '../components/assessment/TimedAssessment'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { BookIcon } from '../components/ui/Icon'
import { useProgress } from '../lib/progress/store'

const TITLE = 'Practice exam'

/**
 * /exam/:courseId — the practice exam: one timed sitting with no pause, every skill of every
 * published lesson at least once (at most twice), one part per unit.
 */
export default function ExamPage() {
  const { courseId = '' } = useParams()
  const course = getCourse(courseId)
  useDocumentTitle(TITLE)

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <Breadcrumb items={[LESSONS_CRUMB, { label: TITLE }]} className="mb-4" />
      {!course || courseReadyLessons(course).length === 0 ? (
        <EmptyState
          level={1}
          icon={<BookIcon size={22} />}
          title="We couldn’t find that exam"
          actions={
            <Button to="/" variant="primary">
              Back to lessons
            </Button>
          }
        >
          The link may be old or mistyped. The practice exam is listed under “Test yourself” on the Lessons page.
        </EmptyState>
      ) : (
        <CourseExam key={course.id} course={course} />
      )}
    </div>
  )
}

function CourseExam({ course }: { course: Course }) {
  const progress = useProgress()
  const build = useCallback(() => buildExam(course), [course])
  const scope = useMemo(() => ({ kind: 'course' as const, id: course.id }), [course.id])
  const blueprint = useMemo(() => examBlueprint(course), [course])
  const partTitles = useMemo(() => Object.fromEntries(blueprint.parts.map((p) => [p.id, `Unit ${p.unitNumber}: ${p.title}`])), [blueprint])
  const best = examBest(progress, course)?.pct ?? null
  // what it covers, for the bar above the questions: "Unit 1: Derivatives" or "Units 1–3"
  const parts = blueprint.parts
  const covers =
    parts.length === 1 ? `Unit ${parts[0].unitNumber}: ${parts[0].title}` : parts.length > 1 ? `Units ${parts[0].unitNumber}–${parts[parts.length - 1].unitNumber}` : course.title

  const renderIntro = ({ draft, minutes, onStart, startError, notice }: IntroRenderProps) => (
    <TestIntro
      title={TITLE}
      questions={draft.length}
      minutes={minutes}
      facts={['One sitting', calculatorNote(blueprint.parts.map((p) => p.unitNumber))]}
      best={best}
      notice={notice}
      error={startError}
      startLabel="Start the exam"
      onStart={onStart}
    />
  )

  return (
    <TimedAssessment
      storageKey={assessmentKeys.exam(course.id)}
      mode="exam"
      scope={scope}
      build={build}
      minutes={blueprint.minutes}
      noun="exam"
      label={TITLE}
      title={covers}
      partTitles={partTitles}
      renderIntro={renderIntro}
    />
  )
}
