// The home page is the lesson list (3Blue1Brown-style): the lesson you're on, every lesson, the tests.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { examBest, examInfo, formatDuration, unitTestBest, unitTestInfo } from '../components/course/assessmentInfo'
import { allLessonsOf, formatClock, lessonNo, numberedTitle, paths } from '../components/course/courseHelpers'
import { hasUnitTest, unitTestLabel } from '../components/course/lessonOrder'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { CheckIcon, ChevronRightIcon, PlayIcon } from '../components/ui/Icon'
import { cx } from '../components/ui/cx'
import { SITE_NAME } from '../config'
import { courses, lessonPath } from '../content'
import type { Course, Lesson } from '../content/types'
import { hasCourseActivity } from '../lib/nextStep'
import { lessonStatus } from '../lib/progress/selectors'
import { useProgress } from '../lib/progress/store'
import type { ProgressState } from '../lib/progress/types'

export default function HomePage() {
  useDocumentTitle(null)
  const progress = useProgress()
  const course = courses[0]
  if (!course) return null
  const lessons = allLessonsOf(course)
  const returning = hasCourseActivity(progress, course)
  const featured = currentLesson(progress, lessons)

  return (
    <Container className="pt-6 sm:pt-10">
      <h1 className="sr-only">{SITE_NAME}: Grade 12 Calculus lessons</h1>

      {featured ? <FeaturedLesson lesson={featured} progress={progress} newVisitor={!returning} /> : null}

      <section aria-labelledby="lessons-heading" className="mx-auto mt-16 max-w-3xl sm:mt-20">
        <HairlineHeading id="lessons-heading">Lessons</HairlineHeading>
        <ol className="mt-8 space-y-8 sm:mt-10 sm:space-y-7">
          {lessons.map((lesson) => (
            <LessonRow key={lesson.id} lesson={lesson} progress={progress} showStatus={returning} />
          ))}
        </ol>
      </section>

      <TestYourself course={course} progress={progress} />

      {course.comingSoon?.length ? (
        <p className="mx-auto mt-14 max-w-3xl text-center text-sm text-muted">Coming soon: {course.comingSoon.map((c) => c.title).join(', ')}</p>
      ) : null}
    </Container>
  )
}

/** The first lesson whose video the learner hasn't finished (lesson 1 for a new visitor); the last one once all are watched. */
function currentLesson(progress: ProgressState, lessons: readonly Lesson[]): Lesson | undefined {
  const withVideo = lessons.filter((l) => l.video)
  return withVideo.find((l) => !(progress.videos[l.id]?.completed ?? false)) ?? withVideo[withVideo.length - 1]
}

// ---------------------------------------------------------------------------

function FeaturedLesson({ lesson, progress, newVisitor }: { lesson: Lesson; progress: ProgressState; newVisitor: boolean }) {
  const { videoPct, videoCompleted } = lessonStatus(progress, lesson)
  const n = lessonNo(lesson)
  return (
    <section aria-labelledby="featured-title" className="mx-auto max-w-[54rem]">
      <Link to={lessonPath(lesson.id)} className="group block rounded-card focus-visible:outline-offset-4">
        <Poster lesson={lesson} eager className="rounded-card shadow-card">
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
            <span className="grid size-16 place-items-center rounded-full bg-black/70 text-white shadow-pop transition-[background-color,transform] duration-200 group-hover:scale-105 group-hover:bg-brand-600 motion-reduce:transition-none sm:size-20">
              <PlayIcon size={30} className="translate-x-0.5 sm:scale-110" />
            </span>
          </span>
          {videoPct > 0 && !videoCompleted ? (
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5 bg-black/35">
              <span className="block h-full bg-brand-500" style={{ width: `${videoPct}%` }} />
            </span>
          ) : null}
        </Poster>
        <span id="featured-title" className="mt-4 block text-center font-display text-xl font-bold leading-snug text-ink group-hover:text-brand-ink sm:text-2xl">
          <span className="sr-only">Watch </span>
          {n === null ? lesson.title : `Lesson ${n} · ${lesson.title}`}
        </span>
      </Link>
      {newVisitor ? <p className="mt-1.5 text-center text-base text-muted sm:text-lg">Grade 12 Calculus (MCV4U)</p> : null}
    </section>
  )
}

