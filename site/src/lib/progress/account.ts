/**
 * Optional account (contract). Username + password only — no email, no
 * confirmation, no 2FA. Signing up/in merges local progress with the server
 * copy and keeps it synced. Owned by the progress builder.
 */
import type { Account, SyncStatus } from './types'

const todo = (name: string): never => {
  throw new Error(`account.${name} not implemented yet`)
}

export interface AccountApi {
  account: Account | null
  status: SyncStatus
  signUp(username: string, password: string): Promise<void>
  signIn(username: string, password: string): Promise<void>
  signOut(): Promise<void>
}

export function useAccount(): AccountApi { return todo('useAccount') }
