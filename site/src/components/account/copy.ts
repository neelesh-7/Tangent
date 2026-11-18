/** Account copy shared by the dialog, the account page and the menu. */
import type { AccountMode } from './AccountForm'

export const ACCOUNT_PITCH = 'No email and no verification. Choose a username and password, and your progress on this device comes with you.'

/** Under the sign-up form, followed by a "Privacy" link. */
export const ACCOUNT_DATA_LINE = 'Your username never appears in Tangent’s statistics. Saved progress is only counted in site-wide totals.'

export function successMessage(mode: AccountMode, username: string): string {
  return mode === 'signup' ? `Account created. Your progress is now saved to ${username}.` : `Signed in as ${username}. Your progress is synced.`
}

export const SIGNED_OUT_MESSAGE = 'Signed out. Your progress stays on this device.'

/** The confirm panel behind "Delete account" on the account page. */
export const DELETE_ACCOUNT_WARNING =
  'This deletes your username and your saved progress from Tangent’s server. Progress in this browser stays. This can’t be undone.'

/** Shown on the signed-out account page right after a delete. */
export const ACCOUNT_DELETED_MESSAGE = 'Your account is deleted. Your progress in this browser is still here.'
