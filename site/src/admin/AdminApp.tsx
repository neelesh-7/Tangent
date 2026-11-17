/**
 * Tangent admin dashboard (Phase C): sign in, upload a new lesson's raw recording, follow the
 * pipeline jobs and review one (preview, transcript, board examples with their SymPy results,
 * autocut decisions, chapters and callouts) before approving or rejecting it.
 *
 * Served only by the API host at /admin/ (vite.admin.config.ts), so the session cookie and every
 * call are same-origin. Admins are the accounts named in the server's ADMIN_USERNAMES.
 *
 * An upload belongs to the tab, not to a page (currentUpload.ts): it keeps going while another
 * page is shown, a strip under the header follows it, and only closing or reloading the tab (which
 * asks first) or signing out pauses it.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Spinner } from '../components/ui/Icon'
import { buttonClass, cx } from '../components/progress/styles'
import { ApiError, api } from '../lib/api'
import { adminApi, errorText } from './adminApi'
import { currentUpload, useUploadBusy } from './currentUpload'
import { useHashRoute, useLeaveWarning } from './hooks'
import { JobDetail } from './JobDetail'
import { JobsList } from './JobsList'
import { NewLesson } from './NewLesson'
import { Notice } from './parts'
import { SignIn } from './SignIn'
import { UploadStrip } from './UploadViews'
import { isBusyPhase } from './uploadSession'

type Auth =
  | { kind: 'checking' }
  | { kind: 'signed-out' }
  | { kind: 'not-admin'; username: string }
  | { kind: 'off' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; username: string }

async function checkAuth(): Promise<Auth> {
  try {
    const account = await api.me()
    if (!account) return { kind: 'signed-out' }
    try {
      const me = await adminApi.me()
      return { kind: 'ready', username: me.username }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) return { kind: 'signed-out' }
        if (err.status === 404) return { kind: 'off' }
        if (err.status === 403 && err.code !== 'cross_site_request') return { kind: 'not-admin', username: account.username }
      }
      return { kind: 'error', message: errorText(err) }
    }
  } catch (err) {
    return { kind: 'error', message: errorText(err) }
  }
}

export function AdminApp() {
  const [auth, setAuth] = useState<Auth>({ kind: 'checking' })
  const [route] = useHashRoute()
  const uploading = useUploadBusy()
  useLeaveWarning(uploading)

  const recheck = useCallback(() => {
    setAuth({ kind: 'checking' })
    void checkAuth().then(setAuth)
  }, [])

  useEffect(() => {
    let live = true
    void checkAuth().then((a) => {
      if (live) setAuth(a)
    })
    return () => {
      live = false
    }
  }, [])

  const signOut = useCallback(async () => {
    if (isBusyPhase(currentUpload.getSnapshot().phase)) {
      if (!window.confirm('Sign out? The upload pauses until you sign in again and continue it.')) return
      currentUpload.pause()
    }
    try {
      await api.logout()
    } catch {
      // already signed out, or offline: either way show the sign-in form
    }
    setAuth({ kind: 'signed-out' })
  }, [])

  /** An admin call answered 401: the session ended (signed out elsewhere, or expired). */
  const onAuthLost = useCallback(() => setAuth({ kind: 'signed-out' }), [])
  useEffect(() => currentUpload.onAuthLost(onAuthLost), [onAuthLost])

  const username = auth.kind === 'ready' ? auth.username : null

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <a href="#/jobs" className="font-display text-lg font-bold tracking-tight text-ink">
            Tangent <span className="text-muted">admin</span>
          </a>
          {username ? (
            <nav aria-label="Admin" className="flex items-center gap-1">
              <NavLink href="#/jobs" active={route.view !== 'new'}>
                Jobs
              </NavLink>
              <NavLink href="#/new" active={route.view === 'new'}>
                New lesson
              </NavLink>
            </nav>
          ) : null}
          {username ? (
            <div className="ml-auto flex items-center gap-3 text-sm text-muted">
              <span>
                Signed in as <span className="font-semibold text-ink">{username}</span>
              </span>
              <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => void signOut()}>
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </header>
      {username ? <UploadStrip route={route} /> : null}

      <main className="mx-auto max-w-6xl px-4 py-6">
        {auth.kind === 'checking' ? (
          <div className="flex items-center gap-2 text-muted">
            <Spinner /> Checking your session…
          </div>
        ) : auth.kind === 'signed-out' ? (
          <SignIn onSignedIn={recheck} />
        ) : auth.kind === 'not-admin' ? (
          <Gate title="Not an admin account">
            <p>
              You are signed in as <span className="font-semibold">{auth.username}</span>, which is not on the server's admin list
              (ADMIN_USERNAMES).
            </p>
            <button type="button" className={buttonClass('secondary')} onClick={() => void signOut()}>
              Sign out and use another account
            </button>
          </Gate>
        ) : auth.kind === 'off' ? (
          <Gate title="The admin dashboard is turned off">
            <p>This server has no admin accounts set up (ADMIN_USERNAMES is empty), so every admin route answers 404.</p>
          </Gate>
        ) : auth.kind === 'error' ? (
          <Gate title="Can't check your session">
            <Notice tone="error">{auth.message}</Notice>
            <button type="button" className={buttonClass('secondary')} onClick={recheck}>
              Try again
            </button>
          </Gate>
        ) : route.view === 'new' ? (
          <NewLesson onAuthLost={onAuthLost} />
        ) : route.view === 'job' ? (
          <JobDetail key={route.id} id={route.id} onAuthLost={onAuthLost} />
        ) : (
          <JobsList onAuthLost={onAuthLost} />
        )}
      </main>
    </div>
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

function Gate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-card border border-line bg-surface p-6 shadow-card">
      <h1 className="font-display text-xl font-semibold">{title}</h1>
      <div className="space-y-4 text-sm leading-relaxed text-muted">{children}</div>
    </div>
  )
}
