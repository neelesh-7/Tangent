/**
 * What the site's /admin page shows instead of the dashboard (src/pages/AdminPage.tsx), in
 * AdminGateFrame: checking, signed out (sign in here, or on the Account page), not an admin
 * account, and the rarer cases. /admin has no site header, so the not-an-admin gate signs out here
 * (with the site's own sign-out) to use another account; the dashboard signs out from its account
 * menu (AdminShell.tsx).
 */
import { Link } from 'react-router-dom'
import { buttonClass } from '../components/progress/styles'
import type { AdminPageState } from './access'
import { readyToSignOut } from './currentUpload'
import { AdminGate, PageLoading } from './Dashboard'
import { Notice } from './parts'

export interface AdminGatesProps {
  state: Exclude<AdminPageState, { kind: 'ready' }>
  /** opens the site's sign-in dialog on this page */
  onSignIn: () => void
  /** asks the server again */
  onRetry: () => void
  /** the site's sign-out */
  onSignOut: () => Promise<void> | void
}

export function AdminGates({ state, onSignIn, onRetry, onSignOut }: AdminGatesProps) {
  switch (state.kind) {
    case 'checking':
      return <PageLoading className="justify-center">Checking your account…</PageLoading>
    case 'signed-out':
      return (
        <AdminGate title="Sign in to continue">
          <p>The admin dashboard is for admin accounts. Sign in with yours to see it.</p>
          <button type="button" className={buttonClass('primary')} onClick={onSignIn}>
            Sign in
          </button>
          <p>
            You can also sign in on the{' '}
            <Link to="/account" className="font-semibold text-brand-ink underline-offset-2 hover:underline">
              Account page
            </Link>
            , then open Admin dashboard from your account menu.
          </p>
        </AdminGate>
      )
    case 'not-admin':
      return (
        <AdminGate title="Not an admin account">
          <p>
            This account isn't an admin account. You are signed in as <span className="font-semibold text-ink">{state.username}</span>.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClass('secondary')}
              onClick={() => {
                // then the card turns into "Sign in to continue": its frame's <main> takes the focus
                if (readyToSignOut()) void Promise.resolve(onSignOut()).then(() => requestAnimationFrame(() => document.getElementById('main')?.focus()))
              }}
            >
              Sign out and use another account
            </button>
            <Link to="/" className={buttonClass('ghost')}>
              Back to the site
            </Link>
          </div>
        </AdminGate>
      )
    case 'off':
      return (
        <AdminGate title="The dashboard is off">
          <p>The server has no admin accounts set up, so the dashboard is turned off.</p>
        </AdminGate>
      )
    case 'session-ended':
      return (
        <AdminGate title="You were signed out">
          <p>Your session ended. Sign in again to use the dashboard.</p>
          <button type="button" className={buttonClass('secondary')} onClick={onRetry}>
            Try again
          </button>
        </AdminGate>
      )
    case 'error':
      return (
        <AdminGate title="Can't open the dashboard">
          <Notice tone="error">{state.message}</Notice>
          <button type="button" className={buttonClass('secondary')} onClick={onRetry}>
            Try again
          </button>
        </AdminGate>
      )
    case 'no-accounts':
      return (
        <AdminGate title="No accounts here">
          <p>This version of the site has no accounts, so it has no admin dashboard.</p>
        </AdminGate>
      )
  }
}
