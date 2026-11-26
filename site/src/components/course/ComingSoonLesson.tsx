import { useRef, type ReactNode } from 'react'
import type { Course, Lesson, Unit } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import { MathText } from '../math/MathText'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { PencilIcon, PlayIcon, StopwatchIcon } from '../ui/Icon'
import { PageHeader } from '../ui/PageHeader'
import { Row, RowArrow, RowList } from '../ui/Rows'
import { adjacentReadyLessons, formatClock, lessonNumber, paths, unitOf } from './courseHelpers'
import { LessonBreadcrumb } from './LessonBreadcrumb'
import { EXTENSION_HINT, ExtensionBadge } from './LessonRow'

/** The rows' title column from 768 px up (the left label column plus the gap); full width on phones. */
const TEXT_COLUMN = 'md:pl-[calc(var(--left-col)+var(--col-gap))]'
const sectionLabel = 'text-sm font-medium uppercase tracking-[0.12em] text-muted'

/** The arrow column of a linked row: back for an earlier lesson, on for a later one; it tilts on hover. */
function RowEnd({ back = false }: { back?: boolean }) {
  return (
    <span aria-hidden="true" className="grid min-h-11 place-items-center text-label text-ink">
      <RowArrow className={back ? 'rotate-180 group-hover/row:rotate-[225deg]' : 'group-hover/row:-rotate-45'} />
    </span>
  )
}

/**
 * A lesson that isn't recorded yet, on the lesson page's grid: "Video coming soon" where the video
 * will be, what the lesson will cover (and an Extension tag when it goes beyond the Ontario
 * expectations), the nearest lessons that are ready now (coming-soon lessons are skipped) and the
 * unit's lessons, as rows. No practice, notes or worksheet until the video exists.
 */
