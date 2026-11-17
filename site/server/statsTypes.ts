/**
 * Interfaces between the server's analytics parts: the ingest (stats.ts), its storage
 * (statsStore.ts), the account facts (accountFacts.ts) and the admin report (adminAnalytics.ts).
 * index.ts wires them together through these signatures only.
 *
 * Nothing here holds an IP address, a name, a username or an email: counts are keyed by metric,
 * key and bucket (src/lib/stats/contract.ts), and account facts by user id only.
 */
import type { Router } from 'express'
import type { IngestCounters, LiveReport, ServerMetric, StatRow } from '../src/lib/stats/contract.ts'

/** One stored daily count: [Eastern day 'YYYY-MM-DD', metric, key, bucket, n]. */
export type DayRow = [day: string, metric: string, key: string, bucket: number, n: number]

export interface StatsStore {
  /** Adds the rows to stats_daily and stats_total (n added to what is there), in one transaction. */
  add(rows: Iterable<DayRow>): void
  /** stats_daily summed over the days from `from` to `to`, inclusive. */
  range(from: string, to: string): StatRow[]
  /** These metrics per day, summed over their keys: [day, metric, bucket, n]. */
  series(from: string, to: string, metrics: readonly string[]): [day: string, metric: string, bucket: number, n: number][]
  /** One metric and key per day: [day, bucket, n]. */
  keySeries(metric: string, key: string, from: string, to: string): [day: string, bucket: number, n: number][]
  /** stats_total (all time). */
  totals(): StatRow[]
  /** The first day anything was stored, or null. */
  firstDay(): string | null
  /** How many (metric, key, bucket) were first stored on `day` (the new-key cap). */
  newKeysOn(day: string): number
  /** Deletes daily rows before `day`; returns how many. */
  purgeBefore(day: string): number
  rowCount(): number
}

export interface Stats {
  /** POST /api/stats, mounted after CORS and before the CSRF guard and cookieParser. */
  router: Router
  /** A server-side count (sign-ups and sign-ins); key '' and bucket 0 unless given. */
  count(metric: ServerMetric, key?: string, bucket?: number, n?: number): void
  live(): LiveReport
  ingest(): { sinceStart: IngestCounters; lastHour: IngestCounters }
  /** Writes what is pending in memory. */
  flush(): void
  /** The hourly housekeeping (purge, counters). */
  daily(now: number): void
  dispose(): void
}

/** Per-account summaries, built from saved progress. Its methods never rely on `this`. */
export interface AccountFactsService {
  /** Called after a successful progress save (progress.ts); never throws into the save. */
  onSaved(userId: number, clean: Record<string, unknown>, version: number): void
  /** Builds missing or stale facts, a few rows at a time. */
  backfill(maxRows?: number): void
  /** Accounts whose facts are missing or older than their progress. */
  lagging(): number
  rows(): number
  dispose(): void
}

/**
 * Mounts extra admin routes on the admin router, right behind its gate (admin.ts). `listedAt` is
 * the admin list: lower-cased username → when it was first listed.
 */
export type MountAdmin = (router: Router, ctx: { listedAt: ReadonlyMap<string, number> }) => void
