import { Link, useParams, useSearchParams } from 'react-router-dom'
import { adjacentReadyLessons, lessonLevels, lessonNumber, paths, unitOf } from '../components/course/courseHelpers'
import { LessonPager, PracticeCard, QuizCard, ReviewCard, SkillsCard } from '../components/course/LessonCards'
import { Container } from '../components/layout/Container'
import { NotFoundView } from '../components/layout/NotFoundView'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { MathText } from '../components/math/MathText'
import { MasterySquares } from '../components/progress/MasterySquares'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { ArrowRightIcon, ChevronRightIcon, ClockIcon, LockIcon, PencilIcon, SparkleIcon } from '../components/ui/Icon'
import { formatClock } from '../components/ui/format'
import { VideoPlayer } from '../components/video/VideoPlayer'
import { findLessonBySlugs, type LessonLocation } from '../content'
import type { Course, Lesson, Unit } from '../content/types'
import { lessonStatus, mistakes } from '../lib/progress/selectors'
import { useProgress } from '../lib/progress/store'

export default function LessonPage() {
  const { courseSlug = '', unitSlug = '', lessonSlug = '' } = useParams()
  const loc = findLessonBySlugs(courseSlug, unitSlug, lessonSlug)
  if (!loc) {
    return (
      <NotFoundView
        title="We couldn’t find that lesson."
        message="The link might be out of date. Every lesson is listed on the course page."
      />
    )
  }
  return loc.lesson.status === 'ready' ? <ReadyLesson key={loc.lesson.id} loc={loc} /> : <ComingSoonLesson key={loc.lesson.id} loc={loc} />
}

function parseStart(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === '') return undefined
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

function withUnit(course: Course, lesson: Lesson | undefined): { unit: Unit; lesson: Lesson } | undefined {
  const unit = lesson ? unitOf(course, lesson.id) : undefined
  return unit && lesson ? { unit, lesson } : undefined
}

function Breadcrumb({ course, unit }: { course: Course; unit: Unit }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
        <li>
          <Link to={paths.course(course)} className="rounded-md font-semibold text-brand-ink hover:underline">
            {course.title}
          </Link>
        </li>
        <li aria-hidden="true" className="text-faint">
          <ChevronRightIcon size={14} />
        </li>
        <li>
          <Link to={paths.unit(course, unit)} className="rounded-md font-medium text-muted hover:text-ink hover:underline">
            Unit {unit.number}: {unit.title}
          </Link>
        </li>
      </ol>
    </nav>
  )
}