export function ComingSoonLesson({ course, unit, lesson }: { course: Course; unit: Unit; lesson: Lesson }) {
  const { prev, next } = adjacentReadyLessons(course, lesson.id)
  const suggestions = [
    prev ? { lesson: prev, unit: unitOf(course, prev.id), kind: 'before' as const } : null,
    next ? { lesson: next, unit: unitOf(course, next.id), kind: 'after' as const } : null,
  ].filter((x): x is { lesson: Lesson; unit: Unit; kind: 'before' | 'after' } => x !== null && x.unit !== undefined)
  const readyRef = useRef<HTMLElement>(null)
  const unitRef = useRef<HTMLElement>(null)
  useStaggerIn(readyRef, { deps: [suggestions.length] })
  useStaggerIn(unitRef, { deps: [unit.lessons.length] })

  return (
    <>
      <LessonBreadcrumb course={course} unit={unit} />
      <PageHeader
        className="-mt-[calc(var(--row-pad)*0.9)]"
        eyebrow={
          <>
            Lesson {lessonNumber(unit, lesson)}
            <span className="mt-3 flex flex-wrap gap-2">
              <Badge tone="outline" size="sm">
                Video coming soon
              </Badge>
              {lesson.extension ? <ExtensionBadge /> : null}
            </span>
          </>
        }
        title={lesson.title}
        description={lesson.extension ? `Extension: ${EXTENSION_HINT.charAt(0).toLowerCase() + EXTENSION_HINT.slice(1)}.` : undefined}
      />

      {/* where the video will be, across the content width like a lesson's video */}
      <div className="relative grid aspect-[16/10] place-items-center overflow-hidden rounded-card border border-line bg-surface-2 sm:aspect-[16/7]">
        <div aria-hidden="true" className="bg-graph mask-fade absolute inset-0" />
        <div className="relative px-6 text-center">
          <span className="relative mx-auto grid size-14 place-items-center rounded-2xl bg-surface text-brand-ink">
            <CameraIcon />
            <span aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-danger-mark motion-safe:animate-pulse" />
          </span>
          <p className="mt-4 text-medium text-ink">Video coming soon</p>
          <p className="mx-auto mt-2 max-w-md text-body text-muted">
            We’re filming this lesson on the board, then writing practice questions that use the same steps.
          </p>
        </div>
      </div>

      <div className={`mt-[calc(var(--row-pad)*1.5)] grid gap-x-col-gap gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,20rem)] ${TEXT_COLUMN}`}>
        <section aria-labelledby="will-cover" className="min-w-0">
          <h2 id="will-cover" className={sectionLabel}>
            What this lesson will cover
          </h2>
          <MathText source={lesson.summary} block className="mt-3 max-w-[62ch] text-body text-ink" />
          {lesson.notes ? <MathText source={lesson.notes} block className="prose-notes mt-3 max-w-[62ch] text-body text-ink" /> : null}
        </section>
        <section aria-labelledby="youll-get" className="min-w-0">
          <h2 id="youll-get" className={sectionLabel}>
            When it’s ready
          </h2>
          <ul className="mt-3 space-y-3 text-body text-ink">
            <Included icon={<PlayIcon size={15} />}>A short video lesson worked on the board</Included>
            <Included icon={<PencilIcon size={15} />}>Practice with instant feedback (about 20 min)</Included>
            <Included icon={<StopwatchIcon size={15} />}>Questions on it in the Unit {unit.number} test</Included>
          </ul>
        </section>
      </div>

      {suggestions.length > 0 ? (
        <section aria-labelledby="ready-now" className="mt-[calc(var(--row-pad)*2)]">
          <h2 id="ready-now" className="text-medium text-ink">
            Ready now
          </h2>
          <RowList as="ul" ref={readyRef} className="mt-6">
            {suggestions.map((s) => (
              <Row
                key={s.lesson.id}
                label={lessonNumber(s.unit, s.lesson)}
                title={s.lesson.title}
                titleAs="p"
                to={paths.lesson(course, s.unit, s.lesson)}
                stretch
                meta={
                  <>
                    {s.kind === 'before' ? 'Before this' : 'Next ready lesson'}
                    {s.lesson.video ? ` · ${formatClock(s.lesson.video.durationSec)}` : ''}
                  </>
                }
                aside={<RowEnd back={s.kind === 'before'} />}
              />
            ))}
          </RowList>
        </section>
      ) : null}

      <section aria-labelledby="unit-lessons" className="mt-[calc(var(--row-pad)*2)]">
        <h2 id="unit-lessons" className="text-medium text-ink">
          Unit {unit.number}: {unit.title}
        </h2>
        <RowList ref={unitRef} className="mt-6">
          {unit.lessons.map((l) => {
            const current = l.id === lesson.id
            const ready = l.status === 'ready'
            return ready ? (
              <Row
                key={l.id}
                label={lessonNumber(unit, l)}
                title={l.title}
                titleAs="p"
                to={paths.lesson(course, unit, l)}
                stretch
                meta={l.video ? formatClock(l.video.durationSec) : undefined}
                aside={<RowEnd />}
              />
            ) : (
              <Row
                key={l.id}
                aria-current={current ? 'page' : undefined}
                label={lessonNumber(unit, l)}
                title={l.title}
                titleAs="p"
                titleClassName={current ? 'text-medium text-ink' : 'text-medium text-muted'}
                meta={
                  <Badge tone="outline" size="sm">
                    {current ? 'This lesson' : 'Soon'}
                  </Badge>
                }
              />
            )
          })}
        </RowList>
        <div className={`mt-8 ${TEXT_COLUMN}`}>
          <Button to={paths.course(course)} variant="secondary">
            All units
          </Button>
        </div>
      </section>
    </>
  )
}

function Included({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden="true" className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-ink">
        {icon}
      </span>
      <span className="leading-snug">{children}</span>
    </li>
  )
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="2.5" y="6.5" width="13" height="11" rx="2.5" />
      <path d="m15.5 10.5 6-3.5v10l-6-3.5" />
    </svg>
  )
}
