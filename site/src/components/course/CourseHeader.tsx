import type { Course } from '../../content/types'
import { nextStep as computeNextStep, type NextStep } from '../../lib/nextStep'
import type { MasteryLevel, ProgressState } from '../../lib/progress/types'
import { MasterySquares } from '../progress/MasterySquares'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { ArrowRightIcon, PlayIcon } from '../ui/Icon'
import { lessonCounts, paths, pathwayLabel, unitOf } from './courseHelpers'
import { hasSkillActivity } from './assessmentInfo'
import { SkillMastery } from './SkillMastery'

/**
 * Course title block: code, level, stats, "X of Y skills Proficient or
 * higher" and the page's one filled button: the Up next step, or "Start the
 * course" for a new visitor.
 */
export function CourseHeader({ course, progress, step }: { course: Course; progress: ProgressState; step?: NextStep | null }) {
  const counts = lessonCounts(course)
  const pathway = pathwayLabel(course.code)
  const next = step === undefined ? computeNextStep(progress, course) : step
  const first = course.units.flatMap((u) => u.lessons).find((l) => l.status === 'ready')
  const firstUnit = first ? unitOf(course, first.id) : undefined

  return (
    <header data-accent={course.accent} className="relative overflow-hidden rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-8">
      <div aria-hidden="true" className="bg-graph mask-fade pointer-events-none absolute -right-24 -top-24 h-80 w-[34rem] opacity-90" />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-2">
          {course.code ? (
            <span className="rounded-md bg-(--accent-soft) px-2 py-1 font-mono text-xs font-semibold tracking-wide text-(--accent-ink)">
              {course.code}
            </span>
          ) : null}
          <Badge tone="neutral">{course.level}</Badge>
          {pathway ? <Badge tone="neutral">{pathway}</Badge> : null}
        </div>
        <h1 className="mt-4 text-4xl font-extrabold leading-[1.02] text-ink sm:text-5xl">{course.title}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">{course.summary}</p>

        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
          <Stat label="Units" value={course.units.length} />
          <Stat label="Lessons" value={counts.total} />
          <Stat label="Recorded" value={counts.ready} />
        </dl>

        <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-5 border-t border-line pt-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          {hasSkillActivity(progress, course) ? (
            <SkillMastery progress={progress} scope={course} className="max-w-md" />
          ) : (
            // a new visitor sees no "0 of 19 · 0%" (no-nagging rule)
            <p className="max-w-md text-sm text-muted">No sign-up needed: your progress saves in this browser as you go.</p>
          )}
          {next ? (
            <Button to={next.href} size="lg" wrap trailing={<ArrowRightIcon size={18} className="shrink-0" />} className="py-3 md:max-w-sm">
              <span className="min-w-0">Continue: {next.label}</span>
            </Button>
          ) : first && firstUnit ? (
            <Button to={paths.lesson(course, firstUnit, first)} size="lg" leading={<PlayIcon size={16} />} trailing={<ArrowRightIcon size={18} />}>
              Start the course
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">{label}</dt>
      <dd className="font-display text-3xl font-extrabold leading-none tabular-nums text-ink">{value}</dd>
    </div>
  )
}

const LEGEND: { level: MasteryLevel; label: string }[] = [
  { level: 'not-started', label: 'Not started' },
  { level: 'attempted', label: 'Attempted' },
  { level: 'familiar', label: 'Familiar' },
  { level: 'proficient', label: 'Proficient' },
  { level: 'mastered', label: 'Mastered' },
]

/** Key for the mastery squares (skill grid and lesson rows). */
export function MasteryLegend({ className }: { className?: string }) {
  return (
    <div className={className}>
      <p className="sr-only">Mastery levels, from lowest to highest:</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-muted">
        {LEGEND.map((item) => (
          <li key={item.level} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true">
              <MasterySquares levels={[item.level]} size="sm" />
            </span>
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
