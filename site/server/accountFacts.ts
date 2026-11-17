/**
 * Account facts: a small per-account summary of saved progress, used for the exact
 * account-holder figures in the admin analytics. Part D of the analytics build fills this in;
 * for now it is a service that does nothing, so wiring it changes nothing.
 */
import type { Db } from './db.ts'
import type { AccountFactsService } from './statsTypes.ts'

export interface AccountFactsOptions {
  db: Db
  now?: () => number
}

export function createAccountFacts(_opts: AccountFactsOptions): AccountFactsService {
  return {
    onSaved() {},
    backfill() {},
    lagging: () => 0,
    rows: () => 0,
    dispose() {},
  }
}
