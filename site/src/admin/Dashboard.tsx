/**
 * The admin dashboard's pages, shared by its two hosts:
 *
 * - the site's /admin page (src/pages/AdminPage.tsx, loaded only when opened), signed in with the
 *   site's own account and calling the API host at API_ORIGIN;
 * - the API host's own build (AdminApp.tsx via admin.html, vite.admin.config.ts), served at
 *   /admin/ on that host when it doesn't redirect to the site (local dev).
 *
 * Each host checks the session and the admin gate itself, then shows AdminNav (Jobs, New lesson,
 * Replace a video, Analytics), UploadStrip and AdminView for the hash route (#/jobs, #/new, ...).
 * Replace a video and Analytics are loaded only when opened, so the jobs pages stay light.
 */
import { Suspense, lazy, useEffect, type ComponentType, type ReactNode } from 'react'
import { buttonClass, cx } from '../components/progress/styles'
import { Spinner } from '../components/ui/Icon'
import { keepLeaveWarning } from './currentUpload'
import type { Route } from './jobs'
import { JobDetail } from './JobDetail'
import { JobsList } from './JobsList'
import { NewLesson } from './NewLesson'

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

const ReplaceVideo = lazyPage(() => import('./ReplaceVideo').then((m) => m.ReplaceVideo))
const AnalyticsPage = lazyPage(() => import('./analytics/AnalyticsPage').then((m) => m.AnalyticsPage))

/** The dashboard's sections. */
export function AdminNav({ route, className }: { route: Route; className?: string }) {
  return (
    <nav aria-label="Admin" className={cx('flex flex-wrap items-center gap-1', className)}>
      <NavLink href="#/jobs" active={route.view === 'jobs' || route.view === 'job'}>
        Jobs
      </NavLink>
      <NavLink href="#/new" active={route.view === 'new'}>
        New lesson
      </NavLink>
      <NavLink href="#/replace" active={route.view === 'replace'}>
        Replace a video
      </NavLink>
      <NavLink href="#/analytics" active={route.view === 'analytics'}>
        Analytics
      </NavLink>
    </nav>
  )
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <a
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors',
        active ? 'bg-brand-50 text-brand-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
      )}
    >
      {children}
    </a>
  )
}

/**
 * The page for the hash route. `onAuthLost`: an admin call answered 401 (the session ended). From
 * the first render on, closing the tab asks first while an upload runs (keepLeaveWarning).
 */
export function AdminView({ route, onAuthLost }: { route: Route; onAuthLost: () => void }) {
  useEffect(() => keepLeaveWarning(), [])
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
  if (route.view === 'job') return <JobDetail key={route.id} id={route.id} onAuthLost={onAuthLost} />
  return <JobsList onAuthLost={onAuthLost} />
}

export function PageLoading({ children = 'Loading…' }: { children?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-muted">
      <Spinner /> {children}
    </div>
  )
}

/** What a lazily loaded page shows when its file didn't load. Reloading asks first while an upload runs. */
function PageLoadFailed() {
  return (
    <AdminGate title="This page didn't load">
      <p>The dashboard was probably updated since this tab was opened. Reload the page to get the new version.</p>
      <button type="button" className={buttonClass('primary')} onClick={() => window.location.reload()}>
        Reload the page
      </button>
    </AdminGate>
  )
}

/** A short card in place of the dashboard: signed out, not an admin, an error. */
export function AdminGate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-card border border-line bg-surface p-6 shadow-card">
      <h1 className="font-display text-xl font-semibold">{title}</h1>
      <div className="space-y-4 text-sm leading-relaxed text-muted">{children}</div>
    </div>
  )
}
