// /admin: the admin dashboard as a page of the site (owner request, Nov 17). App.tsx loads it only
// when opened, so learners never download it, and shows it full screen: no site header, footer or
// tab bar, but the dashboard's own sidebar and header (src/admin/AdminShell.tsx). It uses the
// site's own sign-in (no separate admin sign-in): the shell's account menu, and the not-an-admin
// gate, sign out with the site's sign-out, and GET /api/admin/me (the server's admin gate) decides
// whether the signed-in account sees the dashboard. Every admin call goes to the API host
// (API_ORIGIN, src/admin/adminApi.ts). Inside the page the dashboard keeps its hash routes (#/,
// #/jobs, #/new, #/replace/..., #/analytics/...), read from the router's location; View site moves
// to the site's home through the router, so an upload carries on. Anonymous counting never runs
// here (lib/stats/consent.ts skips /admin).
//
// When the session ends while the dashboard is in use (an admin call answers 401), the dashboard
// stays mounted, so nothing typed and not yet saved is lost, with the site's sign-in form over it
// (SessionEndedPrompt). The same admin signing in again carries on where they were; another
// account, or an account that is no longer an admin, gets the usual gates (adminPageView).
import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { adminPageState, adminPageView, checkAdminAccess, type AdminAccess } from '../admin/access'
import { AdminGates } from '../admin/AdminGates'
import { AdminGateFrame, AdminShell } from '../admin/AdminShell'
import { currentUpload } from '../admin/currentUpload'
import { PageLoading } from '../admin/Dashboard'
import { isRouteHash, parseRoute, type Route } from '../admin/jobs'
import { Notice } from '../admin/parts'
import { ADMIN_TITLE, documentTitle } from '../admin/shell'
import { SessionEndedCard, SessionEndedPrompt } from '../admin/SignIn'
import { AccountDialog } from '../components/account/AccountDialog'
import { AccountForm, type AccountMode } from '../components/account/AccountForm'
import { successMessage } from '../components/account/copy'
import { showToast } from '../components/account/toast'
import { Toaster } from '../components/account/Toaster'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { buttonClass } from '../components/progress/styles'
import { FEATURES } from '../config'
import { useAccount } from '../lib/progress/account'
import { recheckSession, setAccountAdmin } from '../lib/progress/sync'

export default function AdminPage() {
  const { account, ready, signOut } = useAccount()
  const routerNavigate = useNavigate()
  const navigate = useCallback((href: string) => void routerNavigate(href), [routerNavigate])
  const route = useAdminRoute()
  // the account remembered from the last visit is asked about at once, alongside the site's own
  // check of that session (`ready`): a host that doesn't answer costs one wait, not two in a row
  const signedIn = FEATURES.accounts ? (account?.username ?? null) : null
  const [access, retry, onAuthLost, recheck] = useAdminAccess(signedIn)
  const state = adminPageState({ accounts: FEATURES.accounts, account, ready, access })
  const [signInOpen, setSignInOpen] = useState(false)

  // the admin whose dashboard stays mounted when the session ends (null while a gate shows). The
  // shell's own Sign out lets it go (`leaving`, until a gate shows), so that shows the sign-in gate
  const [held, setHeld] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const view = adminPageView(state, signedIn, leaving ? null : held)
  const nextHeld = view.kind === 'dashboard' ? view.username : null
  if (held !== nextHeld) setHeld(nextHeld)
  if (leaving && view.kind === 'gate') setLeaving(false)
  const prompt = view.kind === 'dashboard' ? view.prompt : null
  // closed, to read or copy what is on the page; it opens by itself again the next time
  const [promptClosed, setPromptClosed] = useState(false)
  if (prompt === null && promptClosed) setPromptClosed(false)
  useDocumentTitle(view.kind === 'dashboard' ? documentTitle(route) : ADMIN_TITLE)

  const signOutHere = useCallback(() => {
    setLeaving(true)
    return signOut()
  }, [signOut])
  const signedInAgain = useCallback(
    (mode: AccountMode, username: string) => {
      showToast(successMessage(mode, username))
      recheck()
    },
    [recheck],
  )

  // an upload's chunk or state call answered 401: the session ended
  useEffect(() => currentUpload.onAuthLost(onAuthLost), [onAuthLost])
  // opened from a scrolled page of the site: there is no layout here to restore the scroll. A block
  // body on purpose: newer browsers return a Promise from scrollTo, and React would call it on leaving
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <>
      {view.kind === 'dashboard' ? (
        // keyed by the admin: another admin signing in gets a fresh dashboard, never this one's drafts.
        // The closed prompt's card goes in the shell (inert under the phone overlay), the dialog beside it
        <AdminShell
          key={view.username.toLowerCase()}
          route={route}
          username={view.username}
          onSignOut={signOutHere}
          onAuthLost={onAuthLost}
          siteHref="/"
          navigate={navigate}
          card={prompt && promptClosed ? <SessionEndedCard onOpen={() => setPromptClosed(false)} /> : null}
        />
      ) : (
        <AdminGateFrame siteHref="/" navigate={navigate}>
          <AdminGates state={view.state} onSignIn={() => setSignInOpen(true)} onRetry={retry} onSignOut={signOut} />
        </AdminGateFrame>
      )}
      {view.kind === 'dashboard' && prompt ? (
        <SessionEndedPrompt username={view.username} open={!promptClosed} onClose={() => setPromptClosed(true)}>
          {prompt.kind === 'checking' ? (
            <PageLoading>Checking your account…</PageLoading>
          ) : prompt.kind === 'error' ? (
            <div className="space-y-4">
              <Notice tone="error">{prompt.message}</Notice>
              <button type="button" className={buttonClass('secondary')} onClick={retry}>
                Try again
              </button>
            </div>
          ) : (
            <AccountForm initialMode="signin" autoFocus onSuccess={signedInAgain} />
          )}
        </SessionEndedPrompt>
      ) : null}
      {FEATURES.accounts ? (
        <>
          <AccountDialog
            open={signInOpen}
            onClose={() => setSignInOpen(false)}
            initialMode="signin"
            finalFocus={() => document.getElementById('main')}
          />
          {/* the sign-in's confirmation: /admin has no site header, whose account menu draws toasts elsewhere */}
          <Toaster />
        </>
      ) : null}
    </>
  )
}

