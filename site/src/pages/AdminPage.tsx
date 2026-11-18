// /admin: the admin dashboard as a page of the site (owner request, Nov 17). App.tsx loads it only
// when opened, so learners never download it. It uses the site's own sign-in and account menu (no
// separate admin sign-in, no sign-out of its own); GET /api/admin/me (the server's admin gate)
// decides whether the signed-in account sees the dashboard. Every admin call goes to the API host
// (API_ORIGIN, src/admin/adminApi.ts). Inside the page the dashboard keeps its hash routes
// (#/jobs, #/new, #/replace/..., #/analytics/...), read from the router's location. Anonymous
// counting never runs here (lib/stats/consent.ts skips /admin).
import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { adminPageState, checkAdminAccess, type AdminAccess } from '../admin/access'
import { AdminGates } from '../admin/AdminGates'
import { currentUpload } from '../admin/currentUpload'
import { AdminNav, AdminView } from '../admin/Dashboard'
import { parseRoute, type Route } from '../admin/jobs'
import { UploadStrip } from '../admin/UploadViews'
import { AccountDialog } from '../components/account/AccountDialog'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { FEATURES } from '../config'
import { useAccount } from '../lib/progress/account'
import { recheckSession } from '../lib/progress/sync'

export default function AdminPage() {
  useDocumentTitle('Admin dashboard')
  const { account, ready } = useAccount()
  const route = useAdminRoute()
  const [access, retry, onAuthLost] = useAdminAccess(FEATURES.accounts && ready ? (account?.username ?? null) : null)
  const state = adminPageState({ accounts: FEATURES.accounts, account, ready, access })
  const [signInOpen, setSignInOpen] = useState(false)

  // an upload's chunk or state call answered 401: the session ended
  useEffect(() => currentUpload.onAuthLost(onAuthLost), [onAuthLost])

  return (
    <Container size="wide" className="pt-6 pb-16 sm:pt-8">
      {state.kind === 'ready' ? (
        <>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line pb-3">
            <a href="#/jobs" className="font-display text-lg font-bold tracking-tight text-ink">
              Admin dashboard
            </a>
            <AdminNav route={route} />
          </div>
          <div className="mt-4 empty:hidden">
            <UploadStrip route={route} boxed />
          </div>
          <div className="mt-6">
            <AdminView route={route} onAuthLost={onAuthLost} />
          </div>
        </>
      ) : (
        <div className="sm:pt-4">
          <AdminGates state={state} onSignIn={() => setSignInOpen(true)} onRetry={retry} />
        </div>
      )}
      {FEATURES.accounts ? (
        <AccountDialog
          open={signInOpen}
          onClose={() => setSignInOpen(false)}
          initialMode="signin"
          finalFocus={() => document.getElementById('main')}
        />
      ) : null}
    </Container>
  )
}

/**
 * The dashboard's route from the URL's hash (#/jobs, #/new, ...), through the router's location so
 * the menu's plain /admin link (no hash) shows the jobs too. Other hashes (the layout's "Skip to
 * content" link sets #main) keep the page that is showing.
 */
function useAdminRoute(): Route {
  const { hash } = useLocation()
  const [shown, setShown] = useState<{ hash: string; route: Route }>(() => ({ hash, route: parseRoute(hash) }))
  if (shown.hash !== hash) setShown({ hash, route: hash === '' || hash.startsWith('#/') ? parseRoute(hash) : shown.route })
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
