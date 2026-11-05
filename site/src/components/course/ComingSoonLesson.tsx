import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Course, Lesson, Unit } from '../../content/types'
import { MathText } from '../math/MathText'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowLeftIcon, ArrowRightIcon, PencilIcon, PlayIcon, StopwatchIcon } from '../ui/Icon'
import { adjacentReadyLessons, formatClock, lessonNumber, paths, unitOf } from './courseHelpers'
import { LessonBreadcrumb } from './LessonBreadcrumb'
import { EXTENSION_HINT, ExtensionBadge } from './LessonRow'

/**
 * A lesson that isn't recorded yet: "Video coming soon", what the lesson will
 * cover (and an Extension tag when it goes beyond the Ontario expectations),
 * and the nearest lessons that are ready now (coming-soon lessons are
 * skipped). No practice, notes or worksheet until the video exists.
 */
export function ComingSoonLesson({ course, unit, lesson }: { course: Course; unit: Unit; lesson: Lesson }) {
  const { prev, next } = adjacentReadyLessons(course, lesson.id)
  const suggestions = [
    prev ? { lesson: prev, unit: unitOf(course, prev.id), kind: 'before' as const } : null,
    next ? { lesson: next, unit: unitOf(course, next.id), kind: 'after' as const } : null,
  ].filter((x): x is { lesson: Lesson; unit: Unit; kind: 'before' | 'after' } => x !== null && x.unit !== undefined)

  return (
    <>
      <LessonBreadcrumb course={course} unit={unit} />
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent-ink">Lesson {lessonNumber(unit, lesson)}</p>
        <Badge tone="outline" size="sm">
          Video coming soon
        </Badge>
        {lesson.extension ? <ExtensionBadge /> : null}
      </div>
      <h1 className="mt-1.5 text-3xl font-extrabold leading-[1.08] text-ink sm:text-4xl">{lesson.title}</h1>
      {lesson.extension ? <p className="mt-2 text-sm text-muted">Extension: {EXTENSION_HINT.charAt(0).toLowerCase() + EXTENSION_HINT.slice(1)}.</p> : null}

      <div className="mt-6 overflow-hidden rounded-card border border-line bg-surface shadow-card">
        {/* where the video will be */}
        <div className="relative grid aspect-[16/8] place-items-center overflow-hidden border-b border-line bg-surface-2 sm:aspect-[16/7]">
          <div aria-hidden="true" className="bg-graph mask-fade absolute inset-0" />
          <div className="relative px-6 text-center">
            <span className="relative mx-auto grid size-14 place-items-center rounded-2xl bg-surface text-brand-ink shadow-card">
              <CameraIcon />
              <span aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-danger motion-safe:animate-pulse" />
            </span>
            <p className="mt-3 font-display text-xl font-bold text-ink sm:text-2xl">Video coming soon</p>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-muted">
              We’re filming this lesson on the board, then writing practice questions that use the same steps.
            </p>
          </div>
        </div>

        <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_15rem]">
          <section aria-labelledby="will-cover">
            <h2 id="will-cover" className="font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">
              What this lesson will cover
            </h2>
            <MathText source={lesson.summary} block className="mt-2 text-[1.02rem] leading-relaxed text-ink" />
            {lesson.notes ? <MathText source={lesson.notes} block className="prose-notes mt-3 text-[0.98rem] text-ink" /> : null}
          </section>
          <section aria-labelledby="youll-get" className="md:border-l md:border-line md:pl-6">
            <h2 id="youll-get" className="font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">
              When it’s ready
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-ink">
              <Included icon={<PlayIcon size={15} />}>A short video lesson worked on the board</Included>
              <Included icon={<PencilIcon size={15} />}>Practice with instant feedback (about 20 min)</Included>
              <Included icon={<StopwatchIcon size={15} />}>Questions on it in the Unit {unit.number} test</Included>
            </ul>
          </section>
        </div>
      </div>

      {suggestions.length > 0 ? (
        <section aria-labelledby="ready-now" className="mt-8">
          <h2 id="ready-now" className="font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">
            Ready now
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {suggestions.map((s) => (
              <Link
                key={s.lesson.id}
                to={paths.lesson(course, s.unit, s.lesson)}
                className={cx(
                  'group flex min-h-20 items-center gap-3 rounded-card border border-line bg-surface p-4 transition-colors hover:border-brand-400',
                  s.kind === 'after' && 'sm:col-start-2 sm:justify-end sm:text-right',
                )}
              >
                {s.kind === 'before' ? <ArrowLeftIcon size={20} className="text-muted transition-transform group-hover:-translate-x-0.5" /> : null}
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-muted">
                    {s.kind === 'before' ? 'Before this' : 'Next ready lesson'} · {lessonNumber(s.unit, s.lesson)}
                    {s.lesson.video ? ` · ${formatClock(s.lesson.video.durationSec)}` : ''}
                  </span>
                  <span className="block truncate font-semibold text-ink">{s.lesson.title}</span>
                </span>
                {s.kind === 'after' ? <ArrowRightIcon size={20} className="text-muted transition-transform group-hover:translate-x-0.5" /> : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="unit-lessons" className="mt-8 rounded-card border border-line bg-surface p-5 sm:p-6">
        <h2 id="unit-lessons" className="font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">
          Unit {unit.number}: {unit.title}
        </h2>
        <ol className="mt-3 space-y-1">
          {unit.lessons.map((l) => {
            const current = l.id === lesson.id
            const ready = l.status === 'ready'
            return (
              <li key={l.id}>
                {ready ? (
                  <Link
                    to={paths.lesson(course, unit, l)}
                    className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition-colors hover:bg-brand-50 hover:text-brand-ink"
                  >
                    <span className="w-8 font-mono text-xs text-muted">{lessonNumber(unit, l)}</span>
                    <span className="flex-1">{l.title}</span>
                    {l.video ? <span className="font-mono text-xs text-muted">{formatClock(l.video.durationSec)}</span> : null}
                    <ArrowRightIcon size={16} className="text-muted" />
                  </Link>
                ) : (
                  <div
                    aria-current={current ? 'page' : undefined}
                    className={cx('flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm', current ? 'bg-surface-2 font-semibold text-ink' : 'text-muted')}
                  >
                    <span className="w-8 font-mono text-xs">{lessonNumber(unit, l)}</span>
                    <span className="flex-1">{l.title}</span>
                    <Badge tone="outline" size="sm">
                      {current ? 'This lesson' : 'Soon'}
                    </Badge>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
        <div className="mt-5">
          <Button to={paths.course(course)} variant="secondary">
            Back to the course
          </Button>
        </div>
      </section>
    </>
  )
}

function Included({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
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
