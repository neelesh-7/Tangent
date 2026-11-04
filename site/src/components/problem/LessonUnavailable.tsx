import { lessonPath, type LessonLocation } from '../../content/index'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { BookIcon, ClockIcon } from '../ui/Icon'

/** Friendly state for an unknown lesson id or a lesson whose practice/quiz isn't ready yet. */
export function LessonUnavailable({ loc, what }: { loc: LessonLocation | undefined; what: 'practice' | 'quiz' | 'worksheet' }) {
  if (!loc) {
    return (
      <EmptyState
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
  const noun = what === 'quiz' ? 'The quiz' : what === 'worksheet' ? 'A printable worksheet' : 'Practice'
  return (
    <EmptyState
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
      We’re still building this one. In the meantime, try a lesson that’s ready.
    </EmptyState>
  )
}
