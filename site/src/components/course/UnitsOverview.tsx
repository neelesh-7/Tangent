import { Link } from 'react-router-dom'
import { REGION_LINE } from '../../config'
import type { Course } from '../../content/types'
import { Badge } from '../ui/Badge'
import { ChevronRightIcon } from '../ui/Icon'
import { Container } from '../layout/Container'
import { lessonCounts, paths, strandUnits, unitLabel } from './courseHelpers'

/** The course's three strands, by the class's unit numbers; each names only its published units. */
const STRANDS = [
  { letter: 'A', title: 'Rate of Change', from: 1, to: 1 },
  { letter: 'B', title: 'Derivatives and Their Applications', from: 2, to: 5.5 },
  { letter: 'C', title: 'Geometry and Algebra of Vectors', from: 6, to: 9 },
]

/**
 * The curriculum note beside the list of units (each opens its unit page), then the one
 * coming-soon line. The Units page shows it with the page heading (h1); the home page as a section (h2).
 */
export function UnitsOverview({ course, headingLevel = 2 }: { course: Course; headingLevel?: 1 | 2 }) {
  const counts = lessonCounts(course)
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  const ListHeading = headingLevel === 1 ? 'h2' : 'h3'
  return (
    <section aria-labelledby="curriculum-heading" className="py-16 sm:py-20">
      <Container size="wide" className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-accent-ink">Ontario curriculum</p>
          <Heading id="curriculum-heading" className="mt-2 text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
            Built for the Ontario curriculum, in the order your school teaches it.
          </Heading>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Lessons cover the Ontario Grade 12 Calculus and Vectors expectations and follow the class’s own unit order,
            so what you watch tonight matches what you saw in class today.
          </p>
          <ul className="mt-6 space-y-2.5">
            {STRANDS.map((s) => (
              <li key={s.letter} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 font-display font-extrabold text-brand-ink">
                  {s.letter}
                </span>
                <span className="flex-1 text-sm font-semibold text-ink">{s.title}</span>
                <span className="text-xs font-medium text-muted">{strandUnits(course, s.from, s.to)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm font-semibold text-ink">{REGION_LINE}</p>
        </div>

        <div className="self-start rounded-[22px] border border-line bg-surface p-2 shadow-card sm:p-3">
          <div className="flex items-center justify-between px-3 pb-2 pt-2 sm:px-4">
            <ListHeading className="font-sans text-sm font-bold tracking-normal text-ink">Units</ListHeading>
            <span className="text-xs font-medium text-muted">
              {course.units.length} units · {counts.total} lessons
            </span>
          </div>
          <ol className="divide-y divide-line overflow-hidden rounded-card border border-line">
            {course.units.map((unit) => {
              const c = lessonCounts(unit)
              return (
                <li key={unit.id}>
                  <Link
                    to={paths.unit(course, unit)}
                    className="group flex min-h-16 items-center gap-4 bg-surface px-4 py-3 transition-colors hover:bg-brand-50"
                  >
                    <span className="w-10 shrink-0 font-display text-2xl font-extrabold tabular-nums text-faint transition-colors group-hover:text-brand-ink">
                      <span className="sr-only">{unitLabel(unit)}: </span>
                      {unit.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug text-ink">{unit.title}</span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {c.total} {c.total === 1 ? 'lesson' : 'lessons'}
                      </span>
                    </span>
                    {c.ready > 0 ? <Badge tone="success">Open</Badge> : null}
                    <ChevronRightIcon size={18} className="text-muted transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              )
            })}
            {(course.comingSoon ?? []).map((soon) => (
              <li key={soon.title} className="flex min-h-14 items-center gap-4 bg-surface-2/60 px-4 py-3">
                <span className="w-10 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 font-semibold leading-snug text-muted">Coming soon: {soon.title}</span>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  )
}
