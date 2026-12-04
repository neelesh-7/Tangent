import type { Course, Unit } from '../../content/types'
import { paths } from '../course/courseHelpers'
import { Container } from '../layout/Container'
import { Button } from '../ui/Button'
import { ClockIcon } from '../ui/Icon'
import { StateScreen } from './introParts'

const hasRecorded = (lessons: readonly { status: string }[]) => lessons.some((l) => l.status === 'ready')

/**
 * /test/<unit> while the unit test has no questions. Its questions come from the practice of the
 * unit's recorded lessons, and a lesson published from the admin dashboard has a video and no
 * practice: then the page says the test opens once a lesson has practice questions, never that
 * nothing is recorded (the lesson is right there on the unit page). Before anything in the unit is
 * recorded it says that instead.
 */
export function UnitTestLocked({ course, unit }: { course: Course; unit: Unit }) {
  const name = `Unit ${unit.number}: ${unit.title}`
  const recorded = hasRecorded(unit.lessons)
  return (
    <Container>
      <StateScreen
        level={1}
        icon={<ClockIcon size={22} />}
        title={recorded ? 'This unit test isn’t open yet' : 'Unit test unlocks when lessons are recorded'}
        actions={
          <>
            <Button to={paths.unit(course, unit)} variant="primary">
              Go to Unit {unit.number}
            </Button>
            <Button to={paths.course(course)} variant="secondary">
              {course.code || course.title} lessons
            </Button>
          </>
        }
      >
        {recorded
          ? `The unit test opens once a lesson in ${name} has practice questions.`
          : `None of the lessons in ${name} has a video yet. The test will cover each lesson once its video is recorded.`}
      </StateScreen>
    </Container>
  )
}

/** /exam/<course> while the exam has no questions: the same two cases as a unit test, for the whole course. */
export function ExamLocked({ course }: { course: Course }) {
  const recorded = hasRecorded(course.units.flatMap((u) => u.lessons))
  return (
    <Container>
      <StateScreen
        level={1}
        icon={<ClockIcon size={22} />}
        title={recorded ? 'The exam isn’t open yet' : 'The exam unlocks when lessons are recorded'}
        actions={
          <Button to={paths.course(course)} variant="primary">
            {course.code || course.title} lessons
          </Button>
        }
      >
        {recorded
          ? `The exam opens once a lesson in ${course.title} has practice questions.`
          : `No lesson in ${course.title} has a video yet. The exam will cover each lesson once its video is recorded.`}
      </StateScreen>
    </Container>
  )
}
