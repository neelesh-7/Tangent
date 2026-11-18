/**
 * Optional account (contract). Username + password only — no email, no
 * confirmation, no 2FA. Signing up/in merges local progress with the server
 * copy and keeps it synced. Owned by the progress builder.
 *
 * The engine lives in ./sync.ts (network policy documented there).
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { changePassword, deleteAccount, getAccountSnapshot, signIn, signOut, signUp, startAccountSync, subscribeAccount, syncNow } from './sync'
import type { Account, SyncStatus } from './types'

export { AccountError, MIN_PASSWORD_LENGTH, USERNAME_PATTERN, checkPassword, checkUsername, friendlyMessage } from './accountErrors'
export { getAccountSnapshot, startAccountSync, type AccountSnapshot } from './sync'

export interface AccountApi {
  account: Account | null
  status: SyncStatus
  /** Throws AccountError (with a friendly `message` and the offending `field`). */
  signUp(username: string, password: string): Promise<void>
  /** Throws AccountError (with a friendly `message` and the offending `field`). */
  signIn(username: string, password: string): Promise<void>
  signOut(): Promise<void>
  /** ms epoch of the last successful sync this page session */
  lastSyncedAt: number | null
  /** false while a remembered session is still being checked */
  ready: boolean
  /** pull + merge + push now */
  syncNow(): Promise<void>
  /** Change the password (signed in only). Throws AccountError (field 'current' or 'password'). */
  changePassword(current: string, next: string): Promise<void>
  /**
   * Delete the account on the server (signed in only, needs the password). On success this
   * browser is signed out and keeps its progress. Throws AccountError (field 'password' for a
   * missing or wrong password); on failure the session is left as it was, unless the server no
   * longer has it (then this browser is signed out too, see sync.ts).
   */
  deleteAccount(password: string): Promise<void>
}

export function useAccount(): AccountApi {
  useEffect(() => {
    startAccountSync()
  }, [])
  const snap = useSyncExternalStore(subscribeAccount, getAccountSnapshot, getAccountSnapshot)
  return useMemo(
    () => ({
      account: snap.account,
      status: snap.status,
      lastSyncedAt: snap.lastSyncedAt,
      ready: snap.ready,
      signUp,
      signIn,
      signOut,
      syncNow,
      changePassword,
      deleteAccount,
    }),
    [snap],
  )
}
