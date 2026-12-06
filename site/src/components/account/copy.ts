/** Account copy shared by the dialog, the account page and the menu. */
import type { SyncStatus } from '../../lib/progress/types'
import type { AccountMode } from './AccountForm'
import { SYNC_LABEL } from './syncStatus'

export const ACCOUNT_PITCH = 'No email and no verification. Choose a username and password, and your progress on this device comes with you.'

/** Under the sign-up form, followed by a "Privacy" link. */
export const ACCOUNT_DATA_LINE = 'Your username never appears in Tangent’s statistics. Saved progress is only counted in site-wide totals.'

export function successMessage(mode: AccountMode, username: string): string {
  return mode === 'signup' ? `Account created. Your progress is now saved to ${username}.` : `Signed in as ${username}. Your progress is synced.`
}

export const SIGNED_OUT_MESSAGE = 'Signed out. Your progress stays on this device.'

/**
 * The signed-in account chip's accessible name: the username and the sync state, as "sam, Synced".
 * The chip sets it as its aria-label rather than leaving it to its text: the chip is a flex box, and
 * a browser reads each of its items as a block with a space around it, so the name came out as
 * "sam , Synced". It starts with the chip's visible text, so voice control finds it by what it shows.
 */
export function chipName(username: string, status: SyncStatus): string {
  return `${username}, ${SYNC_LABEL[status]}`
}

/**
 * Asked before a sign-out whose final upload didn't reach the account (SignOutConfirm). True to the
 * code: signing out keeps this device's progress (sync.ts signOut), and the next sign-in here merges
 * it into the account and uploads it (sync.ts signIn).
 */
export const UNSYNCED_SIGN_OUT_WARNING =
  'Some of your progress hasn’t reached your account yet. If you sign out now, it stays on this device and syncs the next time you sign in here.'

/** The confirm panel behind "Delete account" on the account page. */
export const DELETE_ACCOUNT_WARNING =
  'This deletes your username and your saved progress from Tangent’s server. Progress in this browser stays. This can’t be undone.'

/** Shown on the signed-out account page right after a delete. */
export const ACCOUNT_DELETED_MESSAGE = 'Your account is deleted. Your progress in this browser is still here.'
