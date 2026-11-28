import { getLesson } from '../../content/index'
import { paths } from '../course/courseHelpers'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { PencilIcon } from '../ui/Icon'
import { RewatchLink } from './FeedbackPanel'
import { missedLine, type MissedLesson } from './missedLessons'

/**
 * "Go over these": each lesson a missed question came from, with the questions' numbers, a way back
 * to the moment in the video where each is worked, and the lesson's practice. The lesson whose
 * practice this already is (`current`) gets no practice button: "Practice again" sits above.
 */
export function GoOverLessons({ lessons, current, className }: { lessons: readonly MissedLesson[]; current?: string | null; className?: string }) {
  if (lessons.length === 0) return null
  return (
    <ul role="list" className={cx('divide-y divide-line border-y border-line', className)}>
      {lessons.map((m) => {
        const loc = getLesson(m.lessonId)
        const practice = loc?.lesson.practice && m.lessonId !== current
        return (
          // the lesson over its ways back (a rewatch link's label can be long): stacked at every width
          <li key={m.lessonId} className="flex flex-col gap-2 py-4">
            <div className="min-w-0">
              <p className="text-body font-medium text-ink">{loc?.lesson.title ?? 'This lesson'}</p>
              <p className="text-body text-muted">{missedLine(m.questions)}</p>
            </div>
            {/* one moment per line (a set can miss several), then the lesson's practice */}
            {m.moments.length > 0 || practice ? (
              <div className="flex flex-col items-start gap-1">
                {m.moments.map((v) => (
                  <RewatchLink key={`${v.lessonId}@${v.t}`} video={v} />
                ))}
                {practice ? (
                  <Button to={paths.practice(m.lessonId)} size="md" variant="secondary" leading={<PencilIcon size={18} />} className="mt-2">
                    Practice the lesson
                  </Button>
                ) : null}
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