/**
 * The dashboard's route from the URL's hash (#/jobs, #/new, ...), through the router's location so
 * the menu's plain /admin link (no hash) shows the home. A hash that isn't a route keeps the page
 * that is showing.
 */
function useAdminRoute(): Route {
  const { hash } = useLocation()
  const [shown, setShown] = useState<{ hash: string; route: Route }>(() => ({ hash, route: parseRoute(hash) }))
  if (shown.hash !== hash) setShown({ hash, route: isRouteHash(hash) ? parseRoute(hash) : shown.route })
  return shown.route
}

/**
 * GET /api/admin/me for the signed-in `username` (null: nobody), again when the name changes or on
 * retry. Returns the answer, `retry`, `onAuthLost` for an admin call that answered 401 (the session
 * ended: the site checks its session again with recheckSession, which signs this browser out when
 * it really ended), and `recheck` for after signing in again from the prompt, when the name may be
 * the same. Each answer also sets the account's admin flag (the account menu's Admin dashboard).
 */
function useAdminAccess(username: string | null): [AdminAccess, () => void, () => void, () => void] {
  const [state, setState] = useState<{ username: string | null; attempt: number; access: AdminAccess }>({
    username,
    attempt: 0,
    access: { kind: 'checking' },
  })
  // a different account (or none): forget the old answer before showing anything
  if (state.username !== username) setState({ username, attempt: state.attempt, access: { kind: 'checking' } })
  const { attempt } = state

  useEffect(() => {
    if (username === null) return
    let live = true
    void checkAdminAccess().then((access) => {
      if (!live) return
      setState((s) => (s.username === username && s.attempt === attempt ? { ...s, access } : s))
      if (access.kind === 'session-ended') void recheckSession()
      // the saved account's flag may be stale (taken off the admin list while this tab was open):
      // without this the menu would keep offering the dashboard until a reload
      if (access.kind === 'not-admin') setAccountAdmin(username, false)
      else if (access.kind === 'ready') setAccountAdmin(access.username, true)
    })
    return () => {
      live = false
    }
  }, [username, attempt])

  const retry = useCallback(() => setState((s) => ({ ...s, attempt: s.attempt + 1, access: { kind: 'checking' } })), [])
  // the dashboard's polls keep answering 401 under the prompt: one change is enough
  const onAuthLost = useCallback(() => {
    setState((s) => (s.access.kind === 'session-ended' ? s : { ...s, access: { kind: 'session-ended' } }))
    void recheckSession()
  }, [])
  // a new name already started its own check; the same name (the session ended on the server only) asks again
  const recheck = useCallback(
    () => setState((s) => (s.access.kind === 'session-ended' || s.access.kind === 'error' ? { ...s, attempt: s.attempt + 1, access: { kind: 'checking' } } : s)),
    [],
  )
  return [state.access, retry, onAuthLost, recheck]
}
