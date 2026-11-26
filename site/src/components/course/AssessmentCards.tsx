import type { ReactNode } from 'react'
import type { Course, Lesson, Unit } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { GraduationIcon, LockIcon, RotateIcon, SparkleIcon, StarIcon, type IconComponent } from '../ui/Icon'
import { VisuallyHidden } from '../ui/VisuallyHidden'
import {
  CHALLENGE_QUESTIONS,
  assessmentMeta,
  challengeInfo,
  challengeMinutesLabel,
  examBest,
  examInfo,
  levelLabel,
  shortDate,
  unitTestBest,
  unitTestInfo,
  unitsWithReadyLessons,
  type BestResult,
} from './assessmentInfo'
import { assessmentKeys, resumeLabel, runningAssessment } from '../assessment/storage'
import { lessonNumber, paths, unitLabel, unitOf } from './courseHelpers'

/** "The Power Rule, The Quotient Rule and First Principles" */
function listTitles(lessons: readonly Lesson[]): string {
  const t = lessons.map((l) => l.title)
  if (t.length <= 1) return t.join('')
  return `${t.slice(0, -1).join(', ')} and ${t[t.length - 1]}`
}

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
// Unit test
// ---------------------------------------------------------------------------

export interface UnitTestCardProps {
  course: Course
  unit: Unit
  progress: ProgressState
  /** "row": one line inside the course outline; "full": the unit page card */
  variant?: 'row' | 'full'
  /** this card holds the page's one filled button */
  primary?: boolean
  className?: string
}

/** The unit's timed test: ~30 min, one question on every skill of its recorded lessons. */
export function UnitTestCard({ unit, progress, variant = 'full', primary = false, className }: UnitTestCardProps) {
  const info = unitTestInfo(unit)
  const name = `${unitLabel(unit)} test`

  if (info.questions === 0) {
    return (
      <Shell locked label={name} className={className}>
        <div className="flex items-center gap-3.5">
          <Tile icon={LockIcon} tone="muted" />
          <div className="min-w-0">
            <p className="font-semibold text-ink">{name}</p>
            <p className="text-sm text-muted">Unlocks when lessons are recorded.</p>
          </div>
        </div>
      </Shell>
    )
  }

  const best = unitTestBest(progress, unit)
  const meta = `${assessmentMeta(info, { marks: true })} · timed`
  const covers = info.partial ? `Covers the ${info.lessons.length === 1 ? 'lesson that is' : `${info.lessons.length} lessons that are`} recorded: ${listTitles(info.lessons)}.` : null
  // a test left running in this browser: the button resumes it (the clock kept going)
  const running = runningAssessment(assessmentKeys.unitTest(unit.id), progress)
  const start = running ? resumeLabel(running) : best ? 'Retake with new questions' : 'Start unit test'

  if (variant === 'row') {
    return (
      <Shell label={name} className={className}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <Tile icon={StarIcon} />
            <div className="min-w-0">
              <p className="font-semibold text-ink">{name}</p>
              <p className="text-sm text-muted">{meta}</p>
              {best ? <BestLine best={best} /> : covers ? <p className="mt-0.5 text-xs text-muted">{covers}</p> : null}
            </div>
          </div>
          <Button to={paths.unitTest(unit.id)} size="sm" variant={primary || running ? 'primary' : 'secondary'} className="self-start sm:self-center">
            {running ? resumeLabel(running) : best ? 'Retake' : 'Start'}
            <VisuallyHidden> {name}</VisuallyHidden>
          </Button>
        </div>
      </Shell>
    )
  }

  return (
    <Shell label={name} className={cx('p-5 sm:p-6', className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-3.5">
        <Tile icon={StarIcon} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-ink">{name}</p>
          <h3 className="mt-1 text-xl font-bold text-ink">{best ? 'Take the unit test again' : 'Ready for the unit test?'}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            At least one question on every skill in this unit, timed like a real test. You’ll see your marks and every solution when you hand it in.
          </p>
          <p className="mt-2 text-sm font-semibold text-ink">{meta}</p>
          {covers ? <p className="mt-1 text-sm text-muted">{covers}</p> : null}
          <BestLine best={best} />
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:pl-[3.625rem]">
        <Button to={paths.unitTest(unit.id)} variant={primary || running ? 'primary' : 'secondary'} leading={best && !running ? <RotateIcon size={16} /> : undefined}>
          {start}
        </Button>
        <Button to={paths.unitTest(unit.id, true)} variant="ghost">
          Untimed practice version
        </Button>
      </div>
    </Shell>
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
