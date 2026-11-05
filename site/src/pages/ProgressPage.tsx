// "My progress" dashboard (owned by builder C, see docs/ARCHITECTURE.md).
import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AccountDialog } from '../components/account/AccountDialog'
import { Toaster } from '../components/account/Toaster'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { ActivityCalendar } from '../components/progress/ActivityCalendar'
import { CourseMasteryCard } from '../components/progress/CourseMasteryCard'
import { DataControls } from '../components/progress/DataControls'
import { plural } from '../components/progress/format'
import { AlertIcon, ArrowRightIcon, CloudIcon, FlameIcon, TargetIcon } from '../components/progress/icons'
import { MistakesLog } from '../components/progress/MistakesLog'
import { reviewHref } from '../components/progress/names'
import { ReviewDueCard } from '../components/progress/ReviewDue'
import { PracticeHistory, QuizHistory } from '../components/progress/SessionHistory'
import { StatCard } from '../components/progress/StatCard'
import { buttonClass, cardClass, cx, sectionTitleClass, tintedCardClass } from '../components/progress/styles'
import { WeakSpots } from '../components/progress/WeakSpots'
import { courses, lessonPath } from '../content'
import { useAccount } from '../lib/progress/account'
import {
  continueLesson,
  courseStarted,
  dailyActivity,
  finishedSessions,
  hasActivity,
  openMisconceptionCount,
  totals,
  weakSkills,
} from '../lib/progress/selectors'
import { isProgressPersistent, useProgress } from '../lib/progress/store'
import type { ProgressState } from '../lib/progress/types'

const PAGE_TITLE_ID = 'progress-title'

export default function ProgressPage() {
  useDocumentTitle('My progress')
  const state = useProgress()
  const { account } = useAccount()
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <Container className="pt-8 pb-16 sm:pt-12">
      <header className="max-w-2xl motion-safe:animate-rise">
        <h1 id={PAGE_TITLE_ID} tabIndex={-1} className="text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
          My progress
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">Everything you’ve watched, practised and got wrong — and what to work on next.</p>
      </header>

      <div className="mt-6 space-y-3">
        {!isProgressPersistent() ? <StorageWarning signedIn={account !== null} /> : null}
        {account === null ? <SignedOutBanner onCreate={() => setDialogOpen(true)} /> : null}
      </div>

      {hasActivity(state) ? <Dashboard state={state} /> : <EmptyState state={state} />}

      <AccountDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
      <Toaster />
    </Container>
  )
}

