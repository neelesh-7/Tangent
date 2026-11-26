/**
 * The dashboard's home (#/, and any hash that isn't another page): four stat cards (visitors today,
 * on the site now, accounts, jobs waiting for review), the jobs that changed last, quick stats for
 * the last 7 days and the lessons opened most this week. Rendered by AdminView (Dashboard.tsx) under
 * the shell's header.
 *
 * Its data: the jobs list from the shell's own poll (props), the Analytics tabs' 7-day report from
 * GET /api/admin/analytics (refreshed every 5 minutes while the tab is visible and as soon as the
 * Eastern day changes; the server caches it for 60 s) and who is on the site now from
 * GET /api/admin/analytics/live (every 30 s, as the Overview tab polls it). The figures come from
 * homeModel.ts, built with the tabs' own helpers, so each card agrees with the tab it links to. A
 * 401 from either call signs the page out; any other error shows in the card or panel it affects
 * (announced to screen readers once per call), and the rest of the page keeps working.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { buttonClass, cardClass, cx } from '../../components/progress/styles'
import { ActivityIcon, ClockIcon, EyeIcon, PlusIcon, UsersIcon, type IconComponent } from '../../components/ui/Icon'
import { Skeleton } from '../../components/ui/Skeleton'
import { ApiError } from '../../lib/api'
import { torontoDay, type AnalyticsReport, type LiveReport } from '../../lib/stats/contract'
import { errorText } from '../adminApi'
import { LIVE_POLL_MS, analyticsApi } from '../analytics/analyticsApi'
import { EMPTY, fmtCount, fmtPct } from '../analytics/chartMath'
import { Counts, STANDING_NOTE, outline } from '../analytics/model'
import { useNow, usePolling } from '../hooks'
import { relativeTime, routeHash, type StatusTone } from '../jobs'
import { Arrow, Notice, panelTitleClass } from '../parts'
import type { Job } from '../types'
import {
  accountsFigure,
  liveFigure,
  quickStats,
  recentActivity,
  reviewFigure,
  topLessons,
  visitorsFigure,
  weekFilters,
  weekHref,
  type ActivityRow,
  type Figure,
  type QuickStat,
  type TopLesson,
} from './homeModel'

export interface DashboardHomeProps {
  /** the shell's jobs poll: null until its first answer */
  jobs: readonly Job[] | null
  /** the last jobs poll's error text, or null */
  jobsError: string | null
  /** an admin call answered 401 */
  onAuthLost: () => void
}

/** How often the 7-day report is fetched again while the page is open (the server caches it 60 s). */
const REPORT_POLL_MS = 5 * 60_000

/** The dashboard's home: loads this week's report and the live count, then shows HomeView. */
export function DashboardHome({ jobs, jobsError, onAuthLost }: DashboardHomeProps): ReactNode {
  const today = torontoDay(useNow(60_000))
  const now = useNow(30_000)
  const report = useWeekReport(today, onAuthLost)
  const live = useLive(onAuthLost)
  return <HomeView jobs={jobs} jobsError={jobsError} report={report.data} reportError={report.error} live={live.data} liveError={live.error} today={today} now={now} />
}

interface Loaded<T> {
  data: T | null
  error: string | null
}

/**
 * The Analytics tabs' "7 days" report ending `today`, fetched now, every REPORT_POLL_MS while the
 * tab is visible, and at once when the Eastern day changes. Only the newest call's answer is kept; a
 * failed refresh keeps the last figures for the same days (the cards mark them as not updated). An
 * answer or error for other days (yesterday's 7, after midnight) counts as nothing loaded yet, so
 * the page never shows the day just ended as today.
 */
function useWeekReport(today: string, onAuthLost: () => void): Loaded<AnalyticsReport> {
  const { from, to } = weekFilters(today)
  const key = `${from}|${to}`
  const [state, setState] = useState<Loaded<AnalyticsReport> & { key: string }>({ key, data: null, error: null })
  const seq = useRef(0)
  const load = useCallback(() => {
    const mine = ++seq.current
    analyticsApi.report(from, to).then(
      (data) => {
        if (mine === seq.current) setState({ key, data, error: null })
      },
      (err: unknown) => {
        if (mine !== seq.current) return
        if (err instanceof ApiError && err.status === 401) return onAuthLost()
        setState((s) => ({ key, data: s.key === key ? s.data : null, error: errorText(err) }))
      },
    )
  }, [from, to, key, onAuthLost])
  usePolling(load, REPORT_POLL_MS)

  // a new day: its 7 days at once, not at the next tick (usePolling loaded the first ones)
  const loadedFor = useRef(key)
  useEffect(() => {
    if (loadedFor.current === key) return
    loadedFor.current = key
    load()
  }, [key, load])

  return state.key === key ? state : { data: null, error: null }
}

