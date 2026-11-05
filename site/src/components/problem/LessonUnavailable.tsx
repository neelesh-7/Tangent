import { lessonPath, type LessonLocation } from '../../content/index'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { BookIcon, ClockIcon } from '../ui/Icon'

/** Friendly state for an unknown lesson id or a lesson whose practice isn't ready yet (no video yet: no content). */
export function LessonUnavailable({ loc, what }: { loc: LessonLocation | undefined; what: 'practice' | 'worksheet' }) {
  if (!loc) {
    return (
      <EmptyState level={1}
        icon={<BookIcon size={22} />}
        title="We couldn’t find that lesson"
        actions={
          <Button to="/courses" variant="primary">
            Browse courses
          </Button>
        }
      >
        The link may be old or mistyped. Pick a lesson from the course page instead.
      </EmptyState>
    )
  }
  const noun = what === 'worksheet' ? 'A printable worksheet' : 'Practice'
  return (
    <EmptyState level={1}
      icon={<ClockIcon size={22} />}
      title={`${noun} for “${loc.lesson.title}” is coming soon`}
      actions={
        <>
          <Button to={lessonPath(loc.lesson.id)} variant="primary">
            Go to the lesson
          </Button>
          <Button to={`/course/${loc.course.slug}`} variant="secondary">
            {loc.course.code || loc.course.title} lessons
          </Button>
        </>
      }
    >
      Video coming soon. Practice for a lesson opens once its video is recorded. In the meantime, try a lesson that’s ready.
    </EmptyState>
  )
}
