// /account: create/sign in (signed out) or account details + sync (signed in). Owned by builder C.
// The new look (docs/REDESIGN.md section 6): a page title, then the details as rows on the imdday grid.
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FEATURES, SITE_NAME } from '../config'
import { AccountForm } from '../components/account/AccountForm'
import { ACCOUNT_DELETED_MESSAGE, ACCOUNT_PITCH, SIGNED_OUT_MESSAGE, successMessage } from '../components/account/copy'
import { DeleteAccountPanel } from '../components/account/DeleteAccountPanel'
import { SignOutConfirm } from '../components/account/SignOutConfirm'
import { SyncStatusBadge } from '../components/account/SyncStatusBadge'
import { Toaster } from '../components/account/Toaster'
import { showToast } from '../components/account/toast'
import { useSignOutFlow } from '../components/account/useSignOutFlow'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { formatFullDate, formatRelative } from '../components/progress/format'
import { AlertIcon, CheckIcon, LogOutIcon, RefreshIcon } from '../components/progress/icons'
import { focusableTitle, lineLinkClass } from '../components/progress/pageStyles'
import { buttonClass, cardClass, cx } from '../components/progress/styles'
import { PageHeader } from '../components/ui/PageHeader'
import { Row, RowList } from '../components/ui/Rows'
import { useAccount, type AccountApi } from '../lib/progress/account'
import { canSignOut } from '../lib/signOutGuard'

const PAGE_TITLE_ID = 'account-title'

export default function AccountPage() {
  return FEATURES.accounts ? <AccountPageWithServer /> : <AccountsUnavailable />
}

/** The static site (GitHub Pages) has no server, so there are no accounts: progress stays in this browser. */
function AccountsUnavailable() {
  useDocumentTitle('Your progress')
  return (
    <Container className="pb-[calc(3rem+4vw)]">
      <PageHeader
        title="Your progress is saved in this browser"
        description={`There are no accounts on this version of ${SITE_NAME}.`}
        actions={
          <Link to="/progress" className={buttonClass('primary')}>
            See my progress
          </Link>
        }
      />
    </Container>
  )
}

function AccountPageWithServer() {
  const acct = useAccount()
  useDocumentTitle(acct.account ? 'Account' : 'Save your progress')
  // Signing up, in or out swaps the whole page and the button that was pressed disappears:
  // move focus to the new page's heading instead of losing it.
  // Only on a change: comparing with the last value (not "skip the first run") also holds when
  // StrictMode runs the effect twice on mount, which used to focus the title on a plain page load.
  const signedIn = acct.account !== null
  const lastSignedIn = useRef(signedIn)
  useEffect(() => {
    if (lastSignedIn.current === signedIn) return
    lastSignedIn.current = signedIn
    focusableTitle(PAGE_TITLE_ID)?.focus()
  }, [signedIn])
  // The title rises into place as the page loads, but the view a sign-up, sign-in or sign-out swaps in
  // shows its title at once (no reveal): the reveal hides a new title until after the next paint, and
  // the browser ignores focus() on a hidden element, so the focus above was lost to the page body.
  // The focus stays immediate, before a delete's notice below arrives, so the notice is read after the heading.
  const [shownSignedIn, setShownSignedIn] = useState(signedIn)
  const [revealTitle, setRevealTitle] = useState(true)
  if (signedIn !== shownSignedIn) {
    setShownSignedIn(signedIn)
    setRevealTitle(false)
  }
  // "Your account is deleted" stays on the signed-out view until someone signs in again.
  const [deleted, setDeleted] = useState(false)
  if (signedIn && deleted) setDeleted(false)

  return (
    <Container className="pb-[calc(3rem+4vw)]">
      {/*
        Always in the page and empty until a delete, so screen readers announce the notice when its
        text arrives. The page swaps to the signed-out view (and focuses its heading) before
        onDeleted runs, so a region mounted together with its text would often go unread.
      */}
      <div role="status" className="max-w-2xl">
        {deleted ? (
          <p className="mt-6 flex items-start gap-2.5 rounded-card border border-success-mark/60 bg-success-soft px-4 py-3 text-body text-ink">
            <CheckIcon size={18} className="mt-0.5 text-success-mark" />
            <span>{ACCOUNT_DELETED_MESSAGE}</span>
          </p>
        ) : null}
      </div>
      {acct.account ? <SignedIn acct={acct} revealTitle={revealTitle} onDeleted={() => setDeleted(true)} /> : <SignedOut revealTitle={revealTitle} />}
      <Toaster />
    </Container>
  )
}