/** Who is on the site now, every LIVE_POLL_MS. A failed check drops the old count, which would be out of date. */
function useLive(onAuthLost: () => void): Loaded<LiveReport> {
  const [state, setState] = useState<Loaded<LiveReport>>({ data: null, error: null })
  const inFlight = useRef(false)
  const tick = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    try {
      setState({ data: await analyticsApi.live(), error: null })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onAuthLost()
      setState({ data: null, error: errorText(err) })
    } finally {
      inFlight.current = false
    }
  }, [onAuthLost])
  usePolling(() => void tick(), LIVE_POLL_MS)
  return state
}

export interface HomeViewProps {
  jobs: readonly Job[] | null
  jobsError: string | null
  /** the 7-day report, or null until it first loads */
  report: AnalyticsReport | null
  reportError: string | null
  live: LiveReport | null
  liveError: string | null
  /** today in Eastern time, 'YYYY-MM-DD' (the links' 7 days end here) */
  today: string
  /** Date.now(), for "3 min ago" */
  now: number
}

/** The home page for some data: everything it shows comes from these props. Exported for tests. */
export function HomeView({ jobs, jobsError, report, reportError, live, liveError, today, now }: HomeViewProps): ReactNode {
  const o = outline()
  const counts = useMemo(() => (report ? new Counts(report.rows) : null), [report])
  const quick = useMemo(() => (report && counts ? quickStats(counts, report, o) : null), [report, counts, o])
  const top = useMemo(() => (report && counts ? topLessons(counts, report, o) : null), [report, counts, o])
  const recent = useMemo(() => (jobs ? recentActivity(jobs, o) : null), [jobs, o])

  return (
    <div className="space-y-6 lg:space-y-8">
      <section aria-labelledby="home-glance">
        <h2 id="home-glance" className="sr-only">
          At a glance
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={EyeIcon}
            label="Visitors today"
            href={weekHref(today, 'overview')}
            figure={report ? visitorsFigure(report.uniques) : null}
            error={reportError}
          />
          <StatCard
            icon={ActivityIcon}
            label="On the site now"
            href={weekHref(today, 'overview')}
            figure={live ? liveFigure(live) : null}
            error={liveError}
            // the one place the live check's error shows
            announce
          />
          <StatCard
            icon={UsersIcon}
            label="Accounts"
            href={weekHref(today, 'accounts')}
            figure={report ? accountsFigure(report.accounts) : null}
            error={reportError}
          />
          <StatCard
            icon={ClockIcon}
            label="Waiting for review"
            href={routeHash({ view: 'jobs' })}
            figure={jobs ? reviewFigure(jobs) : null}
            error={jobsError}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:gap-8 xl:grid-cols-3">
        <HomePanel
          id="home-recent"
          title="Recent activity"
          subtitle="Jobs, latest change first"
          action={<PanelLink href={routeHash({ view: 'jobs' })}>All jobs</PanelLink>}
          className="xl:col-span-2"
        >
          {jobsError ? (
            <Notice tone="error" className="mb-3">
              {jobsError}
            </Notice>
          ) : null}
          {recent === null ? (
            jobsError ? null : (
              <RecentSkeleton />
            )
          ) : recent.length === 0 ? (
            <NoJobs />
          ) : (
            <RecentList rows={recent} now={now} />
          )}
        </HomePanel>

        <HomePanel id="home-quick" title="Quick stats" subtitle="Last 7 days" footer={STANDING_NOTE}>
          {reportError ? (
            <Notice tone="error" className="mb-3">
              {reportError}
            </Notice>
          ) : null}
          {quick === null ? (
            reportError ? null : (
              <QuickSkeleton />
            )
          ) : (
            <ul className="border-t border-line">
              {quick.map((s) => (
                <li key={s.key} className="border-b border-line">
                  <QuickStatRow stat={s} href={weekHref(today, s.tab)} />
                </li>
              ))}
            </ul>
          )}
        </HomePanel>
      </div>

      <HomePanel
        id="home-top"
        title="Top lessons"
        subtitle="Most opened this week"
        action={<PanelLink href={weekHref(today, 'lessons')}>All lessons</PanelLink>}
      >
        {/* announced once, by Quick stats */}
        {reportError ? (
          <Notice tone="error" announce={false} className="mb-3">
            {reportError}
          </Notice>
        ) : null}
        {top === null ? (
          reportError ? null : (
            <TopSkeleton />
          )
        ) : top.length === 0 ? (
          <Empty>No lessons opened this week.</Empty>
        ) : (
          <TopList lessons={top} today={today} />
        )}
      </HomePanel>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Stat cards
// ---------------------------------------------------------------------------

/**
 * One headline number, the whole card a link to its section. Until the figure arrives it shows
 * skeletons; when it can't be had, the empty dash and why; when the last refresh failed, the figure
 * stays, marked as not updated. Its error is a screen reader alert only when `announce` (no panel
 * below already announces it).
 */
function StatCard({
  icon: Icon,
  label,
  href,
  figure,
  error,
  announce = false,
}: {
  icon: IconComponent
  label: string
  href: string
  figure: Figure | null
  error: string | null
  announce?: boolean
}) {
  return (
    <a
      href={href}
      className={cx(
        cardClass,
        // the kit's interactive card: it answers the pointer with its border and a tint, never by lifting
        'flex min-w-0 flex-col gap-4 p-5 transition-[background-color,border-color] duration-200 ease-out hover:border-field hover:bg-surface-2 sm:p-6',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-body font-medium text-ink">{label}</span>
        <Icon size={22} aria-hidden="true" className="mt-0.5 shrink-0 text-ink" />
      </div>
      {figure ? (
        <div className="min-w-0">
          <p className="text-large text-ink tabular-nums">{fmtCount(figure.value)}</p>
          <p className="mt-2 text-sm text-muted">{figure.comparison}</p>
          {error ? (
            <Notice tone="error" announce={announce} className="mt-2">
              Not updated: {error}
            </Notice>
          ) : null}
        </div>
      ) : error ? (
        <div className="min-w-0">
          <p className="text-large text-faint">{EMPTY}</p>
          <Notice tone="error" announce={announce} className="mt-2">
            {error}
          </Notice>
        </div>
      ) : (
        <div>
          <span className="sr-only">Loading</span>
          <Skeleton className="h-[clamp(2rem,1.1rem+4.2vw,5rem)] w-24" />
          <Skeleton shape="text" className="mt-2 w-36 max-w-full" />
        </div>
      )}
    </a>
  )
}

// ---------------------------------------------------------------------------
// Panels
// ---------------------------------------------------------------------------

function HomePanel({
  id,
  title,
  subtitle,
  action,
  footer,
  className,
  children,
}: {
  id: string
  title: string
  subtitle: string
  action?: ReactNode
  footer?: string
  className?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className={cx(cardClass, 'flex min-w-0 flex-col p-4 sm:p-6', className)}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id={id} className={panelTitleClass}>
            {title}
          </h2>
          <p className="mt-2 text-body text-muted">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
      {footer ? <p className="mt-auto pt-6 text-sm text-muted">{footer}</p> : null}
    </section>
  )
}

function PanelLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      className="group/link inline-flex min-h-11 items-center gap-2 text-body font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2"
    >
      {children}
      <Arrow className="group-hover/link:-rotate-45" />
    </a>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-line bg-surface-2 px-4 py-6 text-center text-body text-muted">{children}</div>
}

// ---------------------------------------------------------------------------
// Recent activity
// ---------------------------------------------------------------------------

/**
 * A job's status as a small dot, tinted like its status badge (the label beside it says the same).
 * Each one keeps 3:1 against the panel and the row's hover fill in both themes (contrast.test.ts),
 * so the light theme takes the darker amber and the hollow ring takes muted, not line-strong.
 */
const DOT: Record<StatusTone, string> = {
  neutral: 'bg-brand-400',
  brand: 'bg-brand-600',
  accent: 'bg-accent-500',
  success: 'bg-success-mark',
  danger: 'bg-danger-mark',
  warning: 'bg-warning-mark',
  outline: 'border-2 border-muted',
}

function RecentList({ rows, now }: { rows: readonly ActivityRow[]; now: number }) {
  return (
    <ul className="border-t border-line">
      {rows.map((row) => {
        const when = row.at !== null ? relativeTime(row.at, now) : null
        return (
          <li key={row.id} className="border-b border-line">
            <a href={row.href} className={cx(rowLinkClass, 'flex min-h-12 items-center gap-3')}>
              <span aria-hidden="true" className={cx('size-2.5 shrink-0 rounded-full', DOT[row.tone])} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-medium text-ink">{row.title}</span>
                <span className="block text-sm text-muted">
                  {row.statusLabel}
                  {when ? <span className="sm:hidden"> · {when}</span> : null}
                </span>
              </span>
              {when ? <span className="hidden shrink-0 text-sm text-muted tabular-nums sm:block">{when}</span> : null}
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function NoJobs() {
  return (
    <Empty>
      <p>No jobs yet.</p>
      <a href={routeHash({ view: 'new' })} className={buttonClass('primary', 'sm', 'mt-3')}>
        <PlusIcon size={16} />
        New lesson
      </a>
    </Empty>
  )
}

function RecentSkeleton() {
  return (
    <div>
      <span className="sr-only">Loading jobs</span>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 border-b border-line py-3">
          <Skeleton shape="circle" className="size-2.5 shrink-0" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton shape="text" className="w-2/3" />
            <Skeleton shape="text" className="w-1/4" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Quick stats
// ---------------------------------------------------------------------------

/**
 * A row of Recent activity, Quick stats or Top lessons, the whole row one link (at least 44 px tall
 * to tap): rows divided by 1 px lines, a tint under the pointer, the focus outline just inside.
 */
const rowLinkClass = '-mx-2 block px-2 py-3 transition-colors hover:bg-surface-2 focus-visible:-outline-offset-2'

/**
 * A thin bar for a share, 0 to 1 (null: an empty track). Drawn only: the row's text says the same,
 * so the row's link is named by its words once.
 */
function MeterBar({ value, className }: { value: number | null; className?: string }) {
  return (
    <span aria-hidden="true" className={cx('block h-1.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset', className)}>
      {value === null ? null : (
        <span className="block h-full rounded-full bg-brand-600 dark:bg-brand-400" style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }} />
      )}
    </span>
  )
}

function QuickStatRow({ stat, href }: { stat: QuickStat; href: string }) {
  return (
    <a href={href} className={rowLinkClass}>
      <span className="flex items-baseline justify-between gap-3 text-body">
        <span className="min-w-0 font-medium text-ink">{stat.label}</span>
        <span className="shrink-0 font-medium text-ink tabular-nums">{fmtPct(stat.rate)}</span>
      </span>
      <MeterBar value={stat.rate} className="mt-2" />
      <span className="mt-1.5 block text-sm text-muted tabular-nums">{stat.rate === null ? 'Nothing started yet' : `of ${fmtCount(stat.started)} started`}</span>
    </a>
  )
}

function QuickSkeleton() {
  return (
    <div>
      <span className="sr-only">Loading the figures</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2 border-b border-line py-3">
          <Skeleton shape="text" className="w-1/2" />
          {/* a pill the size of the bar */}
          <Skeleton shape="circle" className="h-1.5 w-full" />
          <Skeleton shape="text" className="w-1/3" />
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Top lessons
// ---------------------------------------------------------------------------

/** The lessons, each row a link to its lesson page for the same days (a lesson this build doesn't know has none). */
function TopList({ lessons, today }: { lessons: readonly TopLesson[]; today: string }) {
  return (
    <ol className="border-t border-line">
      {lessons.map((l) => {
        const row = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-body">
              <span className="min-w-0 truncate font-medium text-ink">{l.name}</span>
              <span className="shrink-0 text-sm text-muted tabular-nums">
                <span className="text-body font-medium text-ink">{fmtCount(l.opens)}</span> {l.opens === 1 ? 'open' : 'opens'}
              </span>
            </span>
            <MeterBar value={l.ofTop} className="mt-2" />
          </>
        )
        return (
          <li key={l.id} className="border-b border-line">
            {l.slug ? (
              <a href={weekHref(today, 'lesson', l.slug)} className={rowLinkClass}>
                {row}
              </a>
            ) : (
              <div className="py-3">{row}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function TopSkeleton() {
  return (
    <div>
      <span className="sr-only">Loading the lessons</span>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="space-y-2 border-b border-line py-3">
          <Skeleton shape="text" className="w-2/5" />
          <Skeleton shape="circle" className="h-1.5 w-full" />
        </div>
      ))}
    </div>
  )
}
