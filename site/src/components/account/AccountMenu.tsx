// Header control: "Save progress" (signed out) or username + sync status (signed in), whose menu
// also links to the admin dashboard (/admin) for an admin account.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { useAccount } from '../../lib/progress/account'
import { applyMotionPreference } from '../../lib/progress/preferences'
import type { Account, SyncStatus } from '../../lib/progress/types'
import { canSignOut } from '../../lib/signOutGuard'
import { ChartIcon, ChevronDownIcon, ClipboardIcon, CloudIcon, CogIcon, LogOutIcon, UserIcon } from '../progress/icons'
import { cx } from '../progress/styles'
import { AccountDialog } from './AccountDialog'
import { SIGNED_OUT_MESSAGE, chipName } from './copy'
import { SignOutConfirm } from './SignOutConfirm'
import { SyncDot, SyncStatusBadge } from './SyncStatusBadge'
import { Toaster } from './Toaster'
import { showToast } from './toast'
import { useSignOutFlow } from './useSignOutFlow'

export function AccountMenu() {
  const { account, status } = useAccount()
  // main.tsx applies the "Always reduce motion" setting before the first render; this re-applies
  // it after a remount (e.g. hot reload) and is a no-op otherwise.
  useEffect(() => applyMotionPreference(), [])
  const [dialogOpen, setDialogOpen] = useState(false)
  const chipRef = useRef<HTMLButtonElement>(null)
  const saveRef = useRef<HTMLButtonElement>(null)

  return (
    <>
      {account ? (
        <UserMenu account={account} status={status} triggerRef={chipRef} onSignedOut={() => requestAnimationFrame(() => saveRef.current?.focus())} />
      ) : (
        <button
          ref={saveRef}
          type="button"
          onClick={() => setDialogOpen(true)}
          className="tg-account inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3 text-body font-medium text-ink hover:bg-ink/10"
        >
          <CloudIcon size={20} />
          {/* under 400 px, and beside the nav and pill on a tablet, only "Save" shows (the full name stays
              for screen readers), so the header fits a 320 px phone and a 768 px tablet. The label folds
              away with the header's nav (chrome.css), leaving the cloud; it stays in the button, so the
              button's name is still "Save progress". The button never shrinks (shrink-0), so a tight
              header cannot clip the label in its folding box. */}
          <span className="tg-fold">
            <span>
              Save<span className="max-[399px]:sr-only md:max-lg:sr-only"> progress</span>
            </span>
          </span>
        </button>
      )}
      {/* stays mounted across the sign-in switch so it can close itself and confirm */}
      <AccountDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        finalFocus={() => chipRef.current ?? saveRef.current}
      />
      <Toaster />
    </>
  )
}

function initial(username: string): string {
  return username.slice(0, 1).toUpperCase()
}

interface UserMenuProps {
  account: Account
  status: SyncStatus
  triggerRef: RefObject<HTMLButtonElement | null>
  onSignedOut: () => void
}

