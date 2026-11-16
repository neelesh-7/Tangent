// "My progress" dashboard (owned by WP4): Overview · Activity · Mistakes.
import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FEATURES } from '../config'
import { AccountDialog } from '../components/account/AccountDialog'
import { Toaster } from '../components/account/Toaster'
import { paths } from '../components/course/courseHelpers'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { ActivityCalendar } from '../components/progress/ActivityCalendar'
import { ActivityLog } from '../components/progress/ActivityLog'
import { CourseMasteryCard } from '../components/progress/CourseMasteryCard'
import { plural } from '../components/progress/format'
import { AlertIcon, ArrowRightIcon, ChartIcon, CloudIcon, CogIcon, TargetIcon } from '../components/progress/icons'
import { MistakesLog } from '../components/progress/MistakesLog'
import { reviewHref } from '../components/progress/names'
import { ReviewDueCard } from '../components/progress/ReviewDue'
import { PracticeHistory, TestsHistory } from '../components/progress/SessionHistory'
import { StatCard } from '../components/progress/StatCard'
import { buttonClass, cardClass, cx, sectionTitleClass, tintedCardClass } from '../components/progress/styles'
import { useVisibleStreak } from '../components/progress/streak'
import { StreakStat } from '../components/progress/WeeklyStreak'
import { WeakSpots } from '../components/progress/WeakSpots'
import { Tabs } from '../components/ui/Tabs'
import { courses, lessonPath } from '../content'
import { useAccount } from '../lib/progress/account'
import { PREF_KEYS, readPref, writePref } from '../lib/progress/preferences'
import {
  assessmentHistory,
  continueLesson,
  courseStarted,
  dailyActivity,
  hasActivity,
  openMisconceptionCount,
  practiceHistory,
  totals,
  weakSkills,
} from '../lib/progress/selectors'
import { isProgressPersistent, useProgress } from '../lib/progress/store'
import type { ProgressState } from '../lib/progress/types'

const PAGE_TITLE_ID = 'progress-title'

type TabId = 'overview' | 'activity' | 'mistakes'
const TAB_IDS: readonly TabId[] = ['overview', 'activity', 'mistakes']

function initialTab(): TabId {
  const saved = readPref(PREF_KEYS.progressTab)
  return (TAB_IDS as readonly string[]).includes(saved ?? '') ? (saved as TabId) : 'overview'
}

export default function ProgressPage() {
  useDocumentTitle('My progress')
  const state = useProgress()
  const { account } = useAccount()
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <Container className="pt-8 pb-16 sm:pt-12">
      <header className="flex flex-wrap items-start justify-between gap-4 motion-safe:animate-rise">
        <div className="max-w-2xl">
          <h1 id={PAGE_TITLE_ID} tabIndex={-1} className="text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
            My progress
          </h1>
          <p className="mt-3 text-lg leading-relaxed text-muted">What you’ve watched, practised and tested, and what to work on next.</p>
        </div>
        <Link to="/settings" className={buttonClass('ghost', 'sm', 'min-h-11 text-muted')}>
          <CogIcon size={18} />
          Settings
        </Link>
      </header>

      <div className="mt-6 space-y-3 empty:hidden">
        {!isProgressPersistent() ? <StorageWarning signedIn={account !== null} /> : null}
        {account === null && FEATURES.accounts ? <SignedOutBanner onCreate={() => setDialogOpen(true)} /> : null}
      </div>

      {hasActivity(state) ? <Dashboard state={state} /> : <EmptyState state={state} />}

      {FEATURES.accounts ? <AccountDialog open={dialogOpen} onClose={() => setDialogOpen(false)} /> : null}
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
  const [tab, setTab] = useState<TabId>(initialTab)
  const openMistakes = openMisconceptionCount(state)

  return (
    <Tabs<TabId>
      label="Progress views"
      variant="underline"
      className="mt-8"
      value={tab}
      onValueChange={(t) => {
        setTab(t)
        writePref(PREF_KEYS.progressTab, t === 'overview' ? null : t)
      }}
      tabs={[
        { id: 'overview', label: 'Overview', panel: <Overview state={state} openMistakes={openMistakes} /> },
        { id: 'activity', label: 'Activity', panel: <ActivityPanel state={state} /> },
        {
          id: 'mistakes',
          label: 'Mistakes',
          badge:
            openMistakes > 0 ? (
              <span className="rounded-full bg-danger-soft px-1.5 text-xs font-semibold text-danger tabular-nums">
                {openMistakes}
                <span className="sr-only"> to fix</span>
              </span>
            ) : undefined,
          panel: <MistakesPanel state={state} />,
        },
      ]}
    />
  )
}

