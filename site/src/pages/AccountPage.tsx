// /account — create/sign in (signed out) or account details + sync (signed in). Owned by builder C.
import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { FEATURES, SITE_NAME } from '../config'
import { AccountForm } from '../components/account/AccountForm'
import { ACCOUNT_PITCH, SIGNED_OUT_MESSAGE, successMessage } from '../components/account/copy'
import { SyncStatusBadge } from '../components/account/SyncStatusBadge'
import { Toaster } from '../components/account/Toaster'
import { showToast } from '../components/account/toast'
import { Breadcrumb } from '../components/layout/Breadcrumb'
import { Container } from '../components/layout/Container'
import { PROGRESS_CRUMB } from '../components/layout/crumbs'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { formatFullDate, formatRelative } from '../components/progress/format'
import { ArrowRightIcon, LogOutIcon, RefreshIcon } from '../components/progress/icons'
import { buttonClass, cardClass, cx } from '../components/progress/styles'
import { useAccount, type AccountApi } from '../lib/progress/account'

export default function AccountPage() {
  return FEATURES.accounts ? <AccountPageWithServer /> : <AccountsUnavailable />
}

const TRAIL = [PROGRESS_CRUMB, { label: 'Account' }]

/** Static preview (GitHub Pages): there is no server, so there are no accounts. */
function AccountsUnavailable() {
  useDocumentTitle('Account')
  return (
    <Container size="narrow" className="pt-4 sm:pt-6">
      <Breadcrumb items={TRAIL} />
      <h1 tabIndex={-1} className="mt-3 text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
        Your progress is saved in this browser
      </h1>
      <p className="mt-3 text-lg leading-relaxed text-muted">There are no accounts on this version of {SITE_NAME}.</p>
      <Link to="/progress" className={buttonClass('primary', 'md', 'mt-6')}>
        See my progress
        <ArrowRightIcon size={16} />
      </Link>
    </Container>
  )
}

function AccountPageWithServer() {
  const acct = useAccount()
  useDocumentTitle(acct.account ? 'Account' : 'Sign in')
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

  return (
    <Container size="narrow" className="pt-4 sm:pt-6">
      <Breadcrumb items={TRAIL} />
      {acct.account ? <SignedIn acct={acct} headingRef={headingRef} /> : <SignedOut headingRef={headingRef} />}
      <Toaster />
    </Container>
  )
}

function SignedOut({ headingRef }: { headingRef: RefObject<HTMLHeadingElement | null> }) {
  return (
    <div className="max-w-md">
      <h1 ref={headingRef} tabIndex={-1} className="mt-3 text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
        Save your progress
      </h1>
      <p className="mt-3 text-lg leading-relaxed text-muted">{ACCOUNT_PITCH}</p>
      <div className={cx(cardClass, 'mt-8 p-5 sm:p-6')}>
        <AccountForm onSuccess={(mode, username) => showToast(successMessage(mode, username))} />
      </div>
    </div>
  )
}

function SignedIn({ acct, headingRef }: { acct: AccountApi; headingRef: RefObject<HTMLHeadingElement | null> }) {
  const { account, status, lastSyncedAt, signOut, syncNow } = acct
  const [syncing, setSyncing] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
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
      <h1 ref={headingRef} tabIndex={-1} className="mt-3 text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
        Account
      </h1>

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
            You’re offline. Keep going — everything is saved on this device and syncs when you’re back online.
          </p>
        ) : status === 'error' ? (
          <p className="mt-4 rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-ink">We couldn’t reach your account just now. Your progress is safe on this device and we’ll keep trying.</p>
        ) : null}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={onSync} disabled={busy || signingOut} aria-busy={busy || undefined} className={buttonClass('primary')}>
            <RefreshIcon className={cx(busy && 'motion-safe:animate-spin')} />
            {busy ? 'Syncing…' : 'Sync now'}
          </button>
          <button type="button" onClick={onSignOut} disabled={signingOut} className={buttonClass('secondary')}>
            <LogOutIcon />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
        <p className="mt-3 text-xs text-muted">Signing out keeps your progress on this device.</p>
      </section>
    </>
  )
}
