import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ChallengeCard, ExamCard } from '../components/course/AssessmentCards'
import { challengeInfo, examInfo } from '../components/course/assessmentInfo'
import { CourseCard } from '../components/course/CourseCard'
import { isComingLater, lessonCounts, paths, unitLabel } from '../components/course/courseHelpers'
import { UpNextCard } from '../components/course/UpNextCard'
import { Container } from '../components/layout/Container'
import { ReviewDueChip } from '../components/progress/ReviewDue'
import { WeeklyStreakChip } from '../components/progress/WeeklyStreak'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronRightIcon,
  GraduationIcon,
  PencilIcon,
  PlayIcon,
  StarIcon,
  UserIcon,
  type IconComponent,
} from '../components/ui/Icon'
import { TangentPlot } from '../components/ui/TangentPlot'
import { DEFAULT_COURSE_SLUG, FEATURES, REGION_LINE } from '../config'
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
      <HowItWorks />
      <CourseShelf progress={progress} />
      <CurriculumNote course={flagship} />
      <UniversityTeaser />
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
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 py-1 pl-1.5 pr-3 text-xs font-semibold text-muted shadow-card backdrop-blur">
            <span className="rounded-full bg-brand-600 px-2 py-0.5 font-mono text-[0.7rem] text-on-brand">MCV4U</span>
            Ontario Grade 12 · University prep
          </p>
          <h1 className="mt-5 text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.035em] text-ink sm:text-6xl xl:text-[4.25rem]">
            Grade 12 Calculus &amp; Vectors, <span className="marker">explained like your teacher would.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
            <strong className="font-semibold text-ink">Free, no sign-up.</strong> Short video lessons, practice that tells you{' '}
            <em className="text-ink">why</em> an answer is wrong, then timed unit tests and a practice exam — in the order Peel and GTA
            schools teach it.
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
              <Button to={paths.course(course)} size="lg" variant="secondary">
                Course overview
              </Button>
            ) : returning ? (
              <>
                <Button to={paths.course(course)} size="lg" trailing={<ArrowRightIcon size={18} />}>
                  Course overview
                </Button>
                <Button to="/progress" size="lg" variant="secondary">
                  My progress
                </Button>
              </>
            ) : (
              <>
                <Button to={paths.course(course)} size="lg" trailing={<ArrowRightIcon size={18} />}>
                  Start learning
                </Button>
                <Button href="#how-it-works" size="lg" variant="secondary">
                  How it works
                </Button>
              </>
            )}
          </div>

          <ul className="mt-8 grid gap-2.5 text-sm text-muted sm:grid-cols-2">
            {[
              'Progress saves in your browser automatically',
              'Worked solutions for every question',
              'Review built from your own mistakes',
              'Works great on your phone',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                  <CheckIcon size={13} strokeWidth={2.8} />
                </span>
                {item}
              </li>
            ))}
          </ul>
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

const STEPS: { icon: IconComponent; title: string; time: string; body: string }[] = [
  {
    icon: PlayIcon,
    title: 'Watch',
    time: 'Short lessons',
    body: 'Clear videos split into chapters, so you can jump straight to the example you need. Speed it up, turn on captions, pick up where you left off.',
  },
  {
    icon: PencilIcon,
    title: 'Practise',
    time: '~20 min a lesson',
    body: 'Instant feedback that explains why an answer is wrong, then the full worked solution using the same method as the video. Review sets come from your own mistakes.',
  },
  {
    icon: StarIcon,
    title: 'Unit test',
    time: '~30 min, timed',
    body: 'Every kind of question from the unit, at least once. No hints and a clock in the corner. Your marks and every solution appear when you hand it in.',
  },
  {
    icon: GraduationIcon,
    title: 'Course exam',
    time: '~1 h 30 min, timed',
    body: 'One sitting that covers every recorded lesson, so the real final exam holds no surprises.',
  },
]

function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-20 py-16 sm:py-20">
      <Container size="wide">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-accent-ink">How it works</p>
          <h2 id="how-heading" className="mt-2 text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
            Watch, practise, then test yourself.
          </h2>
        </div>
        <ol className="relative mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => {
            const Icon = step.icon
            const last = i === STEPS.length - 1
            return (
              <li
                key={step.title}
                className={`relative rounded-card border p-5 ${last ? 'border-accent-400/60 bg-accent-soft' : 'border-line bg-surface'} shadow-card`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`relative grid size-11 place-items-center rounded-xl ${last ? 'bg-accent-400 text-ink dark:text-canvas' : 'bg-brand-600 text-on-brand'}`}
                  >
                    <Icon size={20} />
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted">
                    0{i + 1} · {step.time}
                  </span>
                </div>
                <h3 className="mt-4 text-xl font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
              </li>
            )
          })}
        </ol>
      </Container>
    </section>
  )
}

// ---------------------------------------------------------------------------

