/**
 * The admin analytics routes (/api/admin/analytics, /analytics/live and /analytics/series),
 * mounted behind the admin gate through AdminOptions.mount. Part D of the analytics build fills
 * this in; for now it mounts nothing.
 */
import type { Db } from './db.ts'
import type { AccountFactsService, MountAdmin, Stats, StatsStore } from './statsTypes.ts'

export interface AdminAnalyticsOptions {
  db: Db
  store: StatsStore
  stats: Stats
  facts: AccountFactsService
  now?: () => number
}

export function createAdminAnalytics(_opts: AdminAnalyticsOptions): MountAdmin {
  return () => {}
}
