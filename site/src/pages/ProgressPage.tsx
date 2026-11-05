// "My progress": one plain page — each lesson, the tests, and your mistakes (owned by WP4).
import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FEATURES } from '../config'
import { examBest, examInfo, unitTestBest } from '../components/course/assessmentInfo'
import { allLessonsOf, numberedTitle, paths } from '../components/course/courseHelpers'
import { hasUnitTest, unitTestLabel } from '../components/course/lessonOrder'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { AlertIcon } from '../components/progress/icons'
import { MistakeCard } from '../components/progress/MistakeCard'
import { Button } from '../components/ui/Button'
import { ArrowRightIcon, CheckIcon } from '../components/ui/Icon'
import { cx } from '../components/ui/cx'
import { courses, getSkill, lessonPath } from '../content'
import type { Course, Lesson } from '../content/types'
import { useAccount } from '../lib/progress/account'
import { hasActivity, isBlankAttempt, lessonStatus, mistakes } from '../lib/progress/selectors'
import { isProgressPersistent, useProgress } from '../lib/progress/store'
import type { ProgressState } from '../lib/progress/types'

/** How many of the newest mistakes the page lists (the rest come back in "Practise my mistakes"). */
const RECENT_MISTAKES = 5

const linkClass = 'inline-flex min-h-11 items-center rounded-lg font-semibold text-brand-ink underline-offset-4 hover:underline'

export default function ProgressPage() {
  useDocumentTitle('My progress')
  const state = useProgress()
  const course = courses[0]
  const lessons = course ? allLessonsOf(course) : []

  return (
    <Container size="narrow" className="pt-8 sm:pt-12">
      <h1 tabIndex={-1} className="text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
        My progress
      </h1>

      {!isProgressPersistent() ? <StorageWarning /> : null}

      {course && hasActivity(state) ? <Overview course={course} lessons={lessons} state={state} /> : <Empty firstLesson={lessons[0]} />}
      {/* Settings (download, import or reset) is in the footer, right below */}
    </Container>
  )
}

function Overview({ course, lessons, state }: { course: Course; lessons: Lesson[]; state: ProgressState }) {
  // only skills a lesson teaches (answers on a retired skill stay hidden); answers left blank only if there's nothing else
  const logged = useMemo(() => mistakes(state).filter((a) => getSkill(a.skillId) !== undefined), [state])
  const answered = logged.filter((a) => !isBlankAttempt(a))
  const recent = (answered.length > 0 ? answered : logged).slice(0, RECENT_MISTAKES)
  const units = course.units.filter(hasUnitTest)
  const exam = examInfo(course)

  return (
    <>
      <Section title="Lessons">
        <ol className="divide-y divide-line border-y border-line">
          {lessons.map((lesson) => (
            <LessonLine key={lesson.id} lesson={lesson} state={state} />
          ))}
        </ol>
      </Section>

      {units.length > 0 || exam.questions > 0 ? (
        <Section title="Tests">
          <ul className="divide-y divide-line border-y border-line">
            {units.map((unit) => (
              <TestLine key={unit.id} title={unitTestLabel(unit)} to={paths.unitTest(unit.id)} best={unitTestBest(state, unit)?.pct} />
            ))}
            {exam.questions > 0 ? <TestLine title="Practice exam" to={paths.exam(course.id)} best={examBest(state, course)?.pct} /> : null}
          </ul>
        </Section>
      ) : null}

      {logged.length > 0 ? (
        <Section title="Mistakes">
          <Button to="/review" size="lg" trailing={<ArrowRightIcon size={18} />} className="w-full sm:w-auto">
            Practise my mistakes
          </Button>
          <h3 className="mt-10 font-sans text-base font-bold tracking-normal text-ink">Recent mistakes</h3>
          <ul className="mt-3 space-y-3">
            {recent.map((a) => (
              <li key={a.id}>
                <MistakeCard attempt={a} quietAction headingLevel={4} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = `progress-${title.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <section aria-labelledby={id} className="mt-12">
      <h2 id={id} className="text-2xl font-bold text-ink">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** A lesson and only what's been done in it (nothing shown for what hasn't). */
function LessonLine({ lesson, state }: { lesson: Lesson; state: ProgressState }) {
  const { videoCompleted, practiceBest } = lessonStatus(state, lesson)
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <Link to={lessonPath(lesson.id)} className="inline-flex min-h-8 items-center font-semibold text-ink underline-offset-4 hover:text-brand-ink hover:underline pointer-coarse:min-h-11">
          {numberedTitle(lesson)}
        </Link>
        {videoCompleted || practiceBest !== null ? (
          <p className="flex flex-wrap items-center gap-x-3 text-sm font-semibold">
            {videoCompleted ? (
              <span className="inline-flex items-center gap-1 text-success">
                <CheckIcon size={14} strokeWidth={2.8} />
                Watched
              </span>
            ) : null}
            {practiceBest !== null ? <span className="text-ink">Practice {practiceBest}%</span> : null}
          </p>
        ) : null}
      </div>
      {lesson.practice ? (
        <Link to={paths.practice(lesson.id)} className={cx(linkClass, 'text-sm')}>
          Practise<span className="sr-only"> {lesson.title}</span>
        </Link>
      ) : null}
    </li>
  )
}

function TestLine({ title, to, best }: { title: string; to: string; best: number | undefined }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
      <Link to={to} className="inline-flex min-h-8 items-center font-semibold text-ink underline-offset-4 hover:text-brand-ink hover:underline pointer-coarse:min-h-11">
        {title}
      </Link>
      {best !== undefined ? <span className="text-sm font-semibold text-ink">Best: {best}%</span> : null}
    </li>
  )
}

function Empty({ firstLesson }: { firstLesson: Lesson | undefined }) {
  return (
    <div className="mt-8 rounded-card border border-line bg-surface px-6 py-12 text-center shadow-card sm:py-14">
      <h2 className="text-2xl font-bold text-ink">Your progress will show up here</h2>
      {firstLesson ? (
        <Button to={lessonPath(firstLesson.id)} size="lg" trailing={<ArrowRightIcon size={18} />} className="mt-6">
          Start lesson 1
        </Button>
      ) : null}
    </div>
  )
}

function StorageWarning() {
  const { account } = useAccount()
  return (
    <div role="status" className="mt-6 flex items-start gap-3 rounded-card border border-warning/40 bg-warning-soft p-4 text-sm text-ink">
      <AlertIcon className="mt-0.5 text-warning" />
      <p>
        <span className="font-semibold">This browser isn’t letting us save progress</span> (private browsing or blocked storage).{' '}
        {account
          ? 'Your account still syncs while this tab is open.'
          : FEATURES.accounts
            ? 'It will be lost when you close this tab. A free account keeps it safe.'
            : 'It will be lost when you close this tab.'}
      </p>
    </div>
  )
}
