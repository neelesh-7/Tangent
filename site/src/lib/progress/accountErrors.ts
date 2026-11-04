/** Client-side checks and friendly copy for the optional account. */
import { ApiError } from '../api'

/** Same rule as the server: 3–24 of letters, numbers, dots, dashes, underscores. */
export const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,24}$/
export const MIN_PASSWORD_LENGTH = 6

const MESSAGES: Record<string, string> = {
  username_taken: 'That username is taken — try another.',
  bad_credentials: 'Username or password doesn’t match.',
  rate_limited: 'Too many tries. Wait a few minutes.',
  weak_password: 'Use at least 6 characters.',
  invalid_username: '3–24 letters, numbers, dots, dashes or underscores.',
  network: "Can't reach Tangent right now. Check your connection and try again.",
  timeout: "Can't reach Tangent right now. Check your connection and try again.",
  missing_username: 'Pick a username.',
  missing_password: 'Enter your password.',
}

const FALLBACK = 'Something went wrong on our side. Please try again.'

export function friendlyMessage(code: string): string {
  return MESSAGES[code] ?? FALLBACK
}

/** Which form field an error code belongs to, for inline placement. */
export function errorField(code: string): 'username' | 'password' | null {
  if (code === 'username_taken' || code === 'invalid_username' || code === 'missing_username') return 'username'
  if (code === 'weak_password' || code === 'missing_password') return 'password'
  return null
}

/** Thrown by signUp / signIn. `message` is ready to show to the learner. */
export class AccountError extends Error {
  readonly code: string
  readonly field: 'username' | 'password' | null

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

/** Error code for a password, or null if it's fine. Sign-in only requires it to be non-empty. */
export function checkPassword(password: string, mode: 'signup' | 'signin'): string | null {
  if (password === '') return 'missing_password'
  if (mode === 'signup' && password.length < MIN_PASSWORD_LENGTH) return 'weak_password'
  return null
}
