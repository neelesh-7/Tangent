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
import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { adminPageState, checkAdminAccess, type AdminAccess } from '../admin/access'
import { AdminGates } from '../admin/AdminGates'
import { AdminGateFrame, AdminShell } from '../admin/AdminShell'
import { currentUpload } from '../admin/currentUpload'
import { isRouteHash, parseRoute, type Route } from '../admin/jobs'
import { ADMIN_TITLE, documentTitle } from '../admin/shell'
import { AccountDialog } from '../components/account/AccountDialog'
import { Toaster } from '../components/account/Toaster'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { FEATURES } from '../config'
import { useAccount } from '../lib/progress/account'
import { recheckSession } from '../lib/progress/sync'

export default function AdminPage() {
  const { account, ready, signOut } = useAccount()
  const routerNavigate = useNavigate()
  const navigate = useCallback((href: string) => void routerNavigate(href), [routerNavigate])
  const route = useAdminRoute()
  const [access, retry, onAuthLost] = useAdminAccess(FEATURES.accounts && ready ? (account?.username ?? null) : null)
  const state = adminPageState({ accounts: FEATURES.accounts, account, ready, access })
  const [signInOpen, setSignInOpen] = useState(false)
  useDocumentTitle(state.kind === 'ready' ? documentTitle(route) : ADMIN_TITLE)

  // an upload's chunk or state call answered 401: the session ended
  useEffect(() => currentUpload.onAuthLost(onAuthLost), [onAuthLost])
  // opened from a scrolled page of the site: there is no layout here to restore the scroll. A block
  // body on purpose: newer browsers return a Promise from scrollTo, and React would call it on leaving
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <>
      {state.kind === 'ready' ? (
        <AdminShell route={route} username={state.username} onSignOut={signOut} onAuthLost={onAuthLost} siteHref="/" navigate={navigate} />
      ) : (
        <AdminGateFrame siteHref="/" navigate={navigate}>
          <AdminGates state={state} onSignIn={() => setSignInOpen(true)} onRetry={retry} onSignOut={signOut} />
        </AdminGateFrame>
      )}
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
 * GET /api/admin/me for the signed-in `username` (null: nobody, or not known yet), again when the
 * name changes or on retry. Returns the answer, `retry`, and `onAuthLost` for an admin call that
 * answered 401: the page shows "You were signed out" and the site checks its session again
 * (recheckSession), which signs this browser out when the session really ended.
 */
function useAdminAccess(username: string | null): [AdminAccess, () => void, () => void] {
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
    })
    return () => {
      live = false
    }
  }, [username, attempt])

  const retry = useCallback(() => setState((s) => ({ ...s, attempt: s.attempt + 1, access: { kind: 'checking' } })), [])
  const onAuthLost = useCallback(() => {
    setState((s) => ({ ...s, access: { kind: 'session-ended' } }))
    void recheckSession()
  }, [])
  return [state.access, retry, onAuthLost]
}
