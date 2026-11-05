import { lessonPath, type LessonLocation } from '../../content/index'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { BookIcon } from '../ui/Icon'

/** Friendly state for an unknown lesson id, or a lesson that has no practice set (so no worksheet either). */
export function LessonUnavailable({ loc, what }: { loc: LessonLocation | undefined; what: 'practice' | 'worksheet' }) {
  if (!loc) {
    return (
      <EmptyState
        level={1}
        icon={<BookIcon size={22} />}
        title="We couldn’t find that lesson"
        actions={
          <Button to="/" variant="primary">
            Back to lessons
          </Button>
        }
      >
        The link may be old or mistyped. Pick a lesson from the list instead.
      </EmptyState>
    )
  }
  return (
    <EmptyState
      level={1}
      icon={<BookIcon size={22} />}
      title={what === 'worksheet' ? `“${loc.lesson.title}” has no worksheet` : `“${loc.lesson.title}” has no practice questions`}
      actions={
        <Button to={lessonPath(loc.lesson.id)} variant="primary">
          Back to the lesson
        </Button>
      }
    >
      Watch the lesson and read its notes instead.
    </EmptyState>
  )
}
