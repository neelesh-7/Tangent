// "My progress" (docs/REDESIGN.md section 6): a huge title, the numbers as columns, then the
// Overview, Activity and Mistakes tabs, each a list of imdday rows. No ring here: students read.
import { useMemo, useRef, useState } from 'react'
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
import { ActionRow, PageSection } from '../components/progress/PageSections'
import { focusableTitle } from '../components/progress/pageStyles'
import { ReviewDueCard } from '../components/progress/ReviewDue'
import { PracticeHistory, TestsHistory } from '../components/progress/SessionHistory'
import { StatCard } from '../components/progress/StatCard'
import { buttonClass, cx } from '../components/progress/styles'
import { useVisibleStreak } from '../components/progress/streak'
import { StreakStat } from '../components/progress/WeeklyStreak'
import { WeakSpots } from '../components/progress/WeakSpots'
import { PageHeader } from '../components/ui/PageHeader'
import { Row, RowList } from '../components/ui/Rows'
import { Tabs } from '../components/ui/Tabs'
import { courses, lessonPath } from '../content'
import { useStaggerIn } from '../lib/motion'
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
/** Rows of one list: a 1 px line above, between and below them, never two lines together. */
const ROWS = 'divide-y divide-line border-y border-line'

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
  const active = hasActivity(state)
  const accountStrip = account === null && FEATURES.accounts ? <SignedOutBanner onCreate={() => setDialogOpen(true)} /> : null
  const emptyState = active ? null : <EmptyState state={state} />

  return (
    <Container size="wide" className="pb-[calc(3rem+4vw)]">
      <PageHeader
        title="My progress"
        titleId={PAGE_TITLE_ID}
        description="What you’ve watched, practiced and tested, and what to work on next."
        actions={
          <Link to="/settings" className={buttonClass('ghost', 'md', '-ml-2.5')}>
            <CogIcon size={18} />
            Settings
          </Link>
        }
      />

      <div className="mt-2 space-y-4 empty:hidden">
        {!isProgressPersistent() ? <StorageWarning signedIn={account !== null} /> : null}
        {/* the account strip and, for a new student, where to start: rows of one list, one line between them */}
        {accountStrip ? (
          <div className={ROWS}>
            {accountStrip}
            {emptyState}
          </div>
        ) : null}
      </div>

      {active ? <Dashboard state={state} /> : accountStrip ? null : <div className={cx(ROWS, 'mt-[calc(1.5rem+2vw)]')}>{emptyState}</div>}

      {/* signing up or in removes the banner whose button opened the dialog: focus goes to the title */}
      {FEATURES.accounts ? (
        <AccountDialog open={dialogOpen} onClose={() => setDialogOpen(false)} finalFocus={() => focusableTitle(PAGE_TITLE_ID)} />
      ) : null}
      <Toaster />
    </Container>
  )
}

