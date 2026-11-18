/**
 * The API host's own build of the admin dashboard (admin.html, vite.admin.config.ts), served at
 * /admin/ on that host when the server has no ADMIN_SITE_URL (local dev). Live, the dashboard is a
 * page of the site (https://stayonthetangent.ca/admin, src/pages/AdminPage.tsx) and the API host's
 * /admin redirects there. Both show the same pages (Dashboard.tsx): upload a new lesson's raw
 * recording, follow the pipeline jobs and review one (preview, transcript, board examples with
 * their SymPy results, autocut decisions, chapters and callouts) before approving or rejecting it,
 * replace a lesson's video, and the analytics.
 *
 * This build has its own header and sign-in form, and every call is same-origin with the session
 * cookie (API_ORIGIN is never set here). Admins are the accounts named in the server's
 * ADMIN_USERNAMES.
 *
 * An upload belongs to the tab, not to a page (currentUpload.ts): it keeps going while another
 * page is shown, a strip under the header follows it, and only closing or reloading the tab (which
 * asks first) or signing out pauses it.
 */
import { useCallback, useEffect, useState } from 'react'
import { buttonClass } from '../components/progress/styles'
import { ApiError, api } from '../lib/api'
import { adminApi, errorText } from './adminApi'
import { currentUpload } from './currentUpload'
import { AdminGate, AdminNav, AdminView, PageLoading } from './Dashboard'
import { useHashRoute } from './hooks'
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
          {username ? <AdminNav route={route} /> : null}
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
          <PageLoading>Checking your session…</PageLoading>
        ) : auth.kind === 'signed-out' ? (
          <SignIn onSignedIn={recheck} />
        ) : auth.kind === 'not-admin' ? (
          <AdminGate title="Not an admin account">
            <p>
              You are signed in as <span className="font-semibold">{auth.username}</span>, which is not on the server's admin list
              (ADMIN_USERNAMES).
            </p>
            <button type="button" className={buttonClass('secondary')} onClick={() => void signOut()}>
              Sign out and use another account
            </button>
          </AdminGate>
        ) : auth.kind === 'off' ? (
          <AdminGate title="The admin dashboard is turned off">
            <p>This server has no admin accounts set up (ADMIN_USERNAMES is empty), so every admin route answers 404.</p>
          </AdminGate>
        ) : auth.kind === 'error' ? (
          <AdminGate title="Can't check your session">
            <Notice tone="error">{auth.message}</Notice>
            <button type="button" className={buttonClass('secondary')} onClick={recheck}>
              Try again
            </button>
          </AdminGate>
        ) : (
          <AdminView route={route} onAuthLost={onAuthLost} />
        )}
      </main>
    </div>
  )
}
