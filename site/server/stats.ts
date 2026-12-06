/**
 * POST /api/stats: the anonymous usage counts the learner site sends (src/lib/stats), checked
 * against the shared contract (src/lib/stats/contract.ts) and added up in memory, then written to
 * stats_daily and stats_total (statsStore.ts) once a minute, when the in-memory map is full and on
 * shutdown.
 *
 * Privacy:
 * - No cookie is read: the router is mounted after CORS and before cookieParser, the session and
 *   the CSRF guard (index.ts), and it answers every request itself.
 * - No IP address is stored, in SQLite or in memory: the per-IP limit keys on a daily-rotating HMAC
 *   (reports.ts createIpHasher). The user agent is read once to skip bots and never kept.
 * - Request bodies are never logged. `beat` (who is on the site now) is only kept in memory.
 *
 * Checks, in this order: POST only; `Sec-Fetch-Site: cross-site` is refused (403); the Origin must
 * be this server's own or a listed one (403); `Sec-GPC: 1` or `DNT: 1` is answered 204 without
 * reading the body; a bot's user agent is answered 204 (so a smoke test needs a browser's user
 * agent, e.g. `curl -A 'Mozilla/5.0 ...'`, or `allowBots` outside production); the rate limits
 * (429 with Retry-After); then a text/plain or application/json body of at most 8 KB (415, 413)
 * that parses as a batch (400).
 *
 * Storage is bounded even against well-formed ids that don't exist (the server can't tell which
 * ids are published): per Eastern day at most `maxNewKeysPerDay` (metric, key, bucket) never seen
 * before and `maxDailyRowsPerDay` new stats_daily rows, and at most `maxTotalKeys` stats_total
 * rows ever. Server-side counts (`count()`, sign-ins) are exempt.
 */
import express from 'express'
import type { Request, Response } from 'express'
import {
  MAX_BODY_BYTES,
  RETENTION_DAYS,
  bucketOk,
  isServerMetric,
  keyOk,
  metricSpec,
  parseBatch,
  torontoDay,
  type IngestCounters,
  type LiveReport,
} from '../src/lib/stats/contract.ts'
import { clientIp, requestOrigin, sendError } from './http.ts'
import { RateLimiter } from './rateLimit.ts'
import { createIpHasher, ipLockout } from './reports.ts'
import type { SqliteStatsStore } from './statsStore.ts'
import type { DayRow, Stats } from './statsTypes.ts'

/** Requests allowed per IP per hour: a whole class can sit behind one school IP. */
export const DEFAULT_STATS_PER_IP_PER_HOUR = 6_000
export const DEFAULT_STATS_GLOBAL_PER_HOUR = 60_000
/** At most this many (metric, key, bucket) seen for the first time per Eastern day. */
export const DEFAULT_MAX_NEW_KEYS_PER_DAY = 5_000
/**
 * At most this many new stats_daily rows per Eastern day. A busy day for the whole course is a
 * few thousand; this stops a script from adding a row a day for each junk key it once got in.
 */
export const DEFAULT_MAX_DAILY_ROWS_PER_DAY = 20_000
/**
 * At most this many stats_total rows ever (about 45,000 for a full course: every lesson, skill
 * and unit with all its buckets). Every admin report reads all of them.
 */
export const DEFAULT_MAX_TOTAL_KEYS = 200_000
/** In-memory counts waiting to be written; reaching it writes them at once. */
export const DEFAULT_MAX_PENDING_KEYS = 20_000
export const DEFAULT_STATS_FLUSH_MS = 60_000
/** Tracked rate-limit keys (hashed IPs). */
const LIMITER_MAX_KEYS = 20_000

const HOUR_MS = 60 * 60 * 1000
const MINUTE_MS = 60_000
const HOUR_SLOTS = 60
/**
 * "On the site now": a visible tab beats every 120 s and at most once in any 120 s
 * (src/lib/stats/index.ts BEAT_MS), so the beats in the last 120 s are the tabs open, each once
 * while its beats reach the server at least 120 s apart. Beats are kept in memory only, with the
 * time each one arrived, to the millisecond. A slow request can bring two beats of one tab less
 * than 120 s apart: the tab then counts as 2 until the first is 120 s old, which is only as long as
 * the gap fell short of 120 s.
 */
const LIVE_WINDOW_MS = 120_000
/** The strip: one sample a minute for the last 15 minutes, the newest being now. */
const LIVE_STRIP = 15
/** No sample looks further back than this: the oldest one's window starts (15 - 1) * 60 + 120 s ago. */
const LIVE_KEEP_MS = (LIVE_STRIP - 1) * MINUTE_MS + LIVE_WINDOW_MS
/**
 * Beats kept in memory at most, the oldest let go first, whatever the rate limits are set to (the
 * default global limit lets about 60,000 through in the 16 minutes the strip looks back).
 */
