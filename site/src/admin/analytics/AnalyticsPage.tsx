/**
 * Analytics: anonymous counts and account-holder figures for the site, in tabs (overview,
 * lessons, one lesson, tests, skills, accounts, site). Loaded lazily by AdminView (Dashboard.tsx)
 * (#/analytics/<tab>[/<lesson slug>][?range=&from=&to=&unit=&source=]).
 *
 * The report for the chosen days comes from GET /api/admin/analytics (cached 60 s by the server);
 * while a new range loads, the old figures stay on screen, dimmed. A 401 signs the page out.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { cx } from '../../components/ui/cx'
import { Spinner } from '../../components/ui/Icon'
import { prefersReducedMotion } from '../../components/ui/useMediaQuery'
import { ApiError } from '../../lib/api'
import { torontoDay, type AnalyticsReport } from '../../lib/stats/contract'
import { errorText } from '../adminApi'
import { useNow } from '../hooks'
import { relativeTime, routeHash } from '../jobs'
import { Notice } from '../parts'
import { analyticsApi } from './analyticsApi'
import { fmtDay } from './chartMath'
import { FilterBar } from './Filters'
import { AccountsTab } from './AccountsTab'
import { LessonDetail } from './LessonDetail'
import { LessonsTab } from './LessonsTab'
import { Counts, STANDING_NOTE, filtersQuery, outline, parseFilters, type Filters, type TabContext } from './model'
import { Overview } from './Overview'
import { SiteTab } from './SiteTab'
import { SkillsTab } from './SkillsTab'
import { TestsTab } from './TestsTab'
import { revealScrollLeft } from './tabStrip'

export interface AnalyticsPageProps {
  /** 'overview', 'lessons', 'lesson', 'tests', 'skills', 'accounts' or 'site' (anything else: the page decides) */
  tab: string
  /** the lesson of the 'lesson' tab */
  id?: string
  /** the hash's query string without '?', e.g. 'from=2026-11-01&to=2026-11-17' */
  query: string
  /** an admin call answered 401 */
  onAuthLost: () => void
}

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'lessons', label: 'Lessons' },
  { id: 'tests', label: 'Tests' },
  { id: 'skills', label: 'Skills' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'site', label: 'Site' },
] as const

/** Tabs whose tables can show account holders' exact figures instead of the anonymous counts. */
const SOURCE_TABS = new Set(['lessons', 'lesson', 'tests'])

/**
 * Scrolls the tab strip, and only the strip (scrollIntoView could move the page too), so its
 * current tab is in full view. Focus stays where it is.
 */
function revealCurrentTab(nav: HTMLElement, smooth: boolean) {
  const tab = nav.querySelector<HTMLElement>('[aria-current="page"]')
  if (!tab) return
  const navBox = nav.getBoundingClientRect()
  const tabBox = tab.getBoundingClientRect()
  const left = revealScrollLeft(
    { left: navBox.left + nav.clientLeft, scrollLeft: nav.scrollLeft, clientWidth: nav.clientWidth, scrollWidth: nav.scrollWidth },
    { left: tabBox.left, width: tabBox.width },
  )
  if (left !== null) nav.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' })
}

/**
 * If the tabs ever overflow their strip (below lg they wrap instead, so this finds nothing to do
 * there), keep the current one in view on arrival (direct loads, links from the home page) and on
 * every tab change. Arrival jumps straight there; a tab change glides unless the user prefers
 * reduced motion.
 */
function useCurrentTabInView(nav: RefObject<HTMLElement | null>, current: string) {
  const arrived = useRef(false)
  useEffect(() => {
    const strip = nav.current
    if (!strip) return
    revealCurrentTab(strip, arrived.current && !prefersReducedMotion())
    arrived.current = true
    // a direct load can lay the tabs out in the fallback font first: measure again once the web fonts are in
    const gone = new AbortController()
    const fonts = document.fonts as FontFaceSet | undefined
    if (fonts && fonts.status !== 'loaded')
      void fonts.ready.then(() => {
        if (!gone.signal.aborted) revealCurrentTab(strip, false)
      })
    // the strip can narrow after arrival (the page's scrollbar appears once the figures load, the
    // window is resized): measure again whenever its width changes
    // (the observer also reports the width it starts with: that one changes nothing, so a glide to the new tab runs on)
    const seen = { width: strip.clientWidth }
    const resized =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (strip.clientWidth === seen.width) return
            seen.width = strip.clientWidth
            revealCurrentTab(strip, false)
          })
    resized?.observe(strip)
    return () => {
      gone.abort()
      resized?.disconnect()
    }
  }, [nav, current])
}

/** Today in Eastern time, refreshed every minute. */
function useToday(): string {
  const now = useNow(60_000)
  return torontoDay(now)
}

interface Loaded {
  report: AnalyticsReport
  key: string
}