function ReadyLesson({ loc }: { loc: LessonLocation }) {
  const { course, unit, lesson } = loc
  const progress = useProgress()
  const [params] = useSearchParams()
  const startAt = parseStart(params.get('t'))
  const status = lessonStatus(progress, lesson)
  const levels = lessonLevels(progress, lesson)
  const mistakeCount = mistakes(progress, { lessonId: lesson.id }).length
  const { prev, next, nextAny } = adjacentReadyLessons(course, lesson.id)
  useDocumentTitle(`${lesson.title}${course.code ? ` — ${course.code}` : ''}`)

  const endScreen = lesson.practice ? (
    <div className="max-w-xs">
      <p className="font-display text-xl font-bold text-white">Nice work. Ready to try some?</p>
      <Button to={paths.practice(lesson.id)} className="mt-3" leading={<PencilIcon size={16} />}>
        Start practice
      </Button>
    </div>
  ) : null

  return (
    <Container size="wide" className="pb-4 pt-4 sm:pt-6">
      <Breadcrumb course={course} unit={unit} />

      <header className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent-ink">Lesson {lessonNumber(unit, lesson)}</p>
          <h1 className="mt-1.5 text-3xl font-extrabold leading-[1.08] text-ink sm:text-4xl">{lesson.title}</h1>
          <p className="mt-2 text-base leading-relaxed text-muted">{lesson.summary}</p>
        </div>
        {levels.length > 0 ? (
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted">
            <span>Lesson mastery</span>
            <MasterySquares levels={levels} size="md" />
          </div>
        ) : null}
      </header>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] xl:gap-8">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {lesson.video ? (
            <VideoPlayer lessonId={lesson.id} video={lesson.video} title={lesson.title} startAt={startAt} endScreen={endScreen} />
          ) : (
            <div className="grid aspect-video place-items-center rounded-card border border-dashed border-line-strong bg-surface text-center">
              <div className="px-6">
                <ClockIcon size={28} className="mx-auto text-muted" />
                <p className="mt-2 font-semibold text-ink">The video for this lesson is on its way</p>
                <p className="mt-1 text-sm text-muted">Practice and the quiz are ready now.</p>
              </div>
            </div>
          )}
        </div>

        <aside aria-label="Practise this lesson" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="space-y-4 lg:sticky lg:top-[calc(var(--app-header-h)+1.5rem)]">
            <PracticeCard lesson={lesson} status={status} />
            <QuizCard lesson={lesson} status={status} />
            {mistakeCount > 0 ? <ReviewCard lessonId={lesson.id} count={mistakeCount} /> : null}
            {lesson.skills.length > 0 ? <SkillsCard lesson={lesson} levels={levels} /> : null}
          </div>
        </aside>

        <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
          {lesson.notes ? (
            <section aria-labelledby="key-ideas" className="rounded-card border border-line bg-surface p-5 sm:p-6">
              <h2 id="key-ideas" className="flex items-center gap-2 text-xl font-bold text-ink">
                <SparkleIcon size={20} className="text-accent-500" />
                Key ideas
              </h2>
              <MathText source={lesson.notes} block className="prose-notes mt-3 text-[0.98rem] text-ink" />
            </section>
          ) : null}
          <LessonPager
            course={course}
            prev={withUnit(course, prev)}
            next={withUnit(course, next)}
            upcoming={next ? undefined : withUnit(course, nextAny)}
          />
        </div>
      </div>
    </Container>
  )
}

function ComingSoonLesson({ loc }: { loc: LessonLocation }) {
  const { course, unit, lesson } = loc
  useDocumentTitle(`${lesson.title} — coming soon`)
  const firstReady = course.units.flatMap((u) => u.lessons.map((l) => ({ unit: u, lesson: l }))).find((x) => x.lesson.status === 'ready')

  return (
    <Container size="narrow" className="pb-4 pt-4 sm:pt-6">
      <Breadcrumb course={course} unit={unit} />
      <p className="mt-4 text-xs font-bold uppercase tracking-[0.12em] text-accent-ink">Lesson {lessonNumber(unit, lesson)}</p>
      <h1 className="mt-1.5 text-3xl font-extrabold leading-[1.08] text-ink sm:text-4xl">{lesson.title}</h1>
      <p className="mt-2 text-base text-muted">{lesson.summary}</p>

      <div className="mt-6 overflow-hidden rounded-card border border-line bg-surface shadow-card">
        <div className="relative grid aspect-[16/7] place-items-center overflow-hidden border-b border-line bg-surface-2">
          <div aria-hidden="true" className="bg-graph mask-fade absolute inset-0" />
          <div className="relative text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-surface text-muted shadow-card">
              <LockIcon size={24} />
            </span>
            <p className="mt-3 font-display text-xl font-bold text-ink">This lesson is on its way</p>
            <p className="mt-1 text-sm text-muted">We’re recording the video and writing the practice questions now.</p>
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <h2 className="font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">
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
                      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm ${current ? 'bg-surface-2 font-semibold text-ink' : 'text-muted'}`}
                    >
                      <span className="w-8 font-mono text-xs">{lessonNumber(unit, l)}</span>
                      <span className="flex-1">{l.title}</span>
                      <Badge tone="outline" size="sm">
                        Soon
                      </Badge>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            {firstReady ? (
              <Button to={paths.lesson(course, firstReady.unit, firstReady.lesson)} trailing={<ArrowRightIcon size={16} />}>
                Try a ready lesson
              </Button>
            ) : null}
            <Button to={paths.course(course)} variant="secondary">
              Back to the course
            </Button>
          </div>
        </div>
      </div>
    </Container>
  )
}
