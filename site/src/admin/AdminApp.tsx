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
 *
 * When the session ends while the dashboard is in use (an admin call answers 401), the dashboard
 * stays mounted, so nothing typed and not yet saved is lost, with the sign-in form over it
 * (SessionEndedPrompt). The same admin signing in again carries on; another account, or one that
 * is no longer an admin, gets the usual gates (heldOutcome).
 */
import { useCallback, useEffect, useState } from 'react'
import { buttonClass } from '../components/progress/styles'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { api } from '../lib/api'
import { checkHostAuth, heldOutcome, type HostAuth } from './access'
import { AdminGateFrame, AdminShell } from './AdminShell'
import { currentUpload, readyToSignOut } from './currentUpload'
import { AdminGate, PageLoading } from './Dashboard'
import { useHashRoute } from './hooks'
import { Notice } from './parts'
import { ADMIN_TITLE, documentTitle } from './shell'
import { SessionEndedCard, SessionEndedPrompt, SignIn, SignInForm } from './SignIn'

/** The session ended while the dashboard showed: it stays mounted under the sign-in prompt. */
interface SessionEnded {
  /** asking again after signing in from the prompt */
  checking: boolean
  /** what that check said when it didn't settle it */
  error: string | null
}

type Auth = Exclude<HostAuth, { kind: 'ready' }> | { kind: 'ready'; username: string; ended?: SessionEnded }

export function AdminApp() {
  const [auth, setAuth] = useState<Auth>({ kind: 'checking' })
  const [route] = useHashRoute()
  const ended = auth.kind === 'ready' ? (auth.ended ?? null) : null
  // closed, to read or copy what is on the page; it opens by itself again the next time
  const [promptClosed, setPromptClosed] = useState(false)
  if (ended === null && promptClosed) setPromptClosed(false)
  useDocumentTitle(auth.kind === 'ready' ? documentTitle(route) : ADMIN_TITLE)

  const recheck = useCallback(() => {
    setAuth({ kind: 'checking' })
    void checkHostAuth().then(setAuth)
  }, [])

  useEffect(() => {
    let live = true
    void checkHostAuth().then((a) => {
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

  /**
   * An admin call answered 401: the session ended (signed out elsewhere, or expired). The dashboard
   * stays under the prompt (its polls keep answering 401 meanwhile: one change is enough); a gate
   * has nothing to keep, so it shows the sign-in form as before.
   */
  const onAuthLost = useCallback(
    () => setAuth((a) => (a.kind !== 'ready' ? { kind: 'signed-out' } : a.ended ? a : { ...a, ended: { checking: false, error: null } })),
    [],
  )
  useEffect(() => currentUpload.onAuthLost(onAuthLost), [onAuthLost])

  /** Signed in from the prompt: the same admin carries on; another account, or not an admin, gets the gates. */
  const signedInAgain = useCallback((held: string) => {
    const stillEnded = (patch: SessionEnded) => setAuth((a) => (a.kind === 'ready' && a.ended ? { ...a, ended: patch } : a))
    stillEnded({ checking: true, error: null })
    void checkHostAuth().then((next) => {
      if (heldOutcome(next, 'username' in next ? next.username : null, held) !== 'prompt') return setAuth(next)
      stillEnded({ checking: false, error: next.kind === 'error' ? next.message : 'You are still signed out. Sign in again.' })
    })
  }, [])

  // siteHref null: this host isn't the site (its '/' is the API's 404, and this build reads no env
  // to know the site's address), so the shell has no View site and the gates' mark no link
  if (auth.kind === 'ready') {
    const { username } = auth
    return (
      <>
        {/* keyed by the admin: another admin signing in gets a fresh dashboard, never this one's drafts.
            The closed prompt's card goes in the shell (inert under the phone overlay), the dialog beside it */}
        <AdminShell
          key={username.toLowerCase()}
          route={route}
          username={username}
          onSignOut={signOut}
          onAuthLost={onAuthLost}
          siteHref={null}
          card={ended && promptClosed ? <SessionEndedCard onOpen={() => setPromptClosed(false)} /> : null}
        />
        {ended ? (
          <SessionEndedPrompt username={username} open={!promptClosed} onClose={() => setPromptClosed(true)}>
            {ended.checking ? (
              <PageLoading>Checking your session…</PageLoading>
            ) : (
              <div className="space-y-4">
                {ended.error ? <Notice tone="error">{ended.error}</Notice> : null}
                <SignInForm onSignedIn={() => signedInAgain(username)} autoFocus />
              </div>
            )}
          </SessionEndedPrompt>
        ) : null}
      </>
    )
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
            You are signed in as <span className="font-medium text-ink">{auth.username}</span>, which is not on the server's admin list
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