function SignedOut({ revealTitle }: { revealTitle: boolean }) {
  return (
    <>
      <PageHeader title="Save your progress" titleId={PAGE_TITLE_ID} description={ACCOUNT_PITCH} reveal={revealTitle} />
      {/* the form in a flat panel at the content edge, under the title and its line */}
      <div className={cx(cardClass, 'mt-2 max-w-md p-5 sm:p-7')}>
        <AccountForm onSuccess={(mode, username) => showToast(successMessage(mode, username))} />
      </div>
      <p className="mt-8 max-w-[62ch] text-body text-muted">
        You don’t need an account to use Tangent. Without one, your progress stays in this browser. Tangent only counts anonymous totals, like how
        many people finished each video.
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-body text-muted">
        <Link to="/privacy" className={lineLinkClass}>
          How Tangent uses data
        </Link>{' '}
        <span aria-hidden="true">·</span>{' '}
        <Link to="/progress" className={lineLinkClass}>
          See your progress
        </Link>
      </p>
    </>
  )
}

function SignedIn({ acct, revealTitle, onDeleted }: { acct: AccountApi; revealTitle: boolean; onDeleted: () => void }) {
  const { account, status, lastSyncedAt, signOut, syncNow } = acct
  const [syncing, setSyncing] = useState(false)
  // the final upload first; when it didn't reach the account, the question (SignOutConfirm)
  const signOutFlow = useSignOutFlow(async () => {
    // an admin upload still running in this tab asks first and pauses (lib/signOutGuard.ts)
    if (!canSignOut()) return
    await signOut()
    showToast(SIGNED_OUT_MESSAGE, 'info')
  })
  const signingOut = signOutFlow.busy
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

  const busy = syncing || status === 'syncing'

  return (
    <>
      <PageHeader
        title="Account"
        titleId={PAGE_TITLE_ID}
        reveal={revealTitle}
        description="Your progress is saved to your account and kept in sync on every device you sign in on. It is also counted, without your username, in site-wide totals."
      />

      {/* the account as one row: its initial in the label column, the name, sync and actions beside it */}
      <section
        aria-label="Account details"
        className="mt-2 grid grid-cols-1 gap-y-5 border-t border-line py-row-pad md:grid-cols-[var(--left-col)_minmax(0,1fr)] md:gap-x-col-gap"
      >
        <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-brand-100 text-medium text-brand-ink md:size-16">
          {account.username.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-medium text-ink">{account.username}</p>
          {account.createdAt > 0 ? <p className="mt-1 text-body text-muted">Member since {formatFullDate(account.createdAt)}</p> : null}

          <dl className="mt-8 grid max-w-3xl grid-cols-1 gap-x-col-gap gap-y-6 sm:grid-cols-2">
            <div className="border-t border-line pt-4">
              <dt className="text-body text-muted">Sync</dt>
              <dd className="mt-2" aria-live="polite">
                <SyncStatusBadge status={status} showLabel />
              </dd>
            </div>
            <div className="border-t border-line pt-4">
              <dt className="text-body text-muted">Last synced</dt>
              <dd className="mt-2 text-body text-ink">{lastSyncedAt ? formatRelative(lastSyncedAt) : 'Not yet this visit'}</dd>
            </div>
          </dl>

          {status === 'offline' ? (
            <p className="mt-6 flex max-w-3xl items-start gap-2.5 rounded-card border border-warning-mark bg-warning-soft px-4 py-3 text-body text-ink">
              <AlertIcon size={18} className="mt-0.5 text-warning-mark" />
              <span>You’re offline. Keep going: everything is saved on this device and will sync when you reconnect.</span>
            </p>
          ) : status === 'error' ? (
            <p className="mt-6 flex max-w-3xl items-start gap-2.5 rounded-card border border-danger-mark bg-danger-soft px-4 py-3 text-body text-ink">
              <AlertIcon size={18} className="mt-0.5 text-danger-mark" />
              <span>We couldn’t reach your account just now. Your progress is safe on this device and we’ll keep trying.</span>
            </p>
          ) : null}

          <div className="mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button type="button" onClick={onSync} disabled={busy || signingOut} aria-busy={busy || undefined} className={buttonClass('primary')}>
              <RefreshIcon className={cx(busy && 'motion-safe:animate-spin')} />
              {busy ? 'Syncing…' : 'Sync now'}
            </button>
            {/* aria-disabled while it works, not disabled, so focus stays on it (the question gives it back) */}
            <button
              type="button"
              onClick={signOutFlow.begin}
              disabled={deleting}
              aria-disabled={signingOut || undefined}
              aria-busy={signingOut || undefined}
              className={buttonClass('secondary')}
            >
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
          <p className="mt-4 text-body text-muted">Signing out keeps your progress on this device.</p>
          <SignOutConfirm flow={signOutFlow} />
          {confirmingDelete ? (
            <div className="max-w-3xl">
              <DeleteAccountPanel id={deletePanelId} onCancel={closeDeletePanel} onDeleted={onDeleted} onBusyChange={setDeleting} />
            </div>
          ) : null}
        </div>
      </section>

      <RowList as="ul">
        <Row title="See my progress" titleAs="p" to="/progress" stretch />
      </RowList>
    </>
  )
}
