import type { ReactNode } from 'react'
import type { Course } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { GraduationIcon, LockIcon, SparkleIcon, type IconComponent } from '../ui/Icon'
import {
  CHALLENGE_QUESTIONS,
  assessmentMeta,
  challengeInfo,
  challengeMinutesLabel,
  examBest,
  examInfo,
  levelLabel,
  shortDate,
  unitsWithReadyLessons,
  type BestResult,
} from './assessmentInfo'
import { assessmentKeys, resumeLabel, runningAssessment } from '../assessment/storage'
import { lessonNumber, paths, unitLabel, unitOf } from './courseHelpers'

function BestLine({ best }: { best: BestResult | null }) {
  if (!best) return null
  return (
    <p className="text-sm text-muted">
      Best: <strong className="font-semibold text-ink">{levelLabel(best)}</strong> · {shortDate(best.at)}
      {best.attempts > 1 ? ` · ${best.attempts} attempts` : ''}
    </p>
  )
}

function Tile({ icon: Icon, tone = 'brand' }: { icon: IconComponent; tone?: 'brand' | 'accent' | 'muted' }) {
  return (
    <span
      className={cx(
        'grid size-11 shrink-0 place-items-center rounded-xl',
        tone === 'brand' && 'bg-brand-50 text-brand-ink',
        tone === 'accent' && 'bg-accent-soft text-accent-ink',
        tone === 'muted' && 'bg-surface-2 text-faint',
      )}
    >
      <Icon size={20} />
    </span>
  )
}

/** A flat, solid panel (a line, no shadow); data-stage-ignore: the 3D ring's hover never picks a cover through it. */
function Shell({ children, locked, className, label }: { children: ReactNode; locked?: boolean; className?: string; label: string }) {
  return (
    <section
      aria-label={label}
      data-stage-ignore=""
      className={cx('rounded-card border p-4 sm:p-5', locked ? 'border-dashed border-line-strong bg-surface-2' : 'border-line bg-surface', className)}
    >
      {children}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Course exam
// ---------------------------------------------------------------------------

export interface ExamCardProps {
  course: Course
  progress: ProgressState
  primary?: boolean
  className?: string
  /** heading level of the card title; default 3 */
  headingLevel?: 2 | 3
}

/** The course exam: one ~1 h 30 min timed sitting over every recorded lesson. */
export function ExamCard({ course, progress, primary = false, className, headingLevel = 3 }: ExamCardProps) {
  const info = examInfo(course)
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  if (info.questions === 0) {
    return (
      <Shell locked label="Course exam" className={className}>
        <div className="flex items-center gap-3.5">
          <Tile icon={LockIcon} tone="muted" />
          <div>
            <Heading className="font-sans text-base font-semibold tracking-normal text-ink">Course exam</Heading>
            <p className="text-sm text-muted">Unlocks when lessons are recorded.</p>
          </div>
        </div>
      </Shell>
    )
  }
  const best = examBest(progress, course)
  const running = runningAssessment(assessmentKeys.exam(course.id), progress)
  const recordedUnits = unitsWithReadyLessons(course)
  const where = info.lessons.map((l) => {
    const u = unitOf(course, l.id)
    return u ? `${l.title} (Lesson ${lessonNumber(u, l)})` : l.title
  })
  return (
    <Shell label="Course exam" className={cx('p-5 sm:p-6', className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-3.5">
        <Tile icon={GraduationIcon} tone="accent" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent-ink">Course exam</p>
          <Heading className="mt-1 text-xl font-bold text-ink">Practise the final exam</Heading>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            One timed sitting with no pause. Every kind of question from the recorded lessons appears at least once. You’ll see your marks and every
            solution when you hand it in.
          </p>
          <p className="mt-2 text-sm font-semibold text-ink">{assessmentMeta(info, { marks: true })} · timed</p>
          <p className="mt-1 text-sm text-muted">
            Covers {info.lessons.length === 1 ? 'the 1 recorded lesson' : `the ${info.lessons.length} recorded lessons`}
            {recordedUnits.length === 1 ? ` (all in ${unitLabel(recordedUnits[0])})` : ''}: {where.join(', ')}. More lessons join the exam as their videos
            are recorded.
          </p>
          <BestLine best={best} />
        </div>
      </div>
      <div className="mt-4 sm:pl-[3.625rem]">
        <Button to={paths.exam(course.id)} variant={primary || running ? 'primary' : 'secondary'} className="w-full sm:w-auto">
          {running ? resumeLabel(running) : best ? 'Take the exam again' : 'Start the exam'}
        </Button>
      </div>
    </Shell>
  )
}

// ---------------------------------------------------------------------------
// Mastery challenge
// ---------------------------------------------------------------------------

/** Shown only once unlocked (3 skills Familiar, 1 Proficient). */
export function ChallengeCard({ course, progress, primary = false, className }: { course: Course; progress: ProgressState; primary?: boolean; className?: string }) {
  const c = challengeInfo(progress, course)
  if (!c.unlocked) return null
  return (
    <Shell label="Mastery challenge" className={className}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <Tile icon={SparkleIcon} tone="accent" />
          <div className="min-w-0">
            <h3 className="font-sans text-base font-semibold tracking-normal text-ink">Mastery challenge</h3>
            <p className="text-sm leading-relaxed text-muted">
              {c.doneToday
                ? 'Done today. Another one is ready whenever you are.'
                : `${CHALLENGE_QUESTIONS} questions on 3 skills you’ve already practised. Get both right on a skill to move it up a level.`}
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted">
              {CHALLENGE_QUESTIONS} questions · {challengeMinutesLabel(progress, course)} · untimed
            </p>
          </div>
        </div>
        <Button to={paths.challenge(course.id)} size="sm" variant={primary && !c.doneToday ? 'primary' : 'secondary'} className="self-start sm:self-center">
          {c.doneToday ? 'Another challenge' : 'Start challenge'}
        </Button>
      </div>
    </Shell>
  )
}
