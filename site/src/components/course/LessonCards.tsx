import { useRef, type ReactNode } from 'react'
import type { Course, Lesson, Unit } from '../../content/types'
import { getSkill } from '../../content'
import { useStaggerIn } from '../../lib/motion'
import type { LessonStatus } from '../../lib/progress/selectors'
import type { MasteryLevel } from '../../lib/progress/types'
import { MasterySquares } from '../progress/MasterySquares'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowRightIcon, PencilIcon, StopwatchIcon, TargetIcon } from '../ui/Icon'
import { Row, RowArrow, RowList } from '../ui/Rows'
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

/** Under the lesson video once a learner has mistakes here: a flat panel in the accent tint, like Up next. */
export function ReviewCard({ lessonId, count }: { lessonId: string; count: number }) {
  return (
    <section aria-label="Review your mistakes" className="relative overflow-hidden rounded-card border border-line bg-accent-soft p-3.5 sm:p-5">
      <div className="flex items-start gap-3 sm:gap-4">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-400 text-ink sm:size-11 dark:text-canvas">
          <TargetIcon size={22} />
        </span>
        <div className="min-w-0">
          <h2 className="font-sans font-medium leading-snug tracking-normal text-ink sm:text-lg">Review your mistakes from this lesson</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink/80">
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

/** The arrow column of a pager row: back for the previous lesson, on for the next; it tilts on hover. */
function PagerArrow({ back = false }: { back?: boolean }) {
  return (
    <span aria-hidden="true" className="grid min-h-11 place-items-center text-label text-ink">
      <RowArrow className={back ? 'rotate-180 group-hover/row:rotate-[225deg]' : 'group-hover/row:-rotate-45'} />
    </span>
  )
}

/**
 * Previous / next ready lesson as the site's rows (docs/REDESIGN.md section 3): the lesson number in
 * the left column, the title (the whole row is its link), "Previous" or "Next" under it and an arrow;
 * a "coming soon" teaser row when the next lesson isn't out yet. The rows rise in as they scroll into view.
 */
export function LessonPager({
  course,
  prev,
  next,
  upcoming,
  className,
}: {
  course: Course
  prev?: { unit: Unit; lesson: Lesson }
  next?: { unit: Unit; lesson: Lesson }
  upcoming?: { unit: Unit; lesson: Lesson }
  className?: string
}) {
  const listRef = useRef<HTMLElement>(null)
  useStaggerIn(listRef, { deps: [prev?.lesson.id, next?.lesson.id, upcoming?.lesson.id] })
  if (!prev && !next && !upcoming) return null
  return (
    <nav aria-label="Lessons" className={className}>
      <RowList as="ul" ref={listRef}>
        {prev ? (
          <Row
            label={lessonNumber(prev.unit, prev.lesson)}
            title={
              <>
                <span className="sr-only">Previous lesson: </span>
                {prev.lesson.title}
              </>
            }
            titleAs="p"
            to={paths.lesson(course, prev.unit, prev.lesson)}
            stretch
            meta={<span aria-hidden="true">Previous</span>}
            aside={<PagerArrow back />}
          />
        ) : null}
        {next ? (
          <Row
            label={lessonNumber(next.unit, next.lesson)}
            title={
              <>
                <span className="sr-only">Next lesson: </span>
                {next.lesson.title}
              </>
            }
            titleAs="p"
            to={paths.lesson(course, next.unit, next.lesson)}
            stretch
            meta={<span aria-hidden="true">Next</span>}
            aside={<PagerArrow />}
          />
        ) : upcoming ? (
          <Row
            label={lessonNumber(upcoming.unit, upcoming.lesson)}
            title={upcoming.lesson.title}
            titleAs="p"
            titleClassName="text-medium text-muted"
            meta="Up next · coming soon"
          />
        ) : null}
      </RowList>
    </nav>
  )
}