export const DEFAULT_MAX_LIVE_BEATS = 100_000

/** Crawlers, link previews, monitors and scripts: answered 204 and not counted. Never stored. */
const BOT_RE =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|uptime|curl|wget|python|java\/|go-http|okhttp|node|undici|axios|phantom|selenium|puppeteer|playwright|facebookexternalhit|embedly/i

export function looksLikeBot(userAgent: string | undefined): boolean {
  return !userAgent || BOT_RE.test(userAgent)
}

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** 'YYYY-MM-DD' moved by `days` calendar days. */
export function shiftDay(day: string, days: number): string {
  const m = DAY_RE.exec(day)
  if (!m) throw new Error(`not a day: ${day}`)
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days))
  return d.toISOString().slice(0, 10)
}

export interface StatsOptions {
  store: SqliteStatsStore
  /** Origins other than the server's own that may send counts (CORS_ORIGINS). */
  allowedOrigins?: readonly string[]
  now?: () => number
  /** How often pending counts are written. 0 turns the timer off (tests call flush()). Default 60 s. */
  flushMs?: number
  perIpPerHour?: number
  globalPerHour?: number
  maxNewKeysPerDay?: number
  maxDailyRowsPerDay?: number
  maxTotalKeys?: number
  maxPendingKeys?: number
  /** Beats kept in memory for "on the site now". Default DEFAULT_MAX_LIVE_BEATS. */
  maxLiveBeats?: number
  /**
   * Count requests whose user agent looks like a bot or a script (headless browsers, curl).
   * Only for local end-to-end runs; createApp never sets it in production. Default false.
   */
  allowBots?: boolean
  /** A failed write (never the counts themselves). Default: console.error. */
  logError?: (err: unknown) => void
  /** A storage cap reached (its name and the day only, once a day). Default: console.warn. */
  logWarn?: (msg: string) => void
}

const zero = (): IngestCounters => ({ batches: 0, events: 0, dropped: 0, limited: 0, optedOut: 0, rejected: 0 })

function statusOf(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const { status, statusCode } = err as { status?: unknown; statusCode?: unknown }
    if (typeof status === 'number') return status
    if (typeof statusCode === 'number') return statusCode
  }
  return 400
}

