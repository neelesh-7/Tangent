// /account — create/sign in (signed out) or account details + sync (signed in). Owned by builder C.
import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { FEATURES, SITE_NAME } from '../config'
import { AccountForm } from '../components/account/AccountForm'
import { ACCOUNT_DELETED_MESSAGE, ACCOUNT_PITCH, SIGNED_OUT_MESSAGE, successMessage } from '../components/account/copy'
import { DeleteAccountPanel } from '../components/account/DeleteAccountPanel'
import { SyncStatusBadge } from '../components/account/SyncStatusBadge'
import { Toaster } from '../components/account/Toaster'
import { showToast } from '../components/account/toast'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { formatFullDate, formatRelative } from '../components/progress/format'
import { ArrowRightIcon, CheckIcon, LogOutIcon, RefreshIcon } from '../components/progress/icons'
import { buttonClass, cardClass, cx } from '../components/progress/styles'
import { useAccount, type AccountApi } from '../lib/progress/account'
import { canSignOut } from '../lib/signOutGuard'

export default function AccountPage() {
  return FEATURES.accounts ? <AccountPageWithServer /> : <AccountsUnavailable />
}

/** The static site (GitHub Pages) has no server, so there are no accounts: progress stays in this browser. */
function AccountsUnavailable() {
  useDocumentTitle('Your progress')
  return (
    <Container size="narrow" className="pt-8 pb-16 sm:pt-12">
      <h1 className="text-3xl font-extrabold leading-tight text-ink sm:text-4xl">Your progress is saved in this browser</h1>
      <p className="mt-3 text-lg leading-relaxed text-muted">There are no accounts on this version of {SITE_NAME}.</p>
      <Link to="/progress" className={buttonClass('primary', 'md', 'mt-6')}>
        See my progress
      </Link>
    </Container>
  )
}

function AccountPageWithServer() {
  const acct = useAccount()
  useDocumentTitle(acct.account ? 'Account' : 'Save your progress')
  // Signing up, in or out swaps the whole page and the button that was pressed disappears:
  // move focus to the new page's heading instead of losing it.
  const headingRef = useRef<HTMLHeadingElement>(null)
  const signedIn = acct.account !== null
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus()
  }, [signedIn])
  // "Your account is deleted" stays on the signed-out view until someone signs in again.
  const [deleted, setDeleted] = useState(false)
  if (signedIn && deleted) setDeleted(false)

  return (
    <Container size="narrow" className="pt-8 pb-16 sm:pt-12">
      {/*
        Always in the page and empty until a delete, so screen readers announce the notice when its
        text arrives. The page swaps to the signed-out view (and focuses its heading) before
        onDeleted runs, so a region mounted together with its text would often go unread.
      */}
      <div role="status" className="mx-auto max-w-md">
        {deleted ? (
          <p className="mb-6 flex items-start gap-2 rounded-xl bg-success-soft px-3 py-2.5 text-sm text-ink">
            <CheckIcon size={16} className="mt-0.5 text-success" />
            <span>{ACCOUNT_DELETED_MESSAGE}</span>
          </p>
        ) : null}
      </div>
      {acct.account ? <SignedIn acct={acct} headingRef={headingRef} onDeleted={() => setDeleted(true)} /> : <SignedOut headingRef={headingRef} />}
      <Toaster />
    </Container>
  )
}

function SignedOut({ headingRef }: { headingRef: RefObject<HTMLHeadingElement | null> }) {
  return (
    <div className="mx-auto max-w-md">
      <header className="motion-safe:animate-rise">
        <h1 ref={headingRef} tabIndex={-1} className="text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
          Save your progress
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">{ACCOUNT_PITCH}</p>
      </header>
      <div className={cx(cardClass, 'mt-8 p-5 sm:p-6')}>
        <AccountForm onSuccess={(mode, username) => showToast(successMessage(mode, username))} />
      </div>
      <p className="mt-6 text-sm text-muted">
        You don’t need an account to use Tangent. Without one, your progress stays in this browser. Tangent only counts anonymous totals, like how
        many people finished each video.{' '}
        <Link to="/privacy" className="font-semibold text-brand-ink underline-offset-2 hover:underline">
          How Tangent uses data
        </Link>{' '}
        <span aria-hidden="true">·</span>{' '}
        <Link to="/progress" className="font-semibold text-brand-ink underline-offset-2 hover:underline">
          See your progress
        </Link>
      </p>
    </div>
  )
}

