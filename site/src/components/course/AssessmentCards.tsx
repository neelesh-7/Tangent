import { Fragment, type ReactNode } from 'react'
import type { Course } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { examBest, examInfo, formatDuration, levelLabel, shortDate } from './assessmentInfo'
import { assessmentKeys, resumeLabel, runningAssessment } from '../assessment/storage'
// the home rows import this file's exam title; the lock reason is only read inside ExamCard, so the loop is safe
import { examLockReason } from '../home/testRows'
import { paths } from './courseHelpers'

/** The course exam's name on its card and in Tests and exam (owner, Nov 28). */
export const CALCULUS_EXAM_TITLE = 'Practice Calculus Final Exam'
/** The Vectors exam, shown as coming soon until its lessons are recorded (owner, Nov 28). */
export const VECTORS_EXAM_TITLE = 'Practice Vectors Final Exam'

/** The small capitals over both cards, like the column names of How Tangent works. */
const EYEBROW = 'Final exam'

/**
 * One exam card in the home page's grammar (docs/REDESIGN.md section 3): the eyebrow in small
 * capitals, then, between two 1 px lines, the title at the medium size, one line of facts and the
 * white pill when there is one. Transparent, so its white text sits on the 3D ring with the page's
 * soft shadow (home.css). The card fills its grid cell and the lined box grows with it, so two
 * cards side by side end on the same line.
 */
function ExamPanel({
  title,
  badge,
  action,
  headingLevel,
  className,
  children,
}: {
  title: string
  /** beside the eyebrow ("Coming soon") */
  badge?: ReactNode
  /** the white pill at the end */
  action?: ReactNode
  headingLevel: 2 | 3
  className?: string
  /** the facts under the title */
  children: ReactNode
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <div className={cx('flex min-w-0 flex-col', className)}>
      <div className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-2">
        <p className="font-sans text-sm font-medium uppercase tracking-[0.12em] text-ink">{EYEBROW}</p>
        {badge}
      </div>
      <div className="mt-5 flex flex-1 flex-col border-y border-line py-row-pad">
        <Heading className="text-medium text-ink">{title}</Heading>
        <div className="mt-3 text-body text-ink">{children}</div>
        {action ? <div className="mt-auto pt-6">{action}</div> : null}
      </div>
    </div>
  )
}

/** "66 questions · 2 h 10 min · timed": each part kept on one line, a no-break space before each " · " so a wrapped line never starts with the dot. */
function FactsLine({ parts }: { parts: string[] }) {
  return (
    <p>
      {parts.map((part, i) => (
        <Fragment key={part}>
          {i > 0 ? ' · ' : null}
          <span className="whitespace-nowrap">{part}</span>
        </Fragment>
      ))}
    </p>
  )
}

// ---------------------------------------------------------------------------
// Course exam
// ---------------------------------------------------------------------------

export interface ExamCardProps {
  course: Course
  progress: ProgressState
  className?: string
  /** heading level of the card title; default 3 */
  headingLevel?: 2 | 3
}

/**
 * The course exam: one timed sitting over every recorded lesson (the exam page lists them). With no
 * questions yet it says why, in the words of the locked exam page: no recorded lesson has practice
 * questions (a lesson published from the admin dashboard has none), or nothing is recorded.
 */
export function ExamCard({ course, progress, className, headingLevel = 3 }: ExamCardProps) {
  const info = examInfo(course)
  if (info.questions === 0) {
    return (
      <ExamPanel title={CALCULUS_EXAM_TITLE} headingLevel={headingLevel} className={className}>
        <p>{examLockReason(course)}</p>
      </ExamPanel>
    )
  }
  const best = examBest(progress, course)
  const running = runningAssessment(assessmentKeys.exam(course.id), progress)
  return (
    <ExamPanel
      title={CALCULUS_EXAM_TITLE}
      headingLevel={headingLevel}
      className={className}
      action={
        <Button to={paths.exam(course.id)} className="w-full sm:w-auto">
          {running ? resumeLabel(running) : best ? 'Take the exam again' : 'Start the exam'}
        </Button>
      }
    >
      <FactsLine parts={[`${info.questions} ${info.questions === 1 ? 'question' : 'questions'}`, formatDuration(info.minutes), 'timed']} />
      {best ? (
        <p className="mt-1 font-medium">
          Best: {levelLabel(best)} · {shortDate(best.at)}
          {best.attempts > 1 ? ` · ${best.attempts} attempts` : ''}
        </p>
      ) : null}
    </ExamPanel>
  )
}

/**
 * A course exam that isn't open yet (the Vectors one), in the exam card's look with a "Coming soon"
 * label: no button, not a link and not focusable, one short line on when it opens.
 */
export function UpcomingExamCard({
  title,
  note,
  className,
  headingLevel = 3,
}: {
  title: string
  note: string
  className?: string
  /** heading level of the card title; default 3 */
  headingLevel?: 2 | 3
}) {
  return (
    <ExamPanel
      title={title}
      headingLevel={headingLevel}
      className={className}
      // -my-1: the label doesn't make the eyebrow's line taller, so both cards' lines and titles line up
      badge={
        <Badge tone="outline" className="-my-1">
          Coming soon
        </Badge>
      }
    >
      <p>{note}</p>
    </ExamPanel>
  )
}
