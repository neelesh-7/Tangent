import { lessonPath, type LessonLocation } from '../../content/index'
import { paths } from '../course/courseHelpers'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { StateScreen } from '../assessment/introParts'
import { BookIcon, ClockIcon } from '../ui/Icon'

/**
 * Friendly state for an unknown lesson id or a lesson whose practice isn't ready yet (no video yet: no content).
 * On the practice page it is the whole page (a huge title, like the other start screens); on the
 * worksheet it stays a panel inside the print frame.
 */
export function LessonUnavailable({ loc, what }: { loc: LessonLocation | undefined; what: 'practice' | 'worksheet' }) {
  const State = what === 'practice' ? StateScreen : EmptyState
  if (!loc) {
    return (
      <State level={1}
        icon={<BookIcon size={22} />}
        title="We couldn’t find that lesson"
        actions={
          <Button to={paths.units()} variant="primary">
            All units
          </Button>
        }
      >
        The link may be old or mistyped. You can find every lesson through the Units page.
      </State>
    )
  }
  const noun = what === 'worksheet' ? 'A printable worksheet' : 'Practice'
  return (
    <State level={1}
      icon={<ClockIcon size={22} />}
      title={`${noun} for “${loc.lesson.title}” is coming soon`}
      actions={
        <>
          <Button to={lessonPath(loc.lesson.id)} variant="primary">
            Go to the lesson
          </Button>
          <Button to={paths.units()} variant="secondary">
            {loc.course.code || loc.course.title} lessons
          </Button>
        </>
      }
    >
      Video coming soon. Practice for a lesson opens once its video is recorded. In the meantime, try a lesson that’s ready.
    </State>
  )
}
