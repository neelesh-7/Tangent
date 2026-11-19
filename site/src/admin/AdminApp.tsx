/**
 * The API host's own build of the admin dashboard (admin.html, vite.admin.config.ts), served at
 * /admin/ on that host when the server has no ADMIN_SITE_URL (local dev). Live, the dashboard is a
 * page of the site (https://stayonthetangent.ca/admin, src/pages/AdminPage.tsx) and the API host's
 * /admin redirects there. Both show the same shell and pages (AdminShell.tsx, Dashboard.tsx): the
 * home, upload a new lesson's raw recording, follow the pipeline jobs and review one (preview,
 * transcript, board examples with their SymPy results, autocut decisions, chapters and callouts)
 * before approving or rejecting it, replace a lesson's video, and the analytics.
 *
 * This build has its own sign-in form and sign-out, and every call is same-origin with the session
 * cookie (API_ORIGIN is never set here). Admins are the accounts named in the server's
 * ADMIN_USERNAMES.
 *
 * An upload belongs to the tab, not to a page (currentUpload.ts): it keeps going while another
 * page is shown, a strip under the header follows it, and only closing or reloading the tab (which
 * asks first) or signing out pauses it.
 */
import { useCallback, useEffect, useState } from 'react'
import { buttonClass } from '../components/progress/styles'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { ApiError, api } from '../lib/api'
import { adminApi, errorText } from './adminApi'
import { AdminGateFrame, AdminShell } from './AdminShell'
import { currentUpload, readyToSignOut } from './currentUpload'
import { AdminGate, PageLoading } from './Dashboard'
import { useHashRoute } from './hooks'
import { Notice } from './parts'
import { ADMIN_TITLE, documentTitle } from './shell'
import { SignIn } from './SignIn'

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
  useDocumentTitle(auth.kind === 'ready' ? documentTitle(route) : ADMIN_TITLE)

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

  /** Signs out. The caller has asked first while an upload runs (readyToSignOut): the shell's menu does. */
  const signOut = useCallback(async () => {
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

  // siteHref null: this host isn't the site (its '/' is the API's 404, and this build reads no env
  // to know the site's address), so the shell has no View site and the gates' mark no link
  if (auth.kind === 'ready') {
    return <AdminShell route={route} username={auth.username} onSignOut={signOut} onAuthLost={onAuthLost} siteHref={null} />
  }

  return (
    <AdminGateFrame siteHref={null}>
      {auth.kind === 'checking' ? (
        <PageLoading className="justify-center">Checking your session…</PageLoading>
      ) : auth.kind === 'signed-out' ? (
        <SignIn onSignedIn={recheck} />
      ) : auth.kind === 'not-admin' ? (
        <AdminGate title="Not an admin account">
          <p>
            You are signed in as <span className="font-semibold">{auth.username}</span>, which is not on the server's admin list
            (ADMIN_USERNAMES).
          </p>
          <button
            type="button"
            className={buttonClass('secondary')}
            onClick={() => {
              if (readyToSignOut()) void signOut()
            }}
          >
            Sign out and use another account
          </button>
        </AdminGate>
      ) : auth.kind === 'off' ? (
        <AdminGate title="The admin dashboard is turned off">
          <p>This server has no admin accounts set up (ADMIN_USERNAMES is empty), so every admin route answers 404.</p>
        </AdminGate>
      ) : (
        <AdminGate title="Can't check your session">
          <Notice tone="error">{auth.message}</Notice>
          <button type="button" className={buttonClass('secondary')} onClick={recheck}>
            Try again
          </button>
        </AdminGate>
      )}
    </AdminGateFrame>
  )
}