function Dashboard({ state }: { state: ProgressState }) {
  const [tab, setTab] = useState<TabId>(initialTab)
  const openMistakes = openMisconceptionCount(state)

  return (
    <Tabs<TabId>
      label="Progress views"
      variant="underline"
      className="mt-[calc(1.5rem+2vw)]"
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
  // the numbers come in one after another (once, as they scroll in; at once with motion reduced)
  const statsRef = useRef<HTMLDListElement>(null)
  useStaggerIn(statsRef, { deps: [streak !== null] })

  return (
    <>
      {/* the numbers as imdday columns: a line above each, the label, the number */}
      <dl ref={statsRef} className={cx('mt-4 grid grid-cols-2 gap-x-col-gap gap-y-8 sm:grid-cols-3', streak ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
        <StatCard variant="column" label="Questions answered" value={t.questions.toLocaleString('en-CA')} />
        <StatCard variant="column" label="Accuracy" value={accuracy === null ? '–' : accuracy} unit={accuracy === null ? undefined : '%'} />
        <StatCard variant="column" label="Minutes watched" value={t.minutesWatched.toLocaleString('en-CA')} unit="min" />
        <StatCard variant="column" label="Minutes practicing" value={t.minutesPracticed.toLocaleString('en-CA')} unit="min" />
        <StreakStat state={state} className="col-span-2 sm:col-span-1" />
      </dl>

      {/* what to do next: the spaced review and the mistakes to fix, as rows */}
      <div className="mt-[calc(2rem+2vw)] divide-y divide-line border-y border-line empty:hidden">
        <ReviewDueCard state={state} />
        {openMistakes > 0 ? <MistakesCta count={openMistakes} /> : null}
      </div>

      {started.length > 0 ? (
        <PageSection
          title="Course mastery"
          description="One square per skill. Practice can take a skill to Proficient; unit tests, the course exam and mastery challenges take it to Mastered."
        >
          <div className="space-y-[calc(2.5rem+3vw)]">
            {started.map((c) => (
              <CourseMasteryCard key={c.id} course={c} state={state} />
            ))}
          </div>
        </PageSection>
      ) : null}

      <PageSection title="Your weak spots" description="Skills where recent answers keep going wrong, and the mistakes behind them.">
        <WeakSpots state={state} weak={weak} />
      </PageSection>

      <PageSection title="Tests & exams" description="Unit tests, the course exam and mastery challenges: marks, Ontario level, and which skills moved. Open one for the breakdown.">
        <TestsHistory sessions={tests} state={state} />
      </PageSection>

      <PageSection title="Practice history">
        <PracticeHistory sessions={practice} practiceSec={practiceSec} />
      </PageSection>

      <PageSection title="Days active" description="Days you watched or practiced, over the last 10 weeks.">
        <ActivityCalendar activity={activity} />
      </PageSection>

      <PageSection title="Your data">
        <RowList as="ul">
          <Row
            title="Download, import or reset your progress"
            titleAs="h3"
            titleClassName="text-medium text-ink"
            to="/settings"
            stretch
            meta="In Settings. Progress is saved in this browser automatically."
          />
        </RowList>
      </PageSection>
    </>
  )
}

function ActivityPanel({ state }: { state: ProgressState }) {
  return (
    <section aria-label="Activity log" className="mt-4">
      <p className="mb-6 max-w-[62ch] text-body text-muted">Your practice, tests and videos, newest first, including any you haven’t finished. Open a finished test or practice set to see which skills moved.</p>
      <ActivityLog state={state} />
    </section>
  )
}

function MistakesPanel({ state }: { state: ProgressState }) {
  return (
    <section aria-label="Mistakes log" className="mt-4">
      <p className="mb-6 max-w-[62ch] text-body text-muted">Every question you got wrong, with why and how to do it.</p>
      <MistakesLog state={state} />
    </section>
  )
}

function MistakesCta({ count }: { count: number }) {
  return (
    <ActionRow
      icon={<TargetIcon size={20} />}
      title="Practice my mistakes"
      action={
        <Link to={reviewHref()} className={buttonClass('primary', 'md', 'shrink-0')}>
          Practice my mistakes
          <ArrowRightIcon size={18} />
        </Link>
      }
    >
      <p>{plural(count, 'mistake')} still to fix. You’ll get fresh questions aimed at exactly what went wrong.</p>
    </ActionRow>
  )
}

function SignedOutBanner({ onCreate }: { onCreate: () => void }) {
  return (
    <ActionRow
      icon={<CloudIcon size={20} />}
      action={
        <button type="button" onClick={onCreate} className={buttonClass('secondary', 'md', 'shrink-0')}>
          Create a free account
        </button>
      }
    >
      <p className="text-ink">
        <span className="font-medium">Your progress is saved on this device.</span>{' '}
        <span className="text-muted">Create a free account (no email) to keep it on every device.</span>
      </p>
    </ActionRow>
  )
}

function StorageWarning({ signedIn }: { signedIn: boolean }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-card border border-warning-mark bg-warning-soft p-4 text-body text-ink sm:p-5">
      <AlertIcon size={20} className="mt-0.5 text-warning-mark" />
      <p>
        <span className="font-medium">This browser isn’t letting us save progress</span> (private browsing or blocked storage).{' '}
        {signedIn
          ? 'Your account still syncs while this tab is open.'
          : FEATURES.accounts
            ? 'It will be lost when you close this tab. A free account keeps it safe.'
            : 'It will be lost when you close this tab.'}
      </p>
    </div>
  )
}

/** A new visitor: one row that says what will show here, and where to start (its lines come from the list it is in). */
function EmptyState({ state }: { state: ProgressState }) {
  const course = courses.find((c) => c.status === 'ready')
  const next = course ? continueLesson(state, course) : null
  return (
    <ActionRow icon={<ChartIcon size={20} />} title="Your progress shows up here" titleAs="h2">
      <p>Watch a lesson and try the practice questions. Skill levels, test results and a log of your mistakes build up as you go.</p>
      <div className="mt-6 flex flex-wrap gap-3">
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
    </ActionRow>
  )
}
