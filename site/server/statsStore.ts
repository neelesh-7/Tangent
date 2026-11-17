/**
 * Storage for the anonymous usage counts (stats.ts): daily totals in `stats_daily` and all-time
 * totals in `stats_total`, on the server's one SQLite handle (db.ts keeps its own schema; this file
 * owns these two tables).
 *
 * Never holds an IP address, name, username, ID or email: a row is an Eastern-time day, a metric,
 * a key (a lesson, unit, course, skill or misconception id, or one of the short fixed lists in
 * src/lib/stats/contract.ts), a bucket and a count.
 */
import type { DatabaseSync, SQLOutputValue } from 'node:sqlite'
import type { StatRow } from '../src/lib/stats/contract.ts'
import type { Db } from './db.ts'
import type { DayRow, StatsStore } from './statsTypes.ts'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS stats_daily (
  day TEXT NOT NULL,
  metric TEXT NOT NULL,
  key TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, metric, key, bucket)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS stats_daily_by_metric ON stats_daily (metric, key, day);
CREATE TABLE IF NOT EXISTS stats_total (
  metric TEXT NOT NULL,
  key TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  n INTEGER NOT NULL,
  first_day TEXT NOT NULL,
  last_day TEXT NOT NULL,
  PRIMARY KEY (metric, key, bucket)
) WITHOUT ROWID;
`

/** The store plus the lookups the ingest uses for its storage caps. */
export interface SqliteStatsStore extends StatsStore {
  /** True when (metric, key, bucket) has ever been stored. */
  has(metric: string, key: string, bucket: number): boolean
  /** True when (metric, key, bucket) already has a stats_daily row for `day`. */
  hasDaily(day: string, metric: string, key: string, bucket: number): boolean
  /** stats_daily rows for `day`. */
  rowsOn(day: string): number
  /** stats_total rows. */
  totalRows(): number
}

const str = (v: SQLOutputValue | undefined): string => (typeof v === 'string' ? v : String(v ?? ''))
const num = (v: SQLOutputValue | undefined): number => (typeof v === 'number' ? v : typeof v === 'bigint' ? Number(v) : Number(v ?? 0))

/** Opens the tables on the shared handle (`db.sqlite`), creating them on first use. */
export function createStatsStore(db: Pick<Db, 'sqlite'> | DatabaseSync): SqliteStatsStore {
  const sqlite: DatabaseSync = 'sqlite' in db ? db.sqlite : db
  sqlite.exec(SCHEMA)

  const q = {
    addDaily: sqlite.prepare(
      `INSERT INTO stats_daily (day, metric, key, bucket, n) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (day, metric, key, bucket) DO UPDATE SET n = n + excluded.n`,
    ),
    addTotal: sqlite.prepare(
      `INSERT INTO stats_total (metric, key, bucket, n, first_day, last_day) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (metric, key, bucket) DO UPDATE SET
         n = n + excluded.n,
         first_day = min(first_day, excluded.first_day),
         last_day = max(last_day, excluded.last_day)`,
    ),
    range: sqlite.prepare(
      `SELECT metric, key, bucket, SUM(n) AS n FROM stats_daily WHERE day >= ? AND day <= ?
       GROUP BY metric, key, bucket ORDER BY metric, key, bucket`,
    ),
    series: sqlite.prepare(
      `SELECT day, metric, bucket, SUM(n) AS n FROM stats_daily
       WHERE metric IN (SELECT value FROM json_each(?)) AND day >= ? AND day <= ?
       GROUP BY day, metric, bucket ORDER BY day, metric, bucket`,
    ),
    keySeries: sqlite.prepare(
      'SELECT day, bucket, n FROM stats_daily WHERE metric = ? AND key = ? AND day >= ? AND day <= ? ORDER BY day, bucket',
    ),
    totals: sqlite.prepare('SELECT metric, key, bucket, n FROM stats_total ORDER BY metric, key, bucket'),
    firstDay: sqlite.prepare('SELECT MIN(first_day) AS d FROM stats_total'),
    newKeysOn: sqlite.prepare('SELECT COUNT(*) AS n FROM stats_total WHERE first_day = ?'),
    purge: sqlite.prepare('DELETE FROM stats_daily WHERE day < ?'),
    rowCount: sqlite.prepare('SELECT COUNT(*) AS n FROM stats_daily'),
    has: sqlite.prepare('SELECT 1 AS ok FROM stats_total WHERE metric = ? AND key = ? AND bucket = ?'),
    hasDaily: sqlite.prepare('SELECT 1 AS ok FROM stats_daily WHERE day = ? AND metric = ? AND key = ? AND bucket = ?'),
    rowsOn: sqlite.prepare('SELECT COUNT(*) AS n FROM stats_daily WHERE day = ?'),
    totalRows: sqlite.prepare('SELECT COUNT(*) AS n FROM stats_total'),
  }

  const toStatRow = (r: Record<string, SQLOutputValue>): StatRow => [str(r.metric), str(r.key), num(r.bucket), num(r.n)]

  return {
    add(rows) {
      // one transaction per flush (the db.ts pattern); node:sqlite is synchronous, so nothing interleaves
      sqlite.exec('BEGIN IMMEDIATE')
      try {
        for (const [day, metric, key, bucket, n] of rows as Iterable<DayRow>) {
          q.addDaily.run(day, metric, key, bucket, n)
          q.addTotal.run(metric, key, bucket, n, day, day)
        }
        sqlite.exec('COMMIT')
      } catch (err) {
        sqlite.exec('ROLLBACK')
        throw err
      }
    },
    range(from, to) {
      return q.range.all(from, to).map(toStatRow)
    },
    series(from, to, metrics) {
      if (metrics.length === 0) return []
      return q.series.all(JSON.stringify(metrics), from, to).map((r) => [str(r.day), str(r.metric), num(r.bucket), num(r.n)] as [string, string, number, number])
    },
    keySeries(metric, key, from, to) {
      return q.keySeries.all(metric, key, from, to).map((r) => [str(r.day), num(r.bucket), num(r.n)] as [string, number, number])
    },
    totals() {
      return q.totals.all().map(toStatRow)
    },
    firstDay() {
      const d = q.firstDay.get()?.d
      return typeof d === 'string' ? d : null
    },
    newKeysOn(day) {
      return num(q.newKeysOn.get(day)?.n)
    },
    purgeBefore(day) {
      return num(q.purge.run(day).changes)
    },
    rowCount() {
      return num(q.rowCount.get()?.n)
    },
    has(metric, key, bucket) {
      return q.has.get(metric, key, bucket) !== undefined
    },
    hasDaily(day, metric, key, bucket) {
      return q.hasDaily.get(day, metric, key, bucket) !== undefined
    },
    rowsOn(day) {
      return num(q.rowsOn.get(day)?.n)
    },
    totalRows() {
      return num(q.totalRows.get()?.n)
    },
  }
}
