import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Course, Lesson, Unit } from '../../content/types'
import { getSkill } from '../../content'
import type { LessonStatus } from '../../lib/progress/selectors'
import type { MasteryLevel } from '../../lib/progress/types'
import { MasterySquares } from '../progress/MasterySquares'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowLeftIcon, ArrowRightIcon, PencilIcon, StopwatchIcon, TargetIcon } from '../ui/Icon'
import { partialCoverage, type BestUnitTest, type UnitTestInfo } from '../lesson/unitTest'
import { lessonNumber, paths, questionCount } from './courseHelpers'

function ActionCard({
  icon,
  tone,
  title,
  meta,
  footer,
  action,
}: {
  icon: ReactNode
  tone: 'brand' | 'accent'
  title: string
  meta: ReactNode
  footer: ReactNode
  action: ReactNode
}) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div className="flex items-start gap-3.5 p-5">
        <span
          className={cx(
            'grid size-11 shrink-0 place-items-center rounded-xl',
            tone === 'brand' ? 'bg-brand-50 text-brand-ink' : 'bg-accent-soft text-accent-ink',
          )}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="font-sans text-lg font-bold tracking-normal text-ink">{title}</h2>
          <p className="mt-0.5 text-sm leading-relaxed text-muted">{meta}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2/60 px-5 py-3">
        <div className="text-sm text-muted">{footer}</div>
        {action}
      </div>
    </section>
  )
}

const pct = (n: number) => `${Math.round(n)}%`

export function PracticeCard({ lesson, status }: { lesson: Lesson; status: LessonStatus }) {
  if (!lesson.practice) return null
  const n = questionCount(lesson.practice)
  const tried = status.practiceBest !== null
  return (
    <ActionCard
      icon={<PencilIcon size={22} />}
      tone="brand"
      title="Practice"
      meta={
        <>
          ~{n} questions · ~{lesson.practice.targetMinutes} min · instant feedback with worked solutions
        </>
      }
      footer={tried ? <>Best <strong className="font-semibold text-ink">{pct(status.practiceBest ?? 0)}</strong></> : 'Not tried yet'}
      action={
        <Button to={paths.practice(lesson.id)} size="sm" trailing={<ArrowRightIcon size={16} />}>
          {tried ? 'Practice again' : 'Start practice'}
        </Button>
      }
    />
  )
}

/**
 * The unit test, the timed step after lesson practice (lesson quizzes were
 * removed). Shown disabled, with the reason, when the unit has no test yet.
 */
export function UnitTestCard({ unit, info, best }: { unit: Unit; info: UnitTestInfo; best: BestUnitTest | null }) {
  const coverage = partialCoverage(info)
  const title = `Unit ${unit.number} test`
  if (!info.available) {
    return (
      <ActionCard
        icon={<StopwatchIcon size={22} />}
        tone="brand"
        title={title}
        meta={<>At least one question on every skill in this unit, timed like a real test.</>}
        footer={info.reason}
        action={
          <Button size="sm" variant="secondary" disabled>
            Not available yet
          </Button>
        }
      />
    )
  }
  return (
    <ActionCard
      icon={<StopwatchIcon size={22} />}
      tone="brand"
      title={title}
      meta={
        <>
          {info.length} · at least one question on every skill in this unit, timed like a real test
          {coverage ? <span className="mt-1 block">{coverage}</span> : null}
        </>
      }
      footer={
        best ? (
          <>
            Best <strong className="font-semibold text-ink">Level {best.level} ({pct(best.pct)})</strong>
          </>
        ) : (
          'No attempts yet'
        )
      }
      action={
        // secondary: the lesson's filled buttons are Up next and Practice; the test comes after practice
        <Button to={paths.unitTest(unit.id)} size="sm" variant="secondary" trailing={<ArrowRightIcon size={16} />}>
          {best ? 'Retake unit test' : 'Start unit test'}
        </Button>
      }
    />
  )
}

