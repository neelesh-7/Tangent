import { useMemo } from 'react'
import { ChallengeCard, ExamCard } from '../components/course/AssessmentCards'
import { challengeInfo, examInfo } from '../components/course/assessmentInfo'
import { paths } from '../components/course/courseHelpers'
import { UnitsOverview } from '../components/course/UnitsOverview'
import { UpNextCard } from '../components/course/UpNextCard'
import { Container } from '../components/layout/Container'
import { ReviewDueChip } from '../components/progress/ReviewDue'
import { WeeklyStreakChip } from '../components/progress/WeeklyStreak'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Button } from '../components/ui/Button'
import {
  ArrowRightIcon,
  UserIcon,
} from '../components/ui/Icon'
import { TangentPlot } from '../components/ui/TangentPlot'
import { DEFAULT_COURSE_SLUG, FEATURES } from '../config'
import { courses, getCourse } from '../content'
import type { Course } from '../content/types'
import { hasCourseActivity, nextStep, type NextStep } from '../lib/nextStep'
import type { ProgressState } from '../lib/progress/types'
import { useProgress } from '../lib/progress/store'

export default function HomePage() {
  useDocumentTitle(null)
  const progress = useProgress()
  const flagship = getCourse(DEFAULT_COURSE_SLUG) ?? courses[0]
  const returning = hasCourseActivity(progress, flagship)
  // home only: a due mastery challenge may take the Up next slot
  const step = useMemo(() => nextStep(progress, flagship, undefined, { challenge: true }), [progress, flagship])

  return (
    <>
      <Hero course={flagship} progress={progress} returning={returning} step={step} />
      {returning ? <KeepGoing course={flagship} progress={progress} step={step} /> : null}
      <UnitsOverview course={flagship} />
      {FEATURES.accounts ? <AccountStrip /> : null}
    </>
  )
}

// ---------------------------------------------------------------------------

function Hero({ course, progress, returning, step }: { course: Course; progress: ProgressState; returning: boolean; step: NextStep | null }) {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div aria-hidden="true" className="bg-graph mask-fade pointer-events-none absolute inset-0 opacity-80" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-10 h-[28rem] w-[38rem] rounded-full bg-brand-200/40 blur-3xl dark:bg-brand-600/15"
      />
      <Container size="wide" className="relative grid grid-cols-[minmax(0,1fr)] items-center gap-10 pb-14 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:pb-20 lg:pt-20">
        <div className="animate-rise">
          <h1 className="text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.035em] text-ink sm:text-6xl xl:text-[4.25rem]">
            Learn calculus properly: <span className="marker">understand it, then apply it.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
            <strong className="font-semibold text-ink">Free, with no sign-up.</strong> Short video lessons, practice that shows you{' '}
            <em className="text-ink">why</em> an answer is wrong, then timed unit tests and a practice exam, all in the order your school
            teaches them.
          </p>

          {/* progress widgets: spaced-review reminder (only when something is due) and the quiet weekly
              streak (only once a week has been earned; can be hidden in Settings). Empty → no gap. */}
          <div className="mt-6 flex flex-wrap items-center gap-3 empty:hidden">
            <ReviewDueChip state={progress} />
            <WeeklyStreakChip state={progress} />
          </div>

          {step ? <UpNextCard step={step} tone="flat" className="mt-7 max-w-xl" /> : null}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {step ? (
              <Button to={paths.units()} size="lg" variant="secondary">
                All units
              </Button>
            ) : returning ? (
              <>
                <Button to={paths.units()} size="lg" trailing={<ArrowRightIcon size={18} />}>
                  All units
                </Button>
                <Button to="/progress" size="lg" variant="secondary">
                  My progress
                </Button>
              </>
            ) : (
              <>
                <Button to={course.units[0] ? paths.unit(course, course.units[0]) : paths.units()} size="lg" trailing={<ArrowRightIcon size={18} />}>
                  Start learning
                </Button>
              </>
            )}
          </div>

        </div>

        <div className="relative animate-rise [animation-delay:120ms]">
          <TangentPlot className="lg:rotate-[0.6deg]" />
          <p className="mt-3 text-center text-xs text-muted">
            The derivative is the slope of the tangent line. <span className="hidden pointer-fine:inline">Move your mouse over the graph.</span>
            <span className="pointer-fine:hidden">Drag across the graph.</span>
          </p>
        </div>
      </Container>
    </section>
  )
}

// ---------------------------------------------------------------------------

/** Returning visitors: the mastery challenge (once unlocked) and the course exam, under the hero. */
function KeepGoing({ course, progress, step }: { course: Course; progress: ProgressState; step: NextStep | null }) {
  const showExam = examInfo(course).questions > 0 && step?.kind !== 'exam'
  const showChallenge = step?.kind !== 'challenge' && challengeInfo(progress, course).unlocked
  if (!showExam && !showChallenge) return null
  return (
    <section aria-label="Test yourself" className="border-b border-line bg-surface-2/40 py-8 sm:py-10">
      <Container size="wide" className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {showChallenge ? <ChallengeCard course={course} progress={progress} /> : null}
        {showExam ? <ExamCard course={course} progress={progress} headingLevel={2} /> : null}
      </Container>
    </section>
  )
}

// ---------------------------------------------------------------------------

function AccountStrip() {
  return (
    <section aria-labelledby="account-heading">
      <Container size="wide">
        <div className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6 shadow-card sm:flex-row sm:items-center sm:p-8">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-ink">
            <UserIcon size={24} />
          </span>
          <div className="flex-1">
            <h2 id="account-heading" className="text-xl font-bold text-ink">
              Want your progress on your phone too?
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              It already saves in this browser. Choose a username and password (no email needed) and it will sync
              everywhere you sign in.
            </p>
          </div>
          <Button to="/account" variant="secondary" trailing={<ArrowRightIcon size={16} />}>
            Save my progress
          </Button>
        </div>
      </Container>
    </section>
  )
}
