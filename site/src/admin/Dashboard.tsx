/**
 * The admin dashboard's pages, shared by its two hosts:
 *
 * - the site's /admin page (src/pages/AdminPage.tsx, loaded only when opened), signed in with the
 *   site's own account and calling the API host at API_ORIGIN;
 * - the API host's own build (AdminApp.tsx via admin.html, vite.admin.config.ts), served at
 *   /admin/ on that host when it doesn't redirect to the site (local dev).
 *
 * Each host checks the session and the admin gate itself, then shows AdminShell (the sidebar,
 * header and upload strip, AdminShell.tsx) around AdminView, the page for the hash route (#/,
 * #/jobs, #/new, ...). The home, Replace a video and Analytics are loaded only when opened, so the
 * jobs pages stay light.
 */
import { Suspense, lazy, useEffect, type ComponentType, type ReactNode } from 'react'
import { buttonClass, cx } from '../components/progress/styles'
import { Spinner } from '../components/ui/Icon'
import { keepLeaveWarning } from './currentUpload'
import type { Route } from './jobs'
import { JobDetail } from './JobDetail'
import { JobsList } from './JobsList'
import { NewLesson } from './NewLesson'
import { Panel } from './parts'
import type { JobsSummary } from './useJobsSummary'

/**
 * A page loaded only when opened. When its file doesn't load (most often because the dashboard was
 * published again since this tab opened, so the old file is gone) the page says so and offers a
 * reload, instead of the whole dashboard going blank with any upload's strip and leave warning.
 */
function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>) {
  return lazy<ComponentType<P>>(() =>
    load().then(
      (page) => ({ default: page }),
      () => ({ default: PageLoadFailed }),
    ),
  )
}

const DashboardHome = lazyPage(() => import('./home/HomePage').then((m) => m.DashboardHome))
const ReplaceVideo = lazyPage(() => import('./ReplaceVideo').then((m) => m.ReplaceVideo))
const AnalyticsPage = lazyPage(() => import('./analytics/AnalyticsPage').then((m) => m.AnalyticsPage))

export interface AdminViewProps {
  route: Route
  /** an admin call answered 401 (the session ended) */
  onAuthLost: () => void
  /** the shell's jobs poll (useJobsSummary.ts), for the home and the Jobs pages */
  summary: JobsSummary
}

/**
 * The page for the hash route. From the first render on, closing the tab asks first while an
 * upload runs (keepLeaveWarning).
 */
export function AdminView({ route, onAuthLost, summary }: AdminViewProps) {
  useEffect(() => keepLeaveWarning(), [])
  if (route.view === 'home') {
    return (
      <Suspense fallback={<PageLoading />}>
        <DashboardHome jobs={summary.jobs} jobsError={summary.error} onAuthLost={onAuthLost} />
      </Suspense>
    )
  }
  if (route.view === 'new') return <NewLesson onAuthLost={onAuthLost} />
  if (route.view === 'replace') {
    return (
      <Suspense fallback={<PageLoading />}>
        <ReplaceVideo key={route.lessonId ?? ''} lessonId={route.lessonId} onAuthLost={onAuthLost} />
      </Suspense>
    )
  }
  if (route.view === 'analytics') {
    return (
      <Suspense fallback={<PageLoading />}>
        <AnalyticsPage tab={route.tab} id={route.id} query={route.query} onAuthLost={onAuthLost} />
      </Suspense>
    )
  }
  if (route.view === 'job') return <JobDetail key={route.id} id={route.id} onAuthLost={onAuthLost} onChanged={summary.refresh} />
  return <JobsList jobs={summary.jobs} error={summary.error} checkedAt={summary.checkedAt} onRefresh={summary.refresh} />
}

/** A spinner and a short line, while a page or the session check loads. */
export function PageLoading({ children = 'Loading…', className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex items-center gap-2 text-muted', className)}>
      <Spinner /> {children}
    </div>
  )
}

/**
 * What a lazily loaded page shows when its file didn't load, under the shell's header (so an h2,
 * like every page's panels). Reloading asks first while an upload runs.
 */
function PageLoadFailed() {
  return (
    <Panel title="This page didn't load" className="mx-auto max-w-lg">
      <div className="space-y-4 text-sm leading-relaxed text-muted">
        <p>The dashboard was probably updated since this tab was opened. Reload the page to get the new version.</p>
        <button type="button" className={buttonClass('primary')} onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </div>
    </Panel>
  )
}

/** A short card in place of the dashboard (signed out, not an admin, an error), in AdminGateFrame. */
export function AdminGate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-card border border-line bg-surface p-6 shadow-card">
      <h1 className="font-display text-xl font-semibold">{title}</h1>
      <div className="space-y-4 text-sm leading-relaxed text-muted">{children}</div>
    </div>
  )
}