export function ReviewCard({ lessonId, count }: { lessonId: string; count: number }) {
  return (
    <section
      aria-label="Review your mistakes"
      className="relative overflow-hidden rounded-card border border-accent-400/50 bg-accent-soft p-5"
    >
      <div className="flex items-start gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-400 text-ink dark:text-canvas">
          <TargetIcon size={22} />
        </span>
        <div className="min-w-0">
          <h2 className="font-sans text-lg font-bold tracking-normal text-ink">Review your mistakes from this lesson</h2>
          <p className="mt-0.5 text-sm leading-relaxed text-ink/75">
            {count} {count === 1 ? 'question' : 'questions'} to learn from. We’ll build a fresh set aimed at exactly those mistakes.
          </p>
          <Button to={paths.review(lessonId)} size="sm" variant="accent" className="mt-3" trailing={<ArrowRightIcon size={16} />}>
            Start my review
          </Button>
        </div>
      </div>
    </section>
  )
}

const LEVEL_LABEL: Record<MasteryLevel, string> = {
  'not-started': 'Not started',
  attempted: 'Attempted',
  familiar: 'Familiar',
  proficient: 'Proficient',
  mastered: 'Mastered',
}

export function SkillsCard({ lesson, levels }: { lesson: Lesson; levels: MasteryLevel[] }) {
  return (
    <section aria-label="Skills in this lesson" className="rounded-card border border-line bg-surface p-5">
      <h2 className="font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">Skills in this lesson</h2>
      <ul className="mt-3 space-y-2.5">
        {lesson.skills.map((id, i) => {
          const level = levels[i] ?? 'not-started'
          return (
            <li key={id} className="flex items-center gap-3 text-sm">
              <span aria-hidden="true">
                <MasterySquares levels={[level]} size="md" />
              </span>
              <span className="min-w-0 flex-1 leading-snug text-ink">{getSkill(id)?.title ?? id}</span>
              <span className="shrink-0 text-xs font-semibold text-muted">{LEVEL_LABEL[level]}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Previous / next ready lesson, with a "coming soon" teaser when the next lesson isn't out yet. */
export function LessonPager({
  course,
  prev,
  next,
  upcoming,
}: {
  course: Course
  prev?: { unit: Unit; lesson: Lesson }
  next?: { unit: Unit; lesson: Lesson }
  upcoming?: { unit: Unit; lesson: Lesson }
}) {
  if (!prev && !next && !upcoming) return null
  return (
    <nav aria-label="Lessons" className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
      {prev ? (
        <Link
          to={paths.lesson(course, prev.unit, prev.lesson)}
          className="group flex min-h-20 items-center gap-3 rounded-card border border-line bg-surface p-4 transition-colors hover:border-brand-400"
        >
          <ArrowLeftIcon size={20} className="text-muted transition-transform group-hover:-translate-x-0.5" />
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-muted">Previous · {lessonNumber(prev.unit, prev.lesson)}</span>
            <span className="block truncate font-semibold text-ink">{prev.lesson.title}</span>
          </span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next ? (
        <Link
          to={paths.lesson(course, next.unit, next.lesson)}
          className="group flex min-h-20 items-center justify-end gap-3 rounded-card border border-line bg-surface p-4 text-right transition-colors hover:border-brand-400"
        >
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-muted">Next · {lessonNumber(next.unit, next.lesson)}</span>
            <span className="block truncate font-semibold text-ink">{next.lesson.title}</span>
          </span>
          <ArrowRightIcon size={20} className="text-muted transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : upcoming ? (
        <div className="flex min-h-20 items-center justify-end gap-3 rounded-card border border-dashed border-line-strong p-4 text-right">
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-muted">Up next · coming soon</span>
            <span className="block truncate font-semibold text-muted">{upcoming.lesson.title}</span>
          </span>
        </div>
      ) : null}
    </nav>
  )
}