function Poster({ lesson, eager = false, className, children }: { lesson: Lesson; eager?: boolean; className?: string; children?: ReactNode }) {
  const poster = lesson.video?.poster
  return (
    <span className={cx('relative block aspect-video overflow-hidden bg-surface-2 ring-1 ring-line', className)}>
      {poster ? (
        <img
          src={poster}
          alt=""
          width={1280}
          height={720}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.015] motion-reduce:transition-none"
        />
      ) : null}
      {children}
    </span>
  )
}

/** "Lessons" / "Test yourself", centred between two hairlines. */
function HairlineHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 sm:gap-6">
      <span aria-hidden="true" className="h-px flex-1 bg-line-strong" />
      <h2 id={id} className="shrink-0 font-display text-2xl font-medium tracking-[-0.01em] text-ink sm:text-[1.75rem]">
        {children}
      </h2>
      <span aria-hidden="true" className="h-px flex-1 bg-line-strong" />
    </div>
  )
}

// ---------------------------------------------------------------------------

function LessonRow({ lesson, progress, showStatus }: { lesson: Lesson; progress: ProgressState; showStatus: boolean }) {
  const status = lessonStatus(progress, lesson)
  const watched = showStatus && status.videoCompleted
  const practiced = showStatus && status.practiceBest !== null
  return (
    <li>
      <Link
        to={lessonPath(lesson.id)}
        className="group grid gap-3 rounded-card sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-center sm:gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] focus-visible:outline-offset-4"
      >
        <Poster lesson={lesson} className="rounded-xl">
          {lesson.video ? (
            <span className="absolute right-2 bottom-2 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-xs font-semibold text-white">
              <span className="sr-only">Video length </span>
              {formatClock(lesson.video.durationSec)}
            </span>
          ) : null}
        </Poster>
        <span className="min-w-0">
          <span className="block font-display text-lg font-bold leading-snug text-ink transition-colors group-hover:text-brand-ink sm:text-xl">
            {numberedTitle(lesson)}
          </span>
          <span className="mt-1 block text-[0.95rem] leading-relaxed text-muted">{lesson.summary}</span>
          {watched || practiced ? (
            <span className="mt-2 flex flex-wrap items-center gap-x-3 text-sm font-semibold">
              {watched ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <CheckIcon size={14} strokeWidth={2.8} />
                  Watched
                </span>
              ) : null}
              {practiced ? <span className="text-ink">Practice {status.practiceBest}%</span> : null}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  )
}

// ---------------------------------------------------------------------------

function TestYourself({ course, progress }: { course: Course; progress: ProgressState }) {
  const units = course.units.filter(hasUnitTest)
  const exam = examInfo(course)
  if (units.length === 0 && exam.questions === 0) return null
  return (
    <section aria-labelledby="tests-heading" className="mx-auto mt-16 max-w-3xl sm:mt-20">
      <HairlineHeading id="tests-heading">Test yourself</HairlineHeading>
      <ul className="mt-6 divide-y divide-line sm:mt-8">
        {units.map((unit) => (
          <TestRow key={unit.id} to={paths.unitTest(unit.id)} title={unitTestLabel(unit)} meta={formatDuration(unitTestInfo(unit).minutes)} best={unitTestBest(progress, unit)?.pct} />
        ))}
        {exam.questions > 0 ? <TestRow to={paths.exam(course.id)} title="Practice exam" meta={formatDuration(exam.minutes)} best={examBest(progress, course)?.pct} /> : null}
      </ul>
    </section>
  )
}

function TestRow({ to, title, meta, best }: { to: string; title: string; meta: string; best: number | undefined }) {
  return (
    <li>
      <Link to={to} className="group flex min-h-16 items-center gap-4 rounded-lg py-4 focus-visible:outline-offset-2">
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-bold leading-snug text-ink transition-colors group-hover:text-brand-ink">{title}</span>
          <span className="mt-0.5 block text-sm text-muted">{meta}</span>
        </span>
        {best !== undefined ? <span className="shrink-0 text-sm font-semibold text-ink">Best: {best}%</span> : null}
        <ChevronRightIcon size={18} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </Link>
    </li>
  )
}
