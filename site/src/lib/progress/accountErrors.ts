/** Client-side checks and friendly copy for the optional account. */
import { ApiError } from '../api'

/** Same rule as the server: 3–24 of letters, numbers, dots, dashes, underscores. */
export const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,24}$/
/**
 * Same limits as the server (server/auth.ts PASSWORD_MIN and PASSWORD_MAX), counted the same way: in
 * code points, so an accented letter or a simple emoji is one, not two (passwordLength).
 */
export const MIN_PASSWORD_LENGTH = 6
export const MAX_PASSWORD_LENGTH = 200

const MESSAGES: Record<string, string> = {
  username_taken: 'That username is taken. Try another.',
  bad_credentials: 'Username or password doesn’t match.',
  rate_limited: 'Too many tries. Wait a few minutes.',
  // sign-up: the limits count new accounts per hour (server/auth.ts), so the wait can be anything up to an hour
  signup_rate_limited: 'Too many new accounts right now. Try again later.',
  weak_password: 'Use at least 6 characters.',
  // checked here only: the server answers weak_password for this too
  password_too_long: 'Use 200 characters or fewer.',
  invalid_username: '3–24 letters, numbers, dots, dashes or underscores.',
  network: 'Can’t reach Tangent right now. Check your connection and try again.',
  timeout: 'Can’t reach Tangent right now. Check your connection and try again.',
  missing_username: 'Pick a username.',
  missing_password: 'Enter your password.',
  // change password
  wrong_current_password: 'Your current password doesn’t match.',
  missing_current_password: 'Enter your current password.',
  same_password: 'Pick a password that’s different from your current one.',
  not_signed_in: 'You’ve been signed out. Sign in again, then change your password.',
  password_tries_signed_out: 'Too many wrong passwords, so you’ve been signed out on this device. Sign in again to change your password.',
  not_available: 'Changing your password isn’t available yet. Please try again later.',
  // delete account
  wrong_password: 'That password doesn’t match.',
  admin_account: 'This account is an admin account, so it can’t be deleted here.',
  // no answer came back, so the server may have deleted it anyway: don't claim either way
  delete_unknown: 'We couldn’t tell if your account was deleted. Check your connection and try again.',
  delete_unknown_signed_out: 'You’re signed out on this device, and we couldn’t tell if your account was deleted. Sign in again to check.',
  // also what a retry hears after a delete that went through (here or on another device)
  delete_not_signed_in: 'You’re signed out on this device. Sign in again if you still want to delete your account.',
  delete_not_available: 'Deleting your account isn’t available yet. Please try again later.',
}

const FALLBACK = 'Something went wrong on our side. Please try again.'

export function friendlyMessage(code: string): string {
  return MESSAGES[code] ?? FALLBACK
}

/** Which form field an error code belongs to, for inline placement. */
export function errorField(code: string): 'username' | 'password' | 'current' | null {
  if (code === 'username_taken' || code === 'invalid_username' || code === 'missing_username') return 'username'
  if (code === 'weak_password' || code === 'password_too_long' || code === 'missing_password' || code === 'same_password' || code === 'wrong_password') return 'password'
  if (code === 'wrong_current_password' || code === 'missing_current_password') return 'current'
  return null
}

/** Thrown by signUp / signIn / changePassword / deleteAccount. `message` is ready to show to the learner. */
export class AccountError extends Error {
  readonly code: string
  /** 'current' = the current-password box of the change-password form */
  readonly field: 'username' | 'password' | 'current' | null

  constructor(code: string) {
    super(friendlyMessage(code))
    this.name = 'AccountError'
    this.code = code
    this.field = errorField(code)
  }
}

export function toAccountError(e: unknown): AccountError {
  if (e instanceof AccountError) return e
  if (e instanceof ApiError) return new AccountError(e.code)
  return new AccountError('unknown')
}

/** Error code for a username, or null if it's fine. */
export function checkUsername(username: string): string | null {
  const u = username.trim()
  if (u === '') return 'missing_username'
  return USERNAME_PATTERN.test(u) ? null : 'invalid_username'
}

/** A password's length as the server counts it: code points (server/auth.ts isValidPassword). */
export function passwordLength(password: string): number {
  return [...password].length
}

/**
 * Error code for a password, or null if it's fine. A new one (sign-up, change password) takes 6 to
 * 200 characters, as the server does; sign-in only requires it to be non-empty.
 */
export function checkPassword(password: string, mode: 'signup' | 'signin'): string | null {
  if (password === '') return 'missing_password'
  if (mode === 'signin') return null
  const length = passwordLength(password)
  if (length < MIN_PASSWORD_LENGTH) return 'weak_password'
  if (length > MAX_PASSWORD_LENGTH) return 'password_too_long'
  return null
}