function Section({ title, description, action, children }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="mt-12">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className={sectionTitleClass}>
            {title}
          </h2>
          {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Dashboard({ state }: { state: ProgressState }) {
  const t = useMemo(() => totals(state), [state])
  const started = useMemo(() => courses.filter((c) => c.status === 'ready' && courseStarted(state, c)), [state])
  const weak = useMemo(() => weakSkills(state, 5), [state])
  const activity = useMemo(() => dailyActivity(state), [state])
  const quizzes = useMemo(() => finishedSessions(state, 'quiz'), [state])
  const practice = useMemo(() => finishedSessions(state).filter((s) => s.mode !== 'quiz'), [state])
  const practiceSec = useMemo(() => {
    const byId = new Map(state.attempts.map((a) => [a.id, a.timeSec]))
    return new Map(state.sessions.map((s) => [s.id, s.attemptIds.reduce((n, id) => n + (byId.get(id) ?? 0), 0)]))
  }, [state])
  const openMistakes = openMisconceptionCount(state)
  const accuracy = t.questions > 0 ? Math.round((t.correct / t.questions) * 100) : null

  return (
    <>
      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Questions answered" value={t.questions.toLocaleString('en-CA')} />
        <StatCard label="Accuracy" value={accuracy === null ? '—' : accuracy} unit={accuracy === null ? undefined : '%'} />
        <StatCard label="Minutes watched" value={t.minutesWatched.toLocaleString('en-CA')} unit="min" />
        <StatCard label="Minutes practising" value={t.minutesPracticed.toLocaleString('en-CA')} unit="min" />
        <StatCard
          label="Day streak"
          value={t.streakDays}
          unit={t.streakDays === 1 ? 'day' : 'days'}
          icon={<FlameIcon size={16} />}
          tone={t.streakDays > 0 ? 'accent' : 'default'}
          hint={t.streakDays > 0 ? 'Practise today to keep it going.' : 'Answer a question to start one.'}
          className="col-span-2 sm:col-span-1"
        />
      </dl>

      <div className="mt-6 space-y-3 empty:hidden">
        <ReviewDueCard state={state} />
        {openMistakes > 0 ? <MistakesCta count={openMistakes} /> : null}
      </div>

      {started.length > 0 ? (
        <Section title="Course mastery" description="Squares show each skill in a lesson. Fill them by practising and passing quizzes.">
          <div className="space-y-4">
            {started.map((c) => (
              <CourseMasteryCard key={c.id} course={c} state={state} />
            ))}
          </div>
        </Section>
      ) : null}

      <Section title="Your weak spots" description="Skills where recent answers keep going wrong, and the mistakes behind them.">
        <WeakSpots state={state} weak={weak} />
      </Section>

      <Section title="Activity" description="Days you watched or practised, over the last 10 weeks.">
        <div className={cx(cardClass, 'p-5 sm:p-6')}>
          <ActivityCalendar activity={activity} />
        </div>
      </Section>

      <Section title="Quiz history" description="Marks, percentage and Ontario level for each quiz. Open one for marks by category.">
        <QuizHistory sessions={quizzes} />
      </Section>

      <Section title="Practice history">
        <PracticeHistory sessions={practice} practiceSec={practiceSec} />
      </Section>

      <Section title="Mistakes log" description="Every question you got wrong, with why and how to do it.">
        <MistakesLog state={state} />
      </Section>

      <Section title="Your data" description="Progress is saved in this browser automatically.">
        <DataControls afterReset={() => document.getElementById(PAGE_TITLE_ID)} />
      </Section>
    </>
  )
}

function MistakesCta({ count }: { count: number }) {
  return (
    <div className={cx(tintedCardClass('brand'), 'flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6')}>
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-600 text-on-brand">
        <TargetIcon size={24} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-semibold text-ink">Practise my mistakes</p>
        <p className="mt-0.5 text-sm text-muted">
          {plural(count, 'mistake')} still to fix. You’ll get fresh questions aimed at exactly what went wrong.
        </p>
      </div>
      <Link to={reviewHref()} className={buttonClass('primary', 'md', 'shrink-0')}>
        Practise my mistakes
        <ArrowRightIcon size={18} />
      </Link>
    </div>
  )
}

function SignedOutBanner({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-line bg-surface-2 p-4 sm:flex-row sm:items-center sm:gap-4">
      <CloudIcon size={22} className="hidden text-muted sm:block" />
      <p className="min-w-0 flex-1 text-sm text-ink">
        <span className="font-semibold">Your progress is saved on this device.</span>{' '}
        <span className="text-muted">Create a free account — no email — to keep it everywhere.</span>
      </p>
      <button type="button" onClick={onCreate} className={buttonClass('secondary', 'sm', 'shrink-0 self-start sm:self-auto')}>
        Create a free account
      </button>
    </div>
  )
}

function StorageWarning({ signedIn }: { signedIn: boolean }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-card border border-warning/40 bg-warning-soft p-4 text-sm text-ink">
      <AlertIcon className="mt-0.5 text-warning" />
      <p>
        <span className="font-semibold">This browser isn’t letting us save progress</span> (private browsing or blocked storage).{' '}
        {signedIn ? 'Your account still syncs while this tab is open.' : 'It will be lost when you close this tab — a free account keeps it safe.'}
      </p>
    </div>
  )
}

function EmptyState({ state }: { state: ProgressState }) {
  const course = courses.find((c) => c.status === 'ready')
  const next = course ? continueLesson(state, course) : null
  return (
    <div className={cx(cardClass, 'mt-8 px-6 py-10 text-center sm:py-14')}>
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-ink">
        <FlameIcon size={28} />
      </span>
      <h2 className="mt-4 text-2xl font-semibold text-ink">Your progress shows up here</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">
        Watch a lesson, try the practice questions and take the quiz. Mastery, streaks and a log of your mistakes build up as you go.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {next ? (
          <Link to={lessonPath(next.id)} className={buttonClass('primary')}>
            Start with {next.title}
            <ArrowRightIcon size={18} />
          </Link>
        ) : null}
        {course ? (
          <Link to={`/course/${course.slug}`} className={buttonClass(next ? 'secondary' : 'primary')}>
            Browse {course.title}
          </Link>
        ) : null}
      </div>
    </div>
  )
}