function Overview({ state, openMistakes }: { state: ProgressState; openMistakes: number }) {
  const t = useMemo(() => totals(state), [state])
  const started = useMemo(() => courses.filter((c) => c.status === 'ready' && courseStarted(state, c)), [state])
  const weak = useMemo(() => weakSkills(state, 5), [state])
  const activity = useMemo(() => dailyActivity(state), [state])
  const tests = useMemo(() => assessmentHistory(state), [state])
  const practice = useMemo(() => practiceHistory(state), [state])
  const practiceSec = useMemo(() => {
    const byId = new Map(state.attempts.map((a) => [a.id, a.timeSec]))
    return new Map(state.sessions.map((s) => [s.id, s.attemptIds.reduce((n, id) => n + (byId.get(id) ?? 0), 0)]))
  }, [state])
  const streak = useVisibleStreak(state)
  const accuracy = t.questions > 0 ? Math.round((t.correct / t.questions) * 100) : null

  return (
    <>
      <dl className={cx('grid grid-cols-2 gap-3 sm:grid-cols-3', streak ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
        <StatCard label="Questions answered" value={t.questions.toLocaleString('en-CA')} />
        <StatCard label="Accuracy" value={accuracy === null ? '–' : accuracy} unit={accuracy === null ? undefined : '%'} />
        <StatCard label="Minutes watched" value={t.minutesWatched.toLocaleString('en-CA')} unit="min" />
        <StatCard label="Minutes practising" value={t.minutesPracticed.toLocaleString('en-CA')} unit="min" />
        <StreakStat state={state} className="col-span-2 sm:col-span-1" />
      </dl>

      <div className="mt-6 space-y-3 empty:hidden">
        <ReviewDueCard state={state} />
        {openMistakes > 0 ? <MistakesCta count={openMistakes} /> : null}
      </div>

      {started.length > 0 ? (
        <Section
          title="Course mastery"
          description="One square per skill. Practice can take a skill to Proficient; unit tests, the course exam and mastery challenges take it to Mastered."
        >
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

      <Section title="Tests & exams" description="Unit tests, the course exam and mastery challenges: marks, Ontario level, and which skills moved. Open one for the breakdown.">
        <TestsHistory sessions={tests} state={state} />
      </Section>

      <Section title="Practice history">
        <PracticeHistory sessions={practice} practiceSec={practiceSec} />
      </Section>

      <Section title="Days active" description="Days you watched or practised, over the last 10 weeks.">
        <div className={cx(cardClass, 'p-5 sm:p-6')}>
          <ActivityCalendar activity={activity} />
        </div>
      </Section>

      <Section title="Your data">
        <Link
          to="/settings"
          className={cx(cardClass, 'flex min-h-16 items-center justify-between gap-3 px-5 py-4 transition-colors hover:border-brand-400 hover:bg-brand-50')}
        >
          <span className="min-w-0">
            <span className="block font-semibold text-ink">Download, import or reset your progress</span>
            <span className="mt-0.5 block text-sm text-muted">In Settings. Progress is saved in this browser automatically.</span>
          </span>
          <ArrowRightIcon className="shrink-0 text-brand-ink" />
        </Link>
      </Section>
    </>
  )
}

function ActivityPanel({ state }: { state: ProgressState }) {
  return (
    <section aria-label="Activity log" className="mt-2">
      <p className="mb-4 text-sm text-muted">Everything you finished, newest first. Open a test or practice set to see which skills moved.</p>
      <ActivityLog state={state} />
    </section>
  )
}

function MistakesPanel({ state }: { state: ProgressState }) {
  return (
    <section aria-label="Mistakes log" className="mt-2">
      <p className="mb-4 text-sm text-muted">Every question you got wrong, with why and how to do it.</p>
      <MistakesLog state={state} />
    </section>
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
        <span className="text-muted">Create a free account (no email) to keep it on every device.</span>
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
        {signedIn
          ? 'Your account still syncs while this tab is open.'
          : FEATURES.accounts
            ? 'It will be lost when you close this tab. A free account keeps it safe.'
            : 'It will be lost when you close this tab.'}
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
        <ChartIcon size={28} />
      </span>
      <h2 className="mt-4 text-2xl font-semibold text-ink">Your progress shows up here</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">
        Watch a lesson and try the practice questions. Skill levels, test results and a log of your mistakes build up as you go.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {next ? (
          <Link to={lessonPath(next.id)} className={buttonClass('primary')}>
            Start with {next.title}
            <ArrowRightIcon size={18} />
          </Link>
        ) : null}
        {course ? (
          <Link to={paths.units()} className={buttonClass(next ? 'secondary' : 'primary')}>
            All units
          </Link>
        ) : null}
      </div>
    </div>
  )
}