function SignedIn({ acct, headingRef, onDeleted }: { acct: AccountApi; headingRef: RefObject<HTMLHeadingElement | null>; onDeleted: () => void }) {
  const { account, status, lastSyncedAt, signOut, syncNow } = acct
  const [syncing, setSyncing] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  // while the delete request runs, nothing may close the panel (its answer is shown there)
  const [deleting, setDeleting] = useState(false)
  const deletePanelId = useId()
  // Escape or Cancel closes the panel: give focus back to "Delete account"
  const deleteButtonRef = useRef<HTMLButtonElement>(null)
  const closeDeletePanel = () => {
    setConfirmingDelete(false)
    deleteButtonRef.current?.focus()
  }
  if (!account) return null

  async function onSync() {
    setSyncing(true)
    try {
      await syncNow()
    } finally {
      setSyncing(false)
    }
  }

  async function onSignOut() {
    // an admin upload still running in this tab asks first and pauses (lib/signOutGuard.ts)
    if (!canSignOut()) return
    setSigningOut(true)
    try {
      await signOut()
      showToast(SIGNED_OUT_MESSAGE, 'info')
    } finally {
      setSigningOut(false)
    }
  }

  const busy = syncing || status === 'syncing'

  return (
    <>
      <header className="motion-safe:animate-rise">
        <h1 ref={headingRef} tabIndex={-1} className="text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
          Account
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">
          Your progress is saved to your account and kept in sync on every device you sign in on. It is also counted, without your username, in
          site-wide totals.
        </p>
      </header>

      <section aria-label="Account details" className={cx(cardClass, 'mt-8 p-5 sm:p-6')}>
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-100 font-display text-2xl font-semibold text-brand-ink">
            {account.username.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-2xl font-semibold text-ink">{account.username}</p>
            {account.createdAt > 0 ? <p className="text-sm text-muted">Member since {formatFullDate(account.createdAt)}</p> : null}
          </div>
        </div>

        <dl className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Sync</dt>
            <dd className="mt-1" aria-live="polite">
              <SyncStatusBadge status={status} showLabel />
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Last synced</dt>
            <dd className="mt-1 text-sm text-ink">{lastSyncedAt ? formatRelative(lastSyncedAt) : 'Not yet this visit'}</dd>
          </div>
        </dl>

        {status === 'offline' ? (
          <p className="mt-4 rounded-xl bg-warning-soft px-3 py-2.5 text-sm text-ink">
            You’re offline. Keep going: everything is saved on this device and will sync when you reconnect.
          </p>
        ) : status === 'error' ? (
          <p className="mt-4 rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-ink">We couldn’t reach your account just now. Your progress is safe on this device and we’ll keep trying.</p>
        ) : null}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={onSync} disabled={busy || signingOut} aria-busy={busy || undefined} className={buttonClass('primary')}>
            <RefreshIcon className={cx(busy && 'motion-safe:animate-spin')} />
            {busy ? 'Syncing…' : 'Sync now'}
          </button>
          <button type="button" onClick={onSignOut} disabled={signingOut || deleting} className={buttonClass('secondary')}>
            <LogOutIcon />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
          <button
            ref={deleteButtonRef}
            type="button"
            onClick={() => (confirmingDelete ? closeDeletePanel() : setConfirmingDelete(true))}
            disabled={signingOut || deleting}
            aria-expanded={confirmingDelete}
            aria-controls={confirmingDelete ? deletePanelId : undefined}
            className={buttonClass('danger-outline', 'md', 'sm:ml-auto')}
          >
            Delete account
          </button>
        </div>
        <p className="mt-3 text-xs text-muted">Signing out keeps your progress on this device.</p>
        {confirmingDelete ? <DeleteAccountPanel id={deletePanelId} onCancel={closeDeletePanel} onDeleted={onDeleted} onBusyChange={setDeleting} /> : null}
      </section>

      <Link
        to="/progress"
        className={cx(cardClass, 'mt-4 flex min-h-16 items-center justify-between gap-3 px-5 py-4 font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50')}
      >
        See my progress
        <ArrowRightIcon className="text-brand-ink" />
      </Link>
    </>
  )
}