function CourseShelf({ progress }: { progress: ProgressState }) {
  const highSchool = courses.filter((c) => c.category === 'high-school')
  const ready = highSchool.filter((c) => c.status === 'ready')
  const soon = highSchool.filter((c) => c.status !== 'ready')
  return (
    <section aria-labelledby="courses-heading" className="border-y border-line bg-surface-2/60 py-16 sm:py-20">
      <Container size="wide">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.12em] text-accent-ink">Courses</p>
            <h2 id="courses-heading" className="mt-2 text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
              Start with Calculus &amp; Vectors
            </h2>
          </div>
          <Link to="/courses" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-ink hover:underline">
            All courses <ChevronRightIcon size={16} />
          </Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ready.map((c) => (
            <CourseCard key={c.id} course={c} progress={progress} variant="feature" className="md:col-span-2 lg:row-span-2 lg:col-span-1" />
          ))}
          {soon.map((c) => (
            <CourseCard key={c.id} course={c} progress={progress} />
          ))}
          <Link
            to="/courses"
            className="group flex min-h-28 flex-col justify-between rounded-card border border-line bg-surface/60 p-5 transition-colors hover:border-brand-400 hover:bg-surface"
          >
            <span className="text-xs font-semibold text-muted">More on the way</span>
            <span className="flex items-center justify-between gap-3">
              <span className="font-display text-xl font-bold leading-tight text-ink">All courses, including university</span>
              <ArrowRightIcon size={20} className="shrink-0 text-brand-ink transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>
      </Container>
    </section>
  )
}

// ---------------------------------------------------------------------------

const STRANDS = [
  { letter: 'A', title: 'Rate of Change', units: 'Unit 1' },
  { letter: 'B', title: 'Derivatives and Their Applications', units: 'Units 2–5.5' },
  { letter: 'C', title: 'Geometry and Algebra of Vectors', units: 'Units 6–9' },
]

function CurriculumNote({ course }: { course: Course }) {
  const counts = lessonCounts(course)
  return (
    <section aria-labelledby="curriculum-heading" className="py-16 sm:py-20">
      <Container size="wide" className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-accent-ink">Ontario curriculum</p>
          <h2 id="curriculum-heading" className="mt-2 text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
            Built for MCV4U, in the order your school teaches it.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Lessons cover the Ontario Grade 12 Calculus and Vectors (MCV4U) expectations and follow the class’s own unit order —
            derivatives first, then their applications, curve sketching and trig, then vectors — so what you watch tonight
            matches what you saw in class today.
          </p>
          <ul className="mt-6 space-y-2.5">
            {STRANDS.map((s) => (
              <li key={s.letter} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 font-display font-extrabold text-brand-ink">
                  {s.letter}
                </span>
                <span className="flex-1 text-sm font-semibold text-ink">{s.title}</span>
                <span className="text-xs font-medium text-muted">{s.units}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm font-semibold text-ink">{REGION_LINE}</p>
        </div>

        <div className="rounded-[22px] border border-line bg-surface p-2 shadow-card sm:p-3">
          <div className="flex items-center justify-between px-3 pb-2 pt-2 sm:px-4">
            <h3 className="font-sans text-sm font-bold tracking-normal text-ink">
              {course.code} course outline
            </h3>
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
                        {isComingLater(unit) ? 'Coming later' : `${c.total} lessons${c.ready > 0 ? ` · ${c.ready} recorded` : ' · videos coming soon'}`}
                      </span>
                    </span>
                    {c.ready > 0 ? <Badge tone="success">Open</Badge> : null}
                    <ChevronRightIcon size={18} className="text-muted transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              )
            })}
          </ol>
        </div>
      </Container>
    </section>
  )
}

// ---------------------------------------------------------------------------

function UniversityTeaser() {
  const university = courses.filter((c) => c.category === 'university')
  return (
    <section aria-labelledby="uni-heading" className="pb-16 sm:pb-20">
      <Container size="wide">
        <div className="relative overflow-hidden rounded-[26px] bg-brand-900 px-6 py-10 text-white sm:px-10 sm:py-14">
          <svg aria-hidden="true" viewBox="0 0 600 300" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full opacity-30">
            <path d="M0 260 C 160 250, 220 60, 360 80 S 560 230, 600 120" fill="none" className="stroke-brand-400" strokeWidth="2" />
            <path d="M120 300 L 470 0" fill="none" className="stroke-accent-400" strokeWidth="2" strokeDasharray="4 8" />
            <path d="M0 120 C 120 140, 260 280, 420 250 S 560 120, 600 40" fill="none" className="stroke-brand-300" strokeWidth="1.5" />
          </svg>
          <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-accent-400">
                <GraduationIcon size={16} />
                Coming soon
              </p>
              <h2 id="uni-heading" className="mt-4 text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                University engineering courses
              </h2>
              <p className="mt-3 max-w-lg text-base leading-relaxed text-white/80">
                Heading to engineering? The same approach — short videos, instant feedback and review built from your mistakes —
                is coming to first- and second-year courses.
              </p>
            </div>
            <ul className="grid gap-3">
              {university.map((c) => (
                <li key={c.id} className="flex items-center gap-4 rounded-card border border-white/15 bg-white/[0.06] px-4 py-3.5 backdrop-blur-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-white">{c.title}</span>
                    <span className="block text-xs text-white/70">{c.level}</span>
                  </span>
                  <span className="rounded-full border border-white/20 px-2.5 py-1 text-[0.7rem] font-semibold text-white/80">Soon</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  )
}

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
              It already saves in this browser. Pick a username and password — no email, takes ten seconds — and it syncs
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
