import { useCallback, useMemo } from 'react'
import { courseIdFromKey } from '../content'
import { useParams } from 'react-router-dom'
import { getCourse } from '../content/index'
import type { Course } from '../content/types'
import { buildExam, courseReadyLessons, examBlueprint } from '../engine/assessments'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { paths, unitOf } from '../components/course/courseHelpers'
import { Container } from '../components/layout/Container'
import { AssessmentIntro, type IntroSectionRow } from '../components/assessment/AssessmentIntro'
import { ExamLocked } from '../components/assessment/LockedScreens'
import { StateScreen } from '../components/assessment/introParts'
import { coverageHeading, EXAM_NAME, examConventions, timedRules, timeNote } from '../components/assessment/copy'
import { assessmentKeys } from '../components/assessment/storage'
import { TimedAssessment, type IntroRenderProps } from '../components/assessment/TimedAssessment'
import { CategoryName } from '../components/problem/Marks'
import { Button } from '../components/ui/Button'
import { BookIcon } from '../components/ui/Icon'
import { useSlugRedirect } from './slugRedirect'

/**
 * /exam/:courseId — the course exam, "Calculus Final Exam" (EXAM_NAME): one ~90-minute sitting with
 * no pause, at least one question on every recorded lesson, one part per unit. While the course is
 * only partly recorded it says which lessons it covers (and is shorter when there isn't enough to
 * fill 90 minutes). Until a recorded lesson has practice questions it has none, and the page says
 * it opens once one has (ExamLocked). An old link with the course's id moves to the slug address
 * (useSlugRedirect).
 */
export default function ExamPage() {
  const { courseId: courseParam = '' } = useParams()
  const courseId = courseIdFromKey(courseParam)
  const course = getCourse(courseId)
  useDocumentTitle(course ? EXAM_NAME : 'Final exam')
  const redirect = useSlugRedirect(course ? paths.exam(course.id) : undefined)
  if (redirect) return redirect

  // focus mode, on the site's grid; the running exam brings its own page column (its status bar spans the screen)
  return (
    <div className="pb-[calc(3rem+4vw)]">
      {!course ? (
        <Container>
          <StateScreen
            level={1}
            icon={<BookIcon size={22} />}
            title="We couldn’t find that final exam"
            actions={
              <Button to={paths.units()} variant="primary">
                All units
              </Button>
            }
          >
            The link may be old or mistyped. Start again from the Units page.
          </StateScreen>
        </Container>
      ) : courseReadyLessons(course).length === 0 ? (
        // no questions yet: no lesson with practice (a lesson published from the admin dashboard has none), or nothing recorded
        <ExamLocked course={course} />
      ) : (
        <CourseExam key={course.id} course={course} />
      )}
    </div>
  )
}

function CourseExam({ course }: { course: Course }) {
  const build = useCallback(() => buildExam(course), [course])
  const scope = useMemo(() => ({ kind: 'course' as const, id: course.id }), [course.id])
  const blueprint = useMemo(() => examBlueprint(course), [course])
  const partTitles = useMemo(() => Object.fromEntries(blueprint.parts.map((p) => [p.id, `Unit ${p.unitNumber}: ${p.title}`])), [blueprint])
  const ready = courseReadyLessons(course)
  const allLessons = course.units.reduce((n, u) => n + u.lessons.length, 0)
  const label = `${course.code ? `${course.code} ` : ''}exam`

  const renderIntro = ({ draft, layout, minutes, marks, onStart, startError, notice }: IntroRenderProps) => {
    const sections: IntroSectionRow[] = layout.parts.flatMap((part) => [
      { key: `part-${part.id}`, title: `Part ${part.number} · ${part.title}`, questions: part.indices.length, marks: part.marks },
      ...part.sections.map((sec) => ({
        key: sec.key,
        letter: sec.letter,
        title: <CategoryName category={sec.category} />,
        questions: sec.indices.length,
        marks: sec.marks,
        nested: true,
      })),
    ])
    const note = timeNote(minutes, blueprint.targetMinutes, 'exam', blueprint.partial, draft.length <= blueprint.skills)
    return (
      <AssessmentIntro
        back={{ to: paths.course(course), label: course.title }}
        eyebrow={`${course.code ? `${course.code} · ` : ''}Final exam`}
        title={EXAM_NAME}
        lead="Every recorded lesson, in one timed sitting like the final exam. One part per unit, with Ontario sections and marks."
        notice={notice}
        questions={draft.length}
        marks={marks}
        minutes={minutes}
        coverage={{
          heading: coverageHeading(ready.length, allLessons, 'course'),
          lessons: ready.map((l) => {
            const unit = unitOf(course, l.id)
            return { id: l.id, title: unit ? `Unit ${unit.number} · ${l.title}` : l.title, href: unit ? paths.lesson(course, unit, l) : undefined }
          }),
          note: blueprint.partial ? 'Lessons without a video yet aren’t on the exam. More questions appear as lessons are recorded.' : undefined,
        }}
        sections={sections}
        sectionsHeading="Parts"
        rules={[...examConventions(blueprint.parts.map((p) => p.unitNumber)), ...timedRules('exam')]}
        startLabel="Start the exam"
        onStart={onStart}
        error={startError}
      >
        {note ? <p className="mt-8 max-w-[62ch] text-body text-muted">{note}</p> : null}
      </AssessmentIntro>
    )
  }

  return (
    <TimedAssessment
      storageKey={assessmentKeys.exam(course.id)}
      mode="exam"
      scope={scope}
      build={build}
      minutes={blueprint.minutes}
      noun="exam"
      label={label.charAt(0).toUpperCase() + label.slice(1)}
      // the results' h1 reads "Exam results: Calculus Final Exam", the running exam's bar "Exam · Calculus Final Exam"
      title={EXAM_NAME}
      partTitles={partTitles}
      course={course}
      back={{ to: paths.course(course), label: `Back to ${course.code || course.title}` }}
      renderIntro={renderIntro}
    />
  )
}