export function createStats(opts: StatsOptions): Stats {
  const { store } = opts
  const now = opts.now ?? Date.now
  const logError = opts.logError ?? ((err: unknown) => console.error('[tangent] stats write failed', err))
  const logWarn = opts.logWarn ?? ((msg: string) => console.warn(msg))
  const allowedOrigins = new Set(opts.allowedOrigins ?? [])
  const maxNewKeys = opts.maxNewKeysPerDay ?? DEFAULT_MAX_NEW_KEYS_PER_DAY
  const maxDailyRows = opts.maxDailyRowsPerDay ?? DEFAULT_MAX_DAILY_ROWS_PER_DAY
  const maxTotalKeys = opts.maxTotalKeys ?? DEFAULT_MAX_TOTAL_KEYS
  const maxPending = opts.maxPendingKeys ?? DEFAULT_MAX_PENDING_KEYS
  const maxLiveBeats = opts.maxLiveBeats ?? DEFAULT_MAX_LIVE_BEATS
  const allowBots = opts.allowBots === true

  const hasher = createIpHasher(now)
  const perIp = new RateLimiter({ limit: opts.perIpPerHour ?? DEFAULT_STATS_PER_IP_PER_HOUR, windowMs: HOUR_MS, maxKeys: LIMITER_MAX_KEYS, now })
  const everyone = new RateLimiter({ limit: opts.globalPerHour ?? DEFAULT_STATS_GLOBAL_PER_HOUR, windowMs: HOUR_MS, now })

  // ---- ingest counters (since start, and the last hour in one-minute slots) ----
  const sinceStart = zero()
  const hourSlots = Array.from({ length: HOUR_SLOTS }, () => ({ t: -1, c: zero() }))
  function bump(field: keyof IngestCounters, by = 1): void {
    if (by <= 0) return
    sinceStart[field] += by
    const m = Math.floor(now() / MINUTE_MS)
    const slot = hourSlots[m % HOUR_SLOTS]
    if (slot.t !== m) {
      slot.t = m
      slot.c = zero()
    }
    slot.c[field] += by
  }

  // ---- "on the site now": beats in memory only, with their time (ms), counted from startedAt ----
  const startedAt = now()
  /** the beats, oldest first; those before `head` are past every sample's window */
  const beats: { at: number; page: string }[] = []
  let head = 0
  /** Lets go of the beats no sample needs any more, and of the oldest past maxLiveBeats. */
  function forget(at: number): void {
    while (head < beats.length && (beats[head].at <= at - LIVE_KEEP_MS || beats.length - head > maxLiveBeats)) head++
    // the array itself is cut now and then, not on every beat
    if (head >= 1024 && head * 2 >= beats.length) {
      beats.splice(0, head)
      head = 0
    }
  }
  function beat(page: string): void {
    const at = now()
    beats.push({ at, page })
    forget(at)
  }
  /**
   * Beats in the 120 s up to `end` (ms): after end - 120 s, up to and at end. A tab whose beats
   * reach the server at least 120 s apart is in it once, and out only for the few ms its next beat
   * is late, so a late timer never makes it count twice. (One-second slots held 120 to 121 s, so a
   * tab whose next beat came a few ms late counted as 2 until the end of that second.) With
   * `byPage`, also adds them up by page kind.
   */
  function beatsUpTo(end: number, byPage?: Record<string, number>): number {
    let total = 0
    for (let i = head; i < beats.length; i++) {
      const { at, page } = beats[i]
      if (at <= end - LIVE_WINDOW_MS || at > end) continue
      total += 1
      if (byPage) byPage[page] = (byPage[page] ?? 0) + 1
    }
    return total
  }

  // ---- pending counts and the storage caps ----
  const pending = new Map<string, number>()
  /** the Eastern day the caps below are for; the database is read again when it changes */
  let capDay = ''
  /** stats_total rows first seen on capDay, at the day change */
  let capBase = 0
  /** stats_daily rows for capDay at the day change, and the ones this process added since */
  let dailyBase = 0
  let dailyNew = 0
  /** stats_total rows at the day change */
  let totalBase = 0
  /** (metric, key, bucket) first stored today by this process */
  const newToday = new Set<string>()
  /** caps already reported today */
  const warned = new Set<string>()
  function capReached(name: string): false {
    if (!warned.has(name)) {
      warned.add(name)
      logWarn(`[tangent] stats: the ${name} cap was reached for ${capDay}; new counts are dropped until the next day`)
    }
    return false
  }

  function flush(): void {
    if (pending.size === 0) return
    const rows: DayRow[] = []
    for (const [k, n] of pending) {
      const [day, metric, key, bucket] = k.split('\t')
      rows.push([day, metric, key, Number(bucket), n])
    }
    try {
      store.add(rows)
      pending.clear()
    } catch (err) {
      logError(err)
      // keep them for the next try, unless memory is the problem
      if (pending.size >= maxPending) pending.clear()
    }
  }

  /**
   * Adds to the pending counts; false when a storage cap refused it. `trusted` (the server's own
   * counts) skips the caps.
   */
  function addCount(day: string, metric: string, key: string, bucket: number, n: number, trusted = false): boolean {
    const k = `${day}\t${metric}\t${key}\t${bucket}`
    const cur = pending.get(k)
    if (cur !== undefined) {
      pending.set(k, cur + n)
      return true
    }
    if (day !== capDay) {
      capDay = day
      capBase = store.newKeysOn(day)
      dailyBase = store.rowsOn(day)
      dailyNew = 0
      totalBase = store.totalRows()
      newToday.clear()
      warned.clear()
    }
    const tk = `${metric}\t${key}\t${bucket}`
    const newKey = !newToday.has(tk) && !store.has(metric, key, bucket)
    // a key never stored has no daily row either
    const newRow = newKey || !store.hasDaily(day, metric, key, bucket)
    if (!trusted) {
      if (newKey && capBase + newToday.size >= maxNewKeys) return capReached('new-key')
      if (newKey && totalBase + newToday.size >= maxTotalKeys) return capReached('all-time key')
      if (newRow && dailyBase + dailyNew >= maxDailyRows) return capReached('daily row')
    }
    if (newKey) newToday.add(tk)
    if (newRow) dailyNew++
    if (pending.size >= maxPending) flush()
    pending.set(k, n)
    return true
  }

  const flushTimer = (opts.flushMs ?? DEFAULT_STATS_FLUSH_MS) > 0 ? setInterval(flush, opts.flushMs ?? DEFAULT_STATS_FLUSH_MS) : null
  flushTimer?.unref()

  const textBody = express.text({ type: () => true, limit: MAX_BODY_BYTES })

  function tooMany(res: Response, retryInMs: number): void {
    res.setHeader('Retry-After', String(Math.max(1, Math.ceil(retryInMs / 1000))))
    sendError(res, 429, 'rate_limited')
  }

  function accept(req: Request, res: Response): void {
    const body: unknown = req.body
    let raw: unknown
    try {
      raw = typeof body === 'string' ? (JSON.parse(body) as unknown) : undefined
    } catch {
      raw = undefined
    }
    const batch = raw === undefined ? null : parseBatch(raw)
    if (!batch) {
      bump('rejected')
      return sendError(res, 400, 'invalid_body')
    }
    bump('batches')
    const day = torontoDay(now())
    let accepted = 0
    let dropped = batch.dropped
    // a tab sends one beat at a time (src/lib/stats/runtime.ts flushes right after it): one per request
    let beaten = false
    for (const [metric, key, bucket, n = 1] of batch.ok) {
      if (metricSpec(metric)?.kind === 'live') {
        if (beaten) {
          dropped++
          continue
        }
        beaten = true
        beat(key)
        accepted++
      } else if (addCount(day, metric, key, bucket, n)) {
        accepted++
      } else {
        dropped++
      }
    }
    bump('events', accepted)
    bump('dropped', dropped)
    res.status(204).end()
  }

  const router = express.Router()
  router.all('/', (req, res) => {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return sendError(res, 405, 'method_not_allowed')
    }
    if (req.get('sec-fetch-site') === 'cross-site') {
      bump('rejected')
      return sendError(res, 403, 'cross_site_request')
    }
    const origin = req.get('origin')
    if (origin === undefined || (!allowedOrigins.has(origin) && origin !== requestOrigin(req))) {
      bump('rejected')
      return sendError(res, 403, 'cross_site_request')
    }
    if (req.get('sec-gpc') === '1' || req.get('dnt') === '1') {
      bump('optedOut')
      res.status(204).end()
      return
    }
    if (!allowBots && looksLikeBot(req.get('user-agent'))) {
      bump('rejected')
      res.status(204).end()
      return
    }
    const keys = hasher.keys(clientIp(req))
    const perIpWait = ipLockout(perIp, keys)
    if (perIpWait !== undefined) {
      bump('limited')
      return tooMany(res, perIpWait)
    }
    if (everyone.isLimited('all')) {
      bump('limited')
      return tooMany(res, everyone.resetIn('all'))
    }
    perIp.hit(keys.current)
    everyone.hit('all')

    const mediaType = (req.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase()
    if (mediaType !== 'text/plain' && mediaType !== 'application/json') {
      bump('rejected')
      return sendError(res, 415, 'unsupported_media_type')
    }
    textBody(req, res, (err?: unknown) => {
      if (err) {
        bump('rejected')
        const status = statusOf(err)
        if (status === 413) return sendError(res, 413, 'payload_too_large')
        if (status === 415) return sendError(res, 415, 'unsupported_media_type')
        return sendError(res, 400, 'invalid_body')
      }
      accept(req, res)
    })
  })

  return {
    router,
    count(metric, key = '', bucket = 0, n = 1) {
      try {
        const spec = metricSpec(metric)
        if (!spec || !isServerMetric(metric) || !keyOk(spec.key, key) || !bucketOk(spec, bucket)) return
        if (!Number.isSafeInteger(n) || n < 1 || n > spec.nMax) return
        addCount(torontoDay(now()), metric, key, bucket, n, true)
      } catch {
        // counting must never break a sign-in
      }
    },
    /**
     * onlineNow and byPage: beats in the last 120 s, the tabs open now (how often each counts:
     * beatsUpTo). perMinute: the same measure taken 14, 13 ... 1 minutes ago and now (its last value
     * is onlineNow), oldest first, so each bar is the tabs open at that minute, not the beats that
     * happened to land in it.
     * startedAt: when this instance began counting beats, so the admin can tell a strip that
     * starts before it (zeros that only mean nothing was counted yet) from a quiet one.
     */
    live(): LiveReport {
      const at = now()
      forget(at)
      const byPage: Record<string, number> = {}
      const onlineNow = beatsUpTo(at, byPage)
      const perMinute: number[] = []
      for (let k = LIVE_STRIP - 1; k >= 1; k--) perMinute.push(beatsUpTo(at - k * MINUTE_MS))
      perMinute.push(onlineNow)
      return { at, windowSec: 120, onlineNow, byPage, perMinute, startedAt }
    },
    ingest() {
      const m = Math.floor(now() / MINUTE_MS)
      const lastHour = zero()
      for (const slot of hourSlots) {
        if (slot.t <= m - HOUR_SLOTS || slot.t > m) continue
        for (const field of Object.keys(lastHour) as (keyof IngestCounters)[]) lastHour[field] += slot.c[field]
      }
      return { sinceStart: { ...sinceStart }, lastHour }
    },
    flush,
    daily(at) {
      try {
        store.purgeBefore(shiftDay(torontoDay(at), -RETENTION_DAYS))
      } catch (err) {
        logError(err)
      }
    },
    dispose() {
      if (flushTimer) clearInterval(flushTimer)
      perIp.dispose()
      everyone.dispose()
    },
  }
}