/** The signed-in chip and its menu (exported for accountMenu.test.ts). */
export function UserMenu({ account, status, triggerRef, onSignedOut }: UserMenuProps) {
  const { signOut } = useAccount()
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  function close(refocus: boolean) {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }

  // the final upload first; when it didn't reach the account, the question (SignOutConfirm)
  const signOutFlow = useSignOutFlow(async () => {
    // an admin upload still running in this tab asks first and pauses (lib/signOutGuard.ts)
    if (!canSignOut()) return close(true)
    try {
      await signOut()
      showToast(SIGNED_OUT_MESSAGE, 'info')
      onSignedOut()
    } finally {
      setOpen(false)
    }
  })
  const signingOut = signOutFlow.busy
  // While it runs, and while the question is open, a click elsewhere leaves the panel open, so
  // "Signing out…" stays in view and the question can give focus back to its "Sign out" item. Escape
  // (focus goes to the chip) and Tab (focus moves on) still close it.
  const keepOpen = signOutFlow.busy || signOutFlow.question

  const items = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]

  useEffect(() => {
    if (open) items()[0]?.focus()
  }, [open])

  useEffect(() => {
    if (!open || keepOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, keepOpen])

  function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const list = items()
    const i = list.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      close(true)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      list[(i + 1) % list.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      list[(i - 1 + list.length) % list.length]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      list[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      list[list.length - 1]?.focus()
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div ref={rootRef} className="relative flex min-w-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label={chipName(account.username, status)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
        className="tg-account tg-account-chip inline-flex min-h-11 min-w-0 max-w-[11rem] items-center gap-2 rounded-full border border-ink/35 py-1 pr-3 pl-1 text-body font-medium text-ink hover:border-ink/70 hover:bg-ink/10 sm:max-w-[14rem]"
      >
        <span aria-hidden="true" className="relative grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-on-brand">
          {initial(account.username)}
          <span className="absolute -right-1 -bottom-1 grid place-items-center rounded-full bg-canvas p-[2px]">
            <SyncDot status={status} />
          </span>
        </span>
        {/* beside the nav and pill on a tablet (768 to 1023 px) only the initial shows, as "Save
            progress" shortens to "Save"; the button's name (its aria-label, chipName) keeps the
            username for screen readers. The username and the chevron fold away with the header's
            nav (chrome.css), leaving the initial in its ring; the name stays whole. */}
        <span className="tg-fold min-w-0 md:max-lg:sr-only">
          <span className="truncate">{account.username}</span>
        </span>
        {/* shrink-0: a long username gives way, never the chevron */}
        <span className="tg-fold shrink-0">
          <span className="flex">
            <ChevronDownIcon size={16} className={cx('text-ink transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
          </span>
        </span>
      </button>

      {/* whitespace-normal: the header's group is nowrap, and the sync status must wrap in the 256 px panel */}
      {open ? (
        <div className="absolute top-full right-0 z-40 mt-2 w-64 origin-top-right whitespace-normal rounded-[1.25rem] border border-line-strong bg-surface p-2 shadow-pop motion-safe:animate-pop-in">
          <div className="px-3 pt-2 pb-2.5">
            <p className="truncate text-body font-medium text-ink">{account.username}</p>
            <SyncStatusBadge status={status} showLabel className="mt-1" />
          </div>
          <div aria-hidden="true" className="my-1 h-px bg-line" />
          <div ref={menuRef} id={menuId} role="menu" aria-label={`Account: ${account.username}`} onKeyDown={onMenuKeyDown}>
            <AccountMenuItems account={account} onNavigate={() => close(false)} onSignOut={signOutFlow.begin} signingOut={signingOut} />
          </div>
        </div>
      ) : null}
      <SignOutConfirm flow={signOutFlow} />
    </div>
  )
}

interface AccountMenuItemsProps {
  account: Account
  /** a link was followed: close the menu */
  onNavigate: () => void
  onSignOut: () => void
  signingOut: boolean
}

/**
 * The menu's items. "Admin dashboard" (/admin) only for an admin account: `account.admin` comes
 * from GET /api/me and sign-in and is kept in the account hint (lib/progress/sync.ts), so it shows
 * straight away. It is only a link; the page asks the server's admin gate itself.
 */
export function AccountMenuItems({ account, onNavigate, onSignOut, signingOut }: AccountMenuItemsProps) {
  return (
    <>
      <Link role="menuitem" to="/progress" onClick={onNavigate} className={menuItemClass}>
        <ChartIcon className="text-muted" />
        My progress
      </Link>
      <Link role="menuitem" to="/account" onClick={onNavigate} className={menuItemClass}>
        <UserIcon className="text-muted" />
        Account
      </Link>
      <Link role="menuitem" to="/settings" onClick={onNavigate} className={menuItemClass}>
        <CogIcon className="text-muted" />
        Settings
      </Link>
      {account.admin === true ? (
        <Link role="menuitem" to="/admin" onClick={onNavigate} className={menuItemClass}>
          <ClipboardIcon className="text-muted" />
          Admin dashboard
        </Link>
      ) : null}
      {/* aria-disabled, not disabled, so focus stays on it while it works (onSignOut ignores presses then) */}
      <button
        role="menuitem"
        type="button"
        onClick={onSignOut}
        aria-disabled={signingOut || undefined}
        aria-busy={signingOut || undefined}
        className={cx(menuItemClass, 'w-full', signingOut && 'cursor-progress')}
      >
        <LogOutIcon className="text-muted" />
        {signingOut ? 'Signing out…' : 'Sign out'}
      </button>
    </>
  )
}

const menuItemClass =
  'flex min-h-11 items-center gap-3 rounded-full px-3 text-left text-[0.95rem] font-medium text-ink underline-offset-4 hover:bg-surface-2 hover:underline focus-visible:bg-surface-2 aria-disabled:opacity-50'
