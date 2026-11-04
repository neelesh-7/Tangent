/** Account copy shared by the dialog, the account page and the menu. */
import type { AccountMode } from './AccountForm'

export const ACCOUNT_PITCH = 'No email. No verification. Just pick a username and password — your progress on this device comes with you.'

export function successMessage(mode: AccountMode, username: string): string {
  return mode === 'signup' ? `Account created. Your progress is now saved to ${username}.` : `Signed in as ${username}. Your progress is synced.`
}

export const SIGNED_OUT_MESSAGE = 'Signed out. Your progress stays on this device.'
