/**
 * What the site's /admin page shows instead of the dashboard (src/pages/AdminPage.tsx): checking,
 * signed out (sign in here, or on the Account page), not an admin account, and the rarer cases.
 * Signing out is the site's own (the account menu), so there is no sign-out button here.
 */
import { Link } from 'react-router-dom'
import { buttonClass } from '../components/progress/styles'
import type { AdminPageState } from './access'
import { AdminGate, PageLoading } from './Dashboard'
import { Notice } from './parts'

export interface AdminGatesProps {
  state: Exclude<AdminPageState, { kind: 'ready' }>
  /** opens the site's sign-in dialog on this page */
  onSignIn: () => void
  /** asks the server again */
  onRetry: () => void
}

export function AdminGates({ state, onSignIn, onRetry }: AdminGatesProps) {
  switch (state.kind) {
    case 'checking':
      return <PageLoading>Checking your account…</PageLoading>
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
          <Link to="/" className={buttonClass('secondary')}>
            Back to the site
          </Link>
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