export function AnalyticsPage({ tab, id, query, onAuthLost }: AnalyticsPageProps) {
  const o = outline()
  const today = useToday()
  const now = useNow(30_000)
  const filters = useMemo(() => parseFilters(query, today, o), [query, today, o])
  const view = tab === 'lesson' || TABS.some((t) => t.id === tab) ? tab : 'overview'
  const navRef = useRef<HTMLElement>(null)
  // one lesson's page highlights the Lessons tab
  useCurrentTabInView(navRef, view === 'lesson' ? 'lessons' : view)

  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const seq = useRef(0)
  const rangeKey = `${filters.from}|${filters.to}`

  /**
   * Loads the report for the chosen days; only the newest call's answer is kept. `fresh` (Refresh)
   * asks the server to build it again instead of answering from its 60 s cache.
   */
  const fetchReport = useCallback(
    (fresh = false): Promise<void> => {
      const mine = ++seq.current
      const key = `${filters.from}|${filters.to}`
      return analyticsApi.report(filters.from, filters.to, fresh).then(
        (report) => {
          if (mine !== seq.current) return
          setLoaded({ report, key })
          setFailed(null)
        },
        (err: unknown) => {
          if (mine !== seq.current) return
          if (err instanceof ApiError && err.status === 401) return onAuthLost()
          setFailed({ key, message: errorText(err) })
        },
      )
    },
    [filters.from, filters.to, onAuthLost],
  )

  useEffect(() => {
    void fetchReport()
  }, [fetchReport])

  const refresh = () => {
    setRefreshing(true)
    void fetchReport(true).finally(() => setRefreshing(false))
  }
  const error = failed?.key === rangeKey ? failed.message : null
  const loading = refreshing || (loaded?.key !== rangeKey && error === null)

  const go = useCallback(
    (tabId: string, lessonKey?: string, f?: Filters) => {
      window.location.hash = routeHash({ view: 'analytics', tab: tabId, id: lessonKey, query: filtersQuery(f ?? filters, o) })
    },
    [filters, o],
  )

  const ctx = useMemo<TabContext | null>(() => {
    if (!loaded) return null
    return {
      report: loaded.report,
      counts: new Counts(loaded.report.rows),
      totals: new Counts(loaded.report.totals),
      filters,
      o,
      href: (tabId, lessonKey, patch) => routeHash({ view: 'analytics', tab: tabId, id: lessonKey, query: filtersQuery({ ...filters, ...patch }, o) }),
      onAuthLost,
    }
  }, [loaded, filters, o, onAuthLost])

  const stale = loading || (loaded !== null && loaded.key !== rangeKey)
  const firstDay = loaded?.report.firstDay ?? null
  // when the server built the figures (a cached report can be up to a minute old), not when they arrived
  const builtAt = loaded?.report.generatedAt ?? null
  const updated = builtAt !== null ? `Updated ${relativeTime(builtAt, Math.max(now, builtAt))}` : null

  return (
    <div className="space-y-6">
      {/* the page's title ("Analytics") is the section's, above this */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className="max-w-3xl text-body text-muted">{STANDING_NOTE}</p>
        {loaded ? <p className="text-sm text-muted">{firstDay ? `Counting since ${fmtDay(firstDay, true)}` : 'Nothing counted yet'}</p> : null}
      </div>

      {/* the kit's line tabs: the current one has a white underline (a shape, not only a colour, since
          in grey the muted text is near white too) and aria-current. Every tab is at least 44 by 44 px
          and the underline spans its whole width. Below lg the tabs wrap onto a second line, so all six
          are always in view (a strip scrolled sideways can hide whole tabs, or cut one, with nothing to
          say so: a tablet's column, beside the expanded sidebar, is about as wide as the six); from lg
          the strip scrolls sideways if it ever runs out of room. The focus outline sits just inside
          each tab, so the scroll box never clips it */}
      <nav
        ref={navRef}
        aria-label="Analytics"
        className="no-scrollbar flex gap-6 overflow-x-auto border-b border-line max-lg:flex-wrap max-lg:gap-x-5 max-lg:gap-y-0 max-lg:overflow-visible"
      >
        {TABS.map((t) => {
          const active = view === t.id || (t.id === 'lessons' && view === 'lesson')
          return (
            <a
              key={t.id}
              href={routeHash({ view: 'analytics', tab: t.id, query: filtersQuery(filters, o) })}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center px-0.5 text-body font-medium transition-colors focus-visible:-outline-offset-2',
                active ? 'border-b-2 border-brand-600 text-ink' : 'border-b-2 border-transparent text-muted hover:border-line-strong hover:text-ink',
              )}
            >
              {t.label}
            </a>
          )
        })}
      </nav>

      <FilterBar
        key={`${filters.preset}|${rangeKey}`}
        filters={filters}
        today={today}
        o={o}
        showSource={SOURCE_TABS.has(view)}
        onChange={(f) => go(view, view === 'lesson' ? id : undefined, f)}
        onOpenLesson={(slug) => go('lesson', slug)}
        updated={updated}
        onRefresh={refresh}
        loading={loading}
      />

      {error ? <Notice tone="error">{error}</Notice> : null}

      {!ctx ? (
        error ? null : (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Spinner /> Loading the figures…
          </div>
        )
      ) : (
        <div className={stale ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={stale}>
          {ctx.report.learners.partial && SOURCE_TABS.has(view) && filters.source === 'accounts' ? (
            <Notice tone="warning" className="mb-4">
              Some accounts saved progress since their figures were last built. They catch up within a few minutes.
            </Notice>
          ) : null}
          {view === 'lessons' ? (
            <LessonsTab ctx={ctx} />
          ) : view === 'lesson' ? (
            <LessonDetail ctx={ctx} lessonKey={id} />
          ) : view === 'tests' ? (
            <TestsTab ctx={ctx} />
          ) : view === 'skills' ? (
            <SkillsTab ctx={ctx} />
          ) : view === 'accounts' ? (
            <AccountsTab ctx={ctx} />
          ) : view === 'site' ? (
            <SiteTab ctx={ctx} />
          ) : (
            <Overview ctx={ctx} />
          )}
        </div>
      )}
    </div>
  )
}
