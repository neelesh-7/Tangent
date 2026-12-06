// "My progress" (docs/REDESIGN.md section 6): the title, the numbers as columns, then the
// Overview, Activity and Mistakes tabs, each a list of imdday rows. No ring here: students read.
import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FEATURES } from '../config'
import { AccountDialog } from '../components/account/AccountDialog'
import { Toaster } from '../components/account/Toaster'
import { paths } from '../components/course/courseHelpers'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { ActivityCalendar } from '../components/progress/ActivityCalendar'
import { ActivityLog } from '../components/progress/ActivityLog'
import { CourseLessons } from '../components/progress/CourseLessons'
import { plural } from '../components/progress/format'
import { AlertIcon, ArrowRightIcon, ChartIcon, CloudIcon, CogIcon, TargetIcon } from '../components/progress/icons'
import { MistakesLog } from '../components/progress/MistakesLog'
import { mistakesToFix } from '../components/progress/mistakesToFix'
import { reviewHref } from '../components/progress/names'
import { ActionRow, PageSection } from '../components/progress/PageSections'
import { focusableTitle } from '../components/progress/pageStyles'
import { practiceSecondsBySession } from '../components/progress/practiceTime'
import { ReviewDueCard } from '../components/progress/ReviewDue'
import { PracticeHistory, TestsHistory } from '../components/progress/SessionHistory'
import { StatCard } from '../components/progress/StatCard'
import { buttonClass, cx } from '../components/progress/styles'
import { useVisibleStreak } from '../components/progress/streak'
import { StreakStat } from '../components/progress/WeeklyStreak'
import { PageHeader } from '../components/ui/PageHeader'
import { Row, RowList } from '../components/ui/Rows'
import { Tabs } from '../components/ui/Tabs'
import { courses, lessonPath } from '../content'
import { useStaggerIn } from '../lib/motion'
import { useAccount } from '../lib/progress/account'
import { PREF_KEYS, readPref, recordFirstVisit, writePref } from '../lib/progress/preferences'
import {
  assessmentHistory,
  continueLesson,
  courseStarted,
  dailyActivity,
  firstActivityAt,
  hasActivity,
  practiceHistory,
  totals,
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
  // the mistakes still to fix: the badge, the Overview's row and the log count the same ones
  // (mistakesToFix.ts; those on a held-back skill stay in the log, but review no longer asks them)
  const toFix = useMemo(() => mistakesToFix(state).size, [state])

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
        { id: 'overview', label: 'Overview', panel: <Overview state={state} toFix={toFix} /> },
        { id: 'activity', label: 'Activity', panel: <ActivityPanel state={state} /> },
        {
          id: 'mistakes',
          label: 'Mistakes',
          badge:
            toFix > 0 ? (
              <span className="rounded-full bg-danger-soft px-1.5 text-xs font-semibold text-danger tabular-nums">
                {toFix}
                <span className="sr-only"> to fix</span>
              </span>
            ) : undefined,
          panel: <MistakesPanel state={state} />,
        },
      ]}
    />
  )
}

function Overview({ state, toFix }: { state: ProgressState; toFix: number }) {
  const t = useMemo(() => totals(state), [state])
  const started = useMemo(() => courses.filter((c) => c.status === 'ready' && courseStarted(state, c)), [state])
  const activity = useMemo(() => dailyActivity(state), [state])
  // the calendar starts at the earliest first visit: this browser's, the one synced from another
  // device, or the first activity if that was earlier still
  const [visit] = useState(() => recordFirstVisit())
  const firstDay = useMemo(() => Math.min(visit, state.firstVisit ?? visit, firstActivityAt(state) ?? visit), [visit, state])
  const tests = useMemo(() => assessmentHistory(state), [state])
  const practice = useMemo(() => practiceHistory(state), [state])
  // each set's answering time with its bonus question's, as the activity log counts it
  const practiceSec = useMemo(() => practiceSecondsBySession(state), [state])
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
        {toFix > 0 ? <MistakesCta count={toFix} /> : null}
      </div>

      {started.length > 0 ? (
        <PageSection title="Lessons">
          <div className="space-y-[calc(2.5rem+3vw)]">
            {started.map((c) => (
              <CourseLessons key={c.id} course={c} state={state} />
            ))}
          </div>
        </PageSection>
      ) : null}

      <PageSection title="Tests & exams">
        <TestsHistory sessions={tests} />
      </PageSection>

      <PageSection title="Practice history">
        <PracticeHistory sessions={practice} practiceSec={practiceSec} />
      </PageSection>

      <PageSection title="Days active">
        <ActivityCalendar activity={activity} firstDay={firstDay} />
      </PageSection>

      <PageSection title="Your data">
        <RowList as="ul">
          <Row
            title="Download, import or reset your progress"
            titleAs="h3"
            titleClassName="text-medium text-ink"
            to="/settings"
            stretch
            meta="In Settings"
          />
        </RowList>
      </PageSection>
    </>
  )
}

/**
 * A tab's log under its h2, read out but not shown (the tab above already names it): the page's
 * headings go h1, then h2, and the Mistakes log's h3 rows sit under it, never straight under the h1.
 */
function LogPanel({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="mt-4">
      <h2 id={titleId} className="sr-only">
        {title}
      </h2>
      {children}
    </section>
  )
}

function ActivityPanel({ state }: { state: ProgressState }) {
  return (
    <LogPanel title="Activity log">
      <ActivityLog state={state} />
    </LogPanel>
  )
}

function MistakesPanel({ state }: { state: ProgressState }) {
  return (
    <LogPanel title="Mistakes log">
      <MistakesLog state={state} />
    </LogPanel>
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
      <p>{plural(count, 'mistake')} still to fix.</p>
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
      <div className="mt-4 flex flex-wrap gap-3">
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
