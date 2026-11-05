import { useParams, useSearchParams } from 'react-router-dom'
import { ComingSoonLesson as ComingSoonLessonView } from '../components/course/ComingSoonLesson'
import { adjacentReadyLessons, lessonLevels, lessonNumber, paths, questionCount, unitOf } from '../components/course/courseHelpers'
import { LessonBreadcrumb } from '../components/course/LessonBreadcrumb'
import { LessonPager, PracticeCard, QuizCard, ReviewCard, SkillsCard } from '../components/course/LessonCards'
import { Container } from '../components/layout/Container'
import { NotFoundView } from '../components/layout/NotFoundView'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { MathText } from '../components/math/MathText'
import { MasterySquares } from '../components/progress/MasterySquares'
import { ClockIcon, SparkleIcon } from '../components/ui/Icon'
import { EndCard } from '../components/video/EndCard'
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

/** keeps "20 min" / "12 questions" together when the end card wraps on a phone */
const NBSP = '\u00a0'

function parseStart(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === '') return undefined
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

function withUnit(course: Course, lesson: Lesson | undefined): { unit: Unit; lesson: Lesson } | undefined {
  const unit = lesson ? unitOf(course, lesson.id) : undefined
  return unit && lesson ? { unit, lesson } : undefined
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

  const nextLoc = withUnit(course, next)
  const endScreen = ({ replay }: { replay: () => void }) => (
    <EndCard
      practice={
        lesson.practice
          ? { to: paths.practice(lesson.id), meta: `~${questionCount(lesson.practice)}${NBSP}questions · ~${lesson.practice.targetMinutes}${NBSP}min` }
          : undefined
      }
      quiz={lesson.quiz ? { to: paths.quiz(lesson.id), meta: `Timed · ${lesson.quiz.timeLimitMinutes}${NBSP}min` } : undefined}
      next={nextLoc ? { to: paths.lesson(course, nextLoc.unit, nextLoc.lesson), title: nextLoc.lesson.title } : undefined}
      onReplay={replay}
    />
  )

  return (
    <Container size="wide" className="pb-4 pt-4 sm:pt-6">
      <LessonBreadcrumb course={course} unit={unit} />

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
            next={nextLoc}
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
  return (
    <Container size="narrow" className="pb-4 pt-4 sm:pt-6">
      <ComingSoonLessonView course={course} unit={unit} lesson={lesson} />
    </Container>
  )
}
