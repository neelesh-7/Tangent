/**
 * POST /api/stats (stats.ts) and its storage (statsStore.ts): the checks in order, the rate limits,
 * the new-key cap, flushing, the Eastern day, the purge, beats kept in memory only, and (through
 * createApp) the mounting: before the CSRF guard and the session, so a text/plain body is accepted
 * and a session cookie is never read or slid.
 */
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import express from 'express'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { MAX_EVENTS, type StatsTuple } from '../src/lib/stats/contract.ts'
import { openDb, type Db } from './db.ts'
import { createApp, type TangentApp } from './index.ts'
import { DEFAULT_MAX_LIVE_BEATS, createStats, looksLikeBot, shiftDay, type StatsOptions } from './stats.ts'
import { createStatsStore, type SqliteStatsStore } from './statsStore.ts'
import type { Stats } from './statsTypes.ts'

const tmpRoot = mkdtempSync(join(tmpdir(), 'tangent-stats-test-'))
let counter = 0

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
const LESSON = 'mcv4u.u1.power-rule'

interface Harness {
  base: string
  stats: Stats
  store: SqliteStatsStore
  db: Db
  setNow(ms: number): void
  close(): Promise<void>
}

const running: { close(): Promise<void> }[] = []

/** createStats on its own Express app and database, with a clock the test moves. */
async function start(opts: Partial<Omit<StatsOptions, 'store' | 'now'>> = {}, startAt = Date.parse('2026-11-17T15:00:00Z')): Promise<Harness> {
  const dir = join(tmpRoot, `stats-${++counter}`)
  mkdirSync(dir, { recursive: true })
  const db = openDb(join(dir, 'tangent.db'))
  const store = createStatsStore(db)
  let clock = startAt
  const stats = createStats({ store, now: () => clock, flushMs: 0, ...opts })
  const app = express()
  app.set('trust proxy', true)
  app.use('/api/stats', stats.router)
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const { port } = server.address() as AddressInfo
  const h: Harness = {
    base: `http://127.0.0.1:${port}`,
    stats,
    store,
    db,
    setNow(ms) {
      clock = ms
    },
    async close() {
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
      stats.dispose()
      db.close()
    },
  }
  running.push(h)
  return h
}

afterEach(async () => {
  for (const h of running.splice(0)) await h.close()
})

afterAll(() => {
  rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

interface PostInit {
  headers?: Record<string, string>
  /** the raw body (default: the batch as JSON) */
  raw?: string | Blob
  type?: string | null
  origin?: string | null
}

function post(base: string, events: unknown[], init: PostInit = {}) {
  const headers: Record<string, string> = { 'User-Agent': UA }
  if (init.type !== null) headers['Content-Type'] = init.type ?? 'text/plain;charset=UTF-8'
  if (init.origin !== null) headers.Origin = init.origin ?? base
  return fetch(`${base}/api/stats`, {
    method: 'POST',
    headers: { ...headers, ...init.headers },
    body: init.raw ?? JSON.stringify({ v: 1, e: events }),
  })
}

const page = (kind = 'lesson', n = 1): StatsTuple => ['page', kind, 0, n]

/** stats_daily as [day, metric, key, bucket, n], sorted. */
function dailyRows(db: Db | DatabaseSync): [string, string, string, number, number][] {
  const sqlite = 'sqlite' in db ? db.sqlite : db
  return sqlite
    .prepare('SELECT day, metric, key, bucket, n FROM stats_daily ORDER BY day, metric, key, bucket')
    .all()
    .map((r) => [String(r.day), String(r.metric), String(r.key), Number(r.bucket), Number(r.n)])
}

describe('looksLikeBot and shiftDay', () => {
  it('treats crawlers, scripts and a missing user agent as bots, and browsers as people', () => {
    expect(looksLikeBot(undefined)).toBe(true)
    expect(looksLikeBot('')).toBe(true)
    expect(looksLikeBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true)
    expect(looksLikeBot('curl/8.4.0')).toBe(true)
    expect(looksLikeBot('Mozilla/5.0 (Windows NT 10.0) HeadlessChrome/120.0')).toBe(true)
    expect(looksLikeBot(UA)).toBe(false)
    expect(looksLikeBot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1')).toBe(false)
  })

  it('moves days across months, years and leap days', () => {
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29')
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDay('2026-11-17', -400)).toBe('2025-10-13')
  })
})

describe('POST /api/stats: what gets in', () => {
  it('accepts text/plain and JSON bodies with 204 and stores them on flush', async () => {
    const h = await start()
    const a = await post(h.base, [page('lesson'), ['lesson.view', LESSON, 0, 2]])
    expect(a.status).toBe(204)
    expect(await a.text()).toBe('')
    const b = await post(h.base, [page('lesson')], { type: 'application/json' })
    expect(b.status).toBe(204)

    expect(dailyRows(h.db)).toEqual([]) // nothing written before the flush
    h.stats.flush()
    expect(dailyRows(h.db)).toEqual([
      ['2026-11-17', 'lesson.view', LESSON, 0, 2],
      ['2026-11-17', 'page', 'lesson', 0, 2],
    ])
    expect(h.store.totals()).toEqual([
      ['lesson.view', LESSON, 0, 2],
      ['page', 'lesson', 0, 2],
    ])
    expect(h.stats.ingest().sinceStart).toMatchObject({ batches: 2, events: 3, dropped: 0, rejected: 0 })
  })

  it('refuses a form body or no content type with 415', async () => {
    const h = await start()
    const form = await post(h.base, [], { type: 'application/x-www-form-urlencoded', raw: 'v=1' })
    expect(form.status).toBe(415)
    expect(await form.json()).toEqual({ error: 'unsupported_media_type' })
    const none = await post(h.base, [page()], { type: null, raw: new Blob([JSON.stringify({ v: 1, e: [page()] })]) })
    expect(none.status).toBe(415)
    h.stats.flush()
    expect(dailyRows(h.db)).toEqual([])
  })

  it('refuses cross-site requests and a missing or unlisted Origin with 403', async () => {
    const h = await start({ allowedOrigins: ['https://site.example'] })
    const cross = await post(h.base, [page()], { headers: { 'Sec-Fetch-Site': 'cross-site' } })
    expect(cross.status).toBe(403)
    expect(await cross.json()).toEqual({ error: 'cross_site_request' })
    expect((await post(h.base, [page()], { origin: null })).status).toBe(403)
    expect((await post(h.base, [page()], { origin: 'https://elsewhere.example' })).status).toBe(403)
    // a listed origin (the static site) and the server's own are fine; same-site is not cross-site
    expect((await post(h.base, [page()], { origin: 'https://site.example', headers: { 'Sec-Fetch-Site': 'same-site' } })).status).toBe(204)
    expect((await post(h.base, [page()])).status).toBe(204)
    h.stats.flush()
    expect(dailyRows(h.db)).toEqual([['2026-11-17', 'page', 'lesson', 0, 2]])
    expect(h.stats.ingest().sinceStart.rejected).toBe(3)
  })

  it('answers 405 to anything but POST', async () => {
    const h = await start()
    const res = await fetch(`${h.base}/api/stats`)
    expect(res.status).toBe(405)
    expect(res.headers.get('allow')).toBe('POST')
  })

  it('drops GPC, DNT and bots with 204 and stores nothing', async () => {
    const h = await start()
    expect((await post(h.base, [page()], { headers: { 'Sec-GPC': '1' } })).status).toBe(204)
    expect((await post(h.base, [page()], { headers: { DNT: '1' } })).status).toBe(204)
    expect((await post(h.base, [page()], { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; bingbot/2.0)' } })).status).toBe(204)
    // GPC is answered before the body is read: even a broken one gets 204
    expect((await post(h.base, [], { headers: { 'Sec-GPC': '1' }, raw: '{not json' })).status).toBe(204)
    h.stats.flush()
    expect(dailyRows(h.db)).toEqual([])
    expect(h.stats.ingest().sinceStart).toMatchObject({ optedOut: 3, rejected: 1, batches: 0, events: 0 })
  })

  it('answers 400 to bodies that are not a batch and 413 to bodies over 8 KB', async () => {
    const h = await start()
    for (const raw of ['{not json', '[]', '"x"', JSON.stringify({ v: 2, e: [] }), JSON.stringify({ v: 1 })]) {
      const res = await post(h.base, [], { raw })
      expect(res.status, raw).toBe(400)
      expect(await res.json()).toEqual({ error: 'invalid_body' })
    }
    const tooMany = Array.from({ length: MAX_EVENTS + 1 }, () => page())
    expect((await post(h.base, tooMany)).status).toBe(400)
    const big = await post(h.base, [], { raw: JSON.stringify({ v: 1, e: [], pad: 'x'.repeat(9000) }) })
    expect(big.status).toBe(413)
    expect(await big.json()).toEqual({ error: 'payload_too_large' })
    h.stats.flush()
    expect(dailyRows(h.db)).toEqual([])
  })

  it('drops server-only metrics, unknown metrics and bad tuples but keeps the rest', async () => {
    const h = await start()
    const res = await post(h.base, [
      ['auth.signup', '', 0, 1],
      ['auth.login', '', 0],
      ['nope', '', 0],
      ['page', 'no-such-page', 0],
      ['lesson.view', 'Not An Id', 0],
      ['page', 'home', 0, 51],
      page('home'),
    ])
    expect(res.status).toBe(204)
    h.stats.flush()
    expect(dailyRows(h.db)).toEqual([['2026-11-17', 'page', 'home', 0, 1]])
    expect(h.stats.ingest().sinceStart).toMatchObject({ events: 1, dropped: 6 })
  })

  it('counts headless browsers and scripts only when allowBots is set (local end-to-end runs)', async () => {
    const h = await start({ allowBots: true })
    const headless = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/130.0 Safari/537.36' }
    expect((await post(h.base, [page('home')], { headers: headless })).status).toBe(204)
    expect((await post(h.base, [page('home')], { headers: { 'User-Agent': 'curl/8.4.0' } })).status).toBe(204)
    // GPC and DNT still win
    expect((await post(h.base, [page('home')], { headers: { ...headless, 'Sec-GPC': '1' } })).status).toBe(204)
    h.stats.flush()
    expect(dailyRows(h.db)).toEqual([['2026-11-17', 'page', 'home', 0, 2]])
    expect(h.stats.ingest().sinceStart).toMatchObject({ optedOut: 1, rejected: 0 })
  })

  it('ignores a session cookie entirely (the router never reads cookies)', async () => {
    const h = await start()
    const res = await post(h.base, [page()], { headers: { Cookie: 'tg_session=' + 'a'.repeat(43) } })
    expect(res.status).toBe(204)
    expect(res.headers.getSetCookie()).toEqual([])
  })
})

describe('rate limits', () => {
  it('limits each IP per hour with 429 and Retry-After, and lets it back in after the hour', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const h = await start({ perIpPerHour: 2 }, t0)
    const ip = { 'X-Forwarded-For': '203.0.113.7' }
    expect((await post(h.base, [page()], { headers: ip })).status).toBe(204)
    expect((await post(h.base, [page()], { headers: ip })).status).toBe(204)
    const limited = await post(h.base, [page()], { headers: ip })
    expect(limited.status).toBe(429)
    expect(await limited.json()).toEqual({ error: 'rate_limited' })
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0)
    // another IP is not affected
    expect((await post(h.base, [page()], { headers: { 'X-Forwarded-For': '203.0.113.8' } })).status).toBe(204)
    h.setNow(t0 + 61 * 60 * 1000)
    expect((await post(h.base, [page()], { headers: ip })).status).toBe(204)
    expect(h.stats.ingest().sinceStart.limited).toBe(1)
  })

  it('counts an IP’s batches from before 00:00 UTC, when its key changes, until their hour ends', async () => {
    const h = await start({ perIpPerHour: 2 }, Date.parse('2026-11-17T23:30:00Z'))
    const ip = { 'X-Forwarded-For': '203.0.113.9' }
    expect((await post(h.base, [page()], { headers: ip })).status).toBe(204)
    h.setNow(Date.parse('2026-11-18T00:10:00Z'))
    expect((await post(h.base, [page()], { headers: ip })).status).toBe(204)
    h.setNow(Date.parse('2026-11-18T00:20:00Z'))
    const limited = await post(h.base, [page()], { headers: ip })
    expect(limited.status).toBe(429)
    // the batch from 23:30 counts until 00:30, and then the IP is under the limit again
    expect(limited.headers.get('retry-after')).toBe('600')
    h.setNow(Date.parse('2026-11-18T00:30:00Z'))
    expect((await post(h.base, [page()], { headers: ip })).status).toBe(204)
    expect(h.stats.ingest().sinceStart.limited).toBe(1)
  })

  it('limits everyone together per hour', async () => {
    const h = await start({ globalPerHour: 3 })
    for (let i = 1; i <= 3; i++) expect((await post(h.base, [page()], { headers: { 'X-Forwarded-For': `198.51.100.${i}` } })).status).toBe(204)
    const res = await post(h.base, [page()], { headers: { 'X-Forwarded-For': '198.51.100.9' } })
    expect(res.status).toBe(429)
    expect(res.headers.get('retry-after')).not.toBeNull()
  })
})

describe('aggregation and storage', () => {
  it('caps the (metric, key, bucket) first seen in a day, and still counts the known ones', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const h = await start({ maxNewKeysPerDay: 3 }, t0)
    const lessons = ['mcv4u.u1.a', 'mcv4u.u1.b', 'mcv4u.u1.c', 'mcv4u.u1.d', 'mcv4u.u1.e']
    await post(h.base, lessons.map((id): StatsTuple => ['lesson.view', id, 0, 1]))
    h.stats.flush()
    expect(h.store.totals().map(([, key]) => key)).toEqual(['mcv4u.u1.a', 'mcv4u.u1.b', 'mcv4u.u1.c'])
    expect(h.stats.ingest().sinceStart.dropped).toBe(2)

    // the cap holds after a flush (keys already stored today count) and known keys keep counting
    await post(h.base, [['lesson.view', 'mcv4u.u1.a', 0, 4], ['lesson.view', 'mcv4u.u1.f', 0, 1]])
    h.stats.flush()
    expect(h.store.totals()).toEqual([
      ['lesson.view', 'mcv4u.u1.a', 0, 5],
      ['lesson.view', 'mcv4u.u1.b', 0, 1],
      ['lesson.view', 'mcv4u.u1.c', 0, 1],
    ])
    expect(h.store.newKeysOn('2026-11-17')).toBe(3)

    // a new Eastern day has a fresh allowance
    h.setNow(t0 + 24 * 60 * 60 * 1000)
    await post(h.base, [['lesson.view', 'mcv4u.u1.f', 0, 1]])
    h.stats.flush()
    expect(h.store.totals().map(([, key]) => key)).toContain('mcv4u.u1.f')
  })

  it('caps the new stats_daily rows per day, so junk keys that got in once can’t add a row every day', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const warnings: string[] = []
    const h = await start({ maxDailyRowsPerDay: 2, logWarn: (m) => warnings.push(m) }, t0)
    const view = (id: string, n = 1): StatsTuple => ['lesson.view', `mcv4u.u1.${id}`, 0, n]
    await post(h.base, [view('a'), view('b'), view('c')])
    h.stats.flush()
    expect(dailyRows(h.db).map(([, , key]) => key)).toEqual(['mcv4u.u1.a', 'mcv4u.u1.b'])
    expect(h.stats.ingest().sinceStart.dropped).toBe(1)
    // rows already there today keep counting, before and after a flush
    await post(h.base, [view('a', 3)])
    h.stats.flush()
    expect(dailyRows(h.db)[0]).toEqual(['2026-11-17', 'lesson.view', 'mcv4u.u1.a', 0, 4])
    // the server's own counts are never refused
    h.stats.count('auth.login')
    h.stats.flush()
    expect(h.store.totals().map(([m]) => m)).toContain('auth.login')
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain('daily row')
    expect(warnings[0]).not.toContain('mcv4u')

    // the next day: known keys too need a new row, so they share the day's allowance
    h.setNow(t0 + 24 * 60 * 60 * 1000)
    await post(h.base, [view('a'), view('b'), view('c')])
    h.stats.flush()
    expect(dailyRows(h.db).filter(([day]) => day === '2026-11-18').map(([, , key]) => key)).toEqual(['mcv4u.u1.a', 'mcv4u.u1.b'])

    // a restart reads the rows already written today
    const again = createStats({ store: h.store, now: () => t0 + 24 * 60 * 60 * 1000, flushMs: 0, maxDailyRowsPerDay: 2, logWarn: () => {} })
    try {
      const app = express()
      app.use('/api/stats', again.router)
      const server = await new Promise<Server>((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s))
      })
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
      await post(base, [view('a'), view('d')])
      again.flush()
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
      expect(dailyRows(h.db).filter(([day]) => day === '2026-11-18').map(([, , key, , n]) => [key, n])).toEqual([
        ['mcv4u.u1.a', 2],
        ['mcv4u.u1.b', 1],
      ])
    } finally {
      again.dispose()
    }
  })

  it('caps the stats_total rows ever stored', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const warnings: string[] = []
    const h = await start({ maxTotalKeys: 3, logWarn: (m) => warnings.push(m) }, t0)
    const view = (id: string): StatsTuple => ['lesson.view', `mcv4u.u1.${id}`, 0, 1]
    await post(h.base, [view('a'), view('b')])
    h.stats.flush()
    // a later day: room for one more key, ever; known keys still count
    h.setNow(t0 + 24 * 60 * 60 * 1000)
    await post(h.base, [view('c'), view('d'), view('a')])
    h.stats.flush()
    h.setNow(t0 + 2 * 24 * 60 * 60 * 1000)
    await post(h.base, [view('e'), view('b')])
    h.stats.flush()
    expect(h.store.totals()).toEqual([
      ['lesson.view', 'mcv4u.u1.a', 0, 2],
      ['lesson.view', 'mcv4u.u1.b', 0, 2],
      ['lesson.view', 'mcv4u.u1.c', 0, 1],
    ])
    expect(h.stats.ingest().sinceStart.dropped).toBe(2)
    expect(warnings.map((w) => w.includes('all-time key'))).toEqual([true, true])
  })

  it('adds up across flushes and days in stats_daily and stats_total', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const h = await start({}, t0)
    await post(h.base, [page('home'), ['video.reach', LESSON, 50, 1]])
    h.stats.flush()
    await post(h.base, [page('home', 3)])
    h.setNow(t0 + 24 * 60 * 60 * 1000)
    await post(h.base, [page('home')])
    h.stats.flush()
    expect(dailyRows(h.db)).toEqual([
      ['2026-11-17', 'page', 'home', 0, 4],
      ['2026-11-17', 'video.reach', LESSON, 50, 1],
      ['2026-11-18', 'page', 'home', 0, 1],
    ])
    const totals = h.db.sqlite.prepare('SELECT metric, key, bucket, n, first_day, last_day FROM stats_total ORDER BY metric').all()
    expect(totals.map((r) => ({ ...r }))).toEqual([
      { metric: 'page', key: 'home', bucket: 0, n: 5, first_day: '2026-11-17', last_day: '2026-11-18' },
      { metric: 'video.reach', key: LESSON, bucket: 50, n: 1, first_day: '2026-11-17', last_day: '2026-11-17' },
    ])
    expect(h.store.firstDay()).toBe('2026-11-17')
    expect(h.store.range('2026-11-18', '2026-11-18')).toEqual([['page', 'home', 0, 1]])
    expect(h.store.range('2026-11-01', '2026-11-30')).toEqual([
      ['page', 'home', 0, 5],
      ['video.reach', LESSON, 50, 1],
    ])
    expect(h.store.series('2026-11-17', '2026-11-18', ['page'])).toEqual([
      ['2026-11-17', 'page', 0, 4],
      ['2026-11-18', 'page', 0, 1],
    ])
    expect(h.store.keySeries('video.reach', LESSON, '2026-11-01', '2026-11-30')).toEqual([['2026-11-17', 50, 1]])
    expect(h.store.rowCount()).toBe(3)
  })

  it('files counts under the Eastern-time day, daylight saving included', async () => {
    // Daylight time ends on 2026-11-01 at 2:00 (06:00 UTC); before that Eastern is UTC-4, after it UTC-5
    const h = await start({}, Date.parse('2026-10-31T03:30:00Z')) // 23:30 on Oct 30 (UTC-4)
    await post(h.base, [page('home')])
    h.setNow(Date.parse('2026-11-01T05:30:00Z')) // 01:30 on Nov 1, still UTC-4
    await post(h.base, [page('units')])
    h.setNow(Date.parse('2026-11-02T04:30:00Z')) // 23:30 on Nov 1 (UTC-5); UTC-4 would make it Nov 2
    await post(h.base, [page('unit')])
    h.setNow(Date.parse('2026-11-02T05:30:00Z')) // 00:30 on Nov 2
    await post(h.base, [page('lesson')])
    h.stats.flush()
    expect(dailyRows(h.db).map(([day, , key]) => [day, key])).toEqual([
      ['2026-10-30', 'home'],
      ['2026-11-01', 'unit'],
      ['2026-11-01', 'units'],
      ['2026-11-02', 'lesson'],
    ])
  })

  it('purges daily rows older than 400 days and keeps the running totals', async () => {
    const now = Date.parse('2026-11-17T15:00:00Z')
    const h = await start({}, now)
    h.store.add([
      [shiftDay('2026-11-17', -401), 'page', 'home', 0, 7],
      [shiftDay('2026-11-17', -400), 'page', 'home', 0, 2],
      [shiftDay('2026-11-17', -1), 'page', 'home', 0, 1],
    ])
    h.stats.daily(now)
    expect(dailyRows(h.db).map(([day]) => day)).toEqual([shiftDay('2026-11-17', -400), '2026-11-16'])
    expect(h.store.totals()).toEqual([['page', 'home', 0, 10]])
    expect(h.store.firstDay()).toBe(shiftDay('2026-11-17', -401))
  })

  it('writes when the in-memory map is full', async () => {
    const h = await start({ maxPendingKeys: 2 })
    await post(h.base, [page('home'), page('units')])
    expect(dailyRows(h.db)).toEqual([])
    await post(h.base, [page('unit')])
    expect(dailyRows(h.db).map(([, , key]) => key)).toEqual(['home', 'units'])
  })

  it('counts server-side events (sign-ups and sign-ins) through count()', async () => {
    const h = await start()
    h.stats.count('auth.signup')
    h.stats.count('auth.login')
    h.stats.count('auth.login')
    // not a server metric, or a bad key or bucket: ignored, never thrown
    h.stats.count('page' as 'auth.login')
    h.stats.count('auth.login', 'someone')
    h.stats.count('auth.login', '', 3)
    h.stats.flush()
    expect(h.store.totals()).toEqual([
      ['auth.login', '', 0, 2],
      ['auth.signup', '', 0, 1],
    ])
  })
})

describe('beats ("on the site now")', () => {
  it('keeps beats in memory only, by page, for the last 2 minutes, with a 15-minute strip of tabs open', async () => {
    const t0 = Date.parse('2026-11-17T15:00:05Z')
    const h = await start({}, t0)
    await post(h.base, [['beat', 'lesson', 0], page('lesson')])
    await post(h.base, [['beat', 'lesson', 0]])
    await post(h.base, [['beat', 'home', 0]])
    let live = h.stats.live()
    expect(live).toMatchObject({ at: t0, windowSec: 120, onlineNow: 3, byPage: { lesson: 2, home: 1 } })
    expect(live.perMinute).toHaveLength(15)
    expect(live.perMinute.at(-1)).toBe(3)

    h.setNow(t0 + 90_000)
    await post(h.base, [['beat', 'practice', 0]])
    live = h.stats.live()
    expect(live.onlineNow).toBe(4)
    // each value is the tabs open at that minute (the beats in the 2 minutes up to it); the last is now
    expect(live.perMinute.slice(-3)).toEqual([0, 3, 4])
    expect(live.perMinute.at(-1)).toBe(live.onlineNow)

    h.setNow(t0 + 150_000) // the first three are now older than 2 minutes
    live = h.stats.live()
    expect(live.onlineNow).toBe(1)
    expect(live.byPage).toEqual({ practice: 1 })
    expect(live.perMinute.slice(-4)).toEqual([0, 3, 4, 1])

    h.setNow(t0 + 20 * 60_000)
    expect(h.stats.live()).toMatchObject({ onlineNow: 0, byPage: {} })
    expect(h.stats.live().perMinute.every((n) => n === 0)).toBe(true)

    h.stats.flush()
    expect(dailyRows(h.db).map(([, metric]) => metric)).toEqual(['page'])
    expect(h.store.totals().some(([metric]) => metric === 'beat')).toBe(false)
  })

  it('says when it started counting beats, on the same clock as `at`, and nothing else changes', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const h = await start({}, t0)
    expect(h.stats.live()).toMatchObject({ at: t0, startedAt: t0 })
    h.setNow(t0 + 5 * 60_000)
    await post(h.base, [['beat', 'lesson', 0]])
    const live = h.stats.live()
    expect(live).toMatchObject({ at: t0 + 5 * 60_000, startedAt: t0, onlineNow: 1 })
    expect(Object.keys(live).sort()).toEqual(['at', 'byPage', 'onlineNow', 'perMinute', 'startedAt', 'windowSec'])
    // the strip's first value (14 minutes ago, counting the 2 minutes before) is from before the start
    expect(t0).toBeGreaterThan(live.at - 14 * 60_000 - live.windowSec * 1000)
  })

  it('counts a tab once when its next beat comes a few ms late (not twice), and out only until it arrives', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00.400Z')
    const h = await start({}, t0)
    const onlineAt = (ms: number) => {
      h.setNow(ms)
      return h.stats.live().onlineNow
    }
    await post(h.base, [['beat', 'lesson', 0]])
    expect(onlineAt(t0 + 119_999)).toBe(1)
    // 2 minutes on, its next beat comes 3 ms late (the timer), in the same second-of-minute as the
    // first: one-second slots held both until that second ended, so the tab read as 2 (checks of Dec 6)
    expect(onlineAt(t0 + 120_000)).toBe(0)
    h.setNow(t0 + 120_003)
    await post(h.base, [['beat', 'lesson', 0]])
    expect(h.stats.live()).toMatchObject({ onlineNow: 1, byPage: { lesson: 1 } })
    for (const ms of [1, 100, 596, 597, 600, 999, 1_000, 60_000, 119_999]) expect(onlineAt(t0 + 120_003 + ms), `+${ms} ms`).toBe(1)
    // and the strip: its third beat, 3 ms late again. Each bar holds one beat, the bar 2 minutes back
    // (the 2 minutes up to t0 + 120.006 s) the second beat only
    h.setNow(t0 + 240_006)
    await post(h.base, [['beat', 'lesson', 0]])
    const live = h.stats.live()
    expect(live.onlineNow).toBe(1)
    expect(live.perMinute).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1])
    // a tab that stopped beating is gone 2 minutes after its last beat
    expect(onlineAt(t0 + 240_006 + 119_999)).toBe(1)
    expect(onlineAt(t0 + 240_006 + 120_000)).toBe(0)
  })

  it('times a beat when it arrives: two of one tab under 120 s apart count 2 only for the shortfall', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const h = await start({}, t0)
    const onlineAt = (ms: number) => {
      h.setNow(ms)
      return h.stats.live().onlineNow
    }
    await post(h.base, [['beat', 'lesson', 0]])
    // the first request was 800 ms slower than the second, so they arrive 119.2 s apart
    h.setNow(t0 + 119_200)
    await post(h.base, [['beat', 'lesson', 0]])
    expect(h.stats.live().onlineNow).toBe(2)
    expect(onlineAt(t0 + 119_999)).toBe(2)
    expect(onlineAt(t0 + 120_000)).toBe(1)
  })

  it('keeps each beat exactly as long as the oldest bar of the strip needs it', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const h = await start({}, t0)
    await post(h.base, [['beat', 'lesson', 0]])
    // the oldest bar is the 2 minutes up to 14 minutes ago: the beat is in it until 14 min + 120 s
    h.setNow(t0 + 14 * 60_000 + 119_999)
    let live = h.stats.live()
    expect(live.perMinute[0]).toBe(1)
    expect(live.perMinute.slice(1).every((n) => n === 0)).toBe(true)
    h.setNow(t0 + 14 * 60_000 + 120_000)
    live = h.stats.live()
    expect(live.perMinute[0]).toBe(0)
    expect(live.perMinute.every((n) => n === 0)).toBe(true)
    expect(live).toMatchObject({ onlineNow: 0, byPage: {} })
  })

  it('keeps a bounded number of beats in memory, the oldest let go first', async () => {
    expect(DEFAULT_MAX_LIVE_BEATS).toBe(100_000)
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const h = await start({ maxLiveBeats: 2 }, t0)
    for (const [i, kind] of ['lesson', 'home', 'unit'].entries()) {
      h.setNow(t0 + i)
      await post(h.base, [['beat', kind, 0]])
    }
    expect(h.stats.live()).toMatchObject({ onlineNow: 2, byPage: { home: 1, unit: 1 } })
  })

  it('takes at most one beat per request', async () => {
    const h = await start()
    const res = await post(h.base, [['beat', 'lesson', 0], ['beat', 'home', 0], ['beat', 'unit', 0], page('home')])
    expect(res.status).toBe(204)
    expect(h.stats.live()).toMatchObject({ onlineNow: 1, byPage: { lesson: 1 } })
    expect(h.stats.ingest().sinceStart).toMatchObject({ events: 2, dropped: 2 })
  })

  it('reports the last hour of ingest separately from the total since start', async () => {
    const t0 = Date.parse('2026-11-17T15:00:00Z')
    const h = await start({}, t0)
    await post(h.base, [page()])
    h.setNow(t0 + 2 * 60 * 60 * 1000)
    await post(h.base, [page(), page('home')])
    const { sinceStart, lastHour } = h.stats.ingest()
    expect(sinceStart).toMatchObject({ batches: 2, events: 3 })
    expect(lastHour).toMatchObject({ batches: 1, events: 2 })
  })
})

describe('mounted in the app (index.ts)', () => {
  const apps: TangentApp[] = []
  const servers: Server[] = []

  async function startApp(name: string, extra: Record<string, unknown> = {}) {
    const dir = join(tmpRoot, `app-${name}`)
    mkdirSync(dir, { recursive: true })
    const dbPath = join(dir, 'tangent.db')
    const app = createApp({
      dbPath,
      mediaDir: join(dir, 'media'),
      distDir: join(dir, 'dist'),
      uploadDir: join(dir, 'uploads'),
      prod: false,
      corsOrigins: ['https://site.example'],
      serveSpa: false,
      trustProxy: false,
      adminUsernames: [],
      logError: () => {},
      logWarn: () => {},
      logInfo: () => {},
      ...extra,
    })
    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s))
    })
    apps.push(app)
    servers.push(server)
    const { port } = server.address() as AddressInfo
    return { base: `http://127.0.0.1:${port}`, app, server, dbPath }
  }

  async function stopApp(a: { app: TangentApp; server: Server }) {
    a.server.closeAllConnections()
    await new Promise<void>((resolve) => a.server.close(() => resolve()))
    a.app.shutdown()
  }

  afterEach(async () => {
    for (let i = 0; i < apps.length; i++) await stopApp({ app: apps[i], server: servers[i] })
    apps.length = 0
    servers.length = 0
  })

  it('takes text/plain before the CSRF guard, with CORS for the listed site, and writes on shutdown', async () => {
    const a = await startApp('mount')
    const res = await post(a.base, [page('home'), ['beat', 'home', 0]], { origin: 'https://site.example' })
    expect(res.status).toBe(204)
    expect(res.headers.get('access-control-allow-origin')).toBe('https://site.example')
    expect(res.headers.get('cache-control')).toBe('no-store')
    // the CSRF guard still refuses text/plain everywhere else
    const other = await fetch(`${a.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' })
    expect(other.status).toBe(415)

    await stopApp(a)
    apps.length = 0
    servers.length = 0
    const db = new DatabaseSync(a.dbPath)
    try {
      expect(dailyRows(db).map(([, metric, key, , n]) => [metric, key, n])).toEqual([['page', 'home', 1]])
    } finally {
      db.close()
    }
  })

  it('never reads or slides a session cookie', async () => {
    const a = await startApp('cookie')
    const signup = await fetch(`${a.base}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'learner1', password: 'secret123' }),
    })
    expect(signup.status).toBe(201)
    const cookie = (signup.headers.getSetCookie().find((c) => c.startsWith('tg_session=')) ?? '').split(';')[0]
    expect(cookie).not.toBe('')

    // a session close to expiry: any request that reads it slides it and re-sends the cookie
    const side = new DatabaseSync(a.dbPath)
    const soon = Date.now() + 60 * 60 * 1000
    side.prepare('UPDATE sessions SET expires_at = ?').run(soon)
    const expiry = () => Number(side.prepare('SELECT expires_at AS e FROM sessions').get()?.e)
    try {
      const res = await post(a.base, [page()], { headers: { Cookie: cookie } })
      expect(res.status).toBe(204)
      expect(res.headers.getSetCookie()).toEqual([])
      expect(expiry()).toBe(soon)

      // the same cookie on a normal API route is read and slid
      const me = await fetch(`${a.base}/api/me`, { headers: { Cookie: cookie } })
      expect(me.status).toBe(200)
      expect(me.headers.getSetCookie().some((c) => c.startsWith('tg_session='))).toBe(true)
      expect(expiry()).toBeGreaterThan(soon)
    } finally {
      side.close()
    }
  })

  it('counts sign-ups, sign-ins and failed sign-ins without the username', async () => {
    const a = await startApp('auth')
    const call = (path: string, body: unknown) =>
      fetch(a.base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    expect((await call('/api/auth/signup', { username: 'learner2', password: 'secret123' })).status).toBe(201)
    expect((await call('/api/auth/login', { username: 'learner2', password: 'secret123' })).status).toBe(200)
    expect((await call('/api/auth/login', { username: 'learner2', password: 'wrong-one' })).status).toBe(401)
    await stopApp(a)
    apps.length = 0
    servers.length = 0
    const db = new DatabaseSync(a.dbPath)
    try {
      const rows = dailyRows(db)
      expect(rows.map(([, metric, key, bucket, n]) => [metric, key, bucket, n])).toEqual([
        ['auth.login', '', 0, 1],
        ['auth.login_fail', '', 0, 1],
        ['auth.signup', '', 0, 1],
      ])
      // nothing in the stats tables holds the username
      const dump = JSON.stringify([rows, db.prepare('SELECT * FROM stats_total').all()])
      expect(dump).not.toContain('learner2')
    } finally {
      db.close()
    }
  })

  it('lets statsAllowBots count a headless browser outside production only', async () => {
    const headless = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/130.0 Safari/537.36' }
    const warnings: string[] = []
    const dev = await startApp('bots-dev', { statsAllowBots: true })
    const live = await startApp('bots-prod', { statsAllowBots: true, prod: true, logWarn: (m: string) => warnings.push(m) })
    for (const a of [dev, live]) {
      expect((await post(a.base, [page('home')], { origin: 'https://site.example', headers: headless })).status).toBe(204)
    }
    expect(warnings.some((w) => w.includes('STATS_ALLOW_BOTS'))).toBe(true)
    for (const a of [dev, live]) await stopApp(a)
    apps.length = 0
    servers.length = 0
    const stored = (dbPath: string) => {
      const db = new DatabaseSync(dbPath)
      try {
        return dailyRows(db).length
      } finally {
        db.close()
      }
    }
    expect(stored(dev.dbPath)).toBe(1)
    expect(stored(live.dbPath)).toBe(0)
  })

  it('still limits sign-in failures per IP and username (hashed keys)', async () => {
    const a = await startApp('limits')
    const call = (body: unknown) =>
      fetch(`${a.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    for (let i = 0; i < 10; i++) expect((await call({ username: 'learner3', password: 'nope-nope' })).status).toBe(401)
    expect((await call({ username: 'learner3', password: 'nope-nope' })).status).toBe(429)
    // another username from the same IP has its own count
    expect((await call({ username: 'learner4', password: 'nope-nope' })).status).toBe(401)
  })
})

it('a second store on the same database sees the same tables', () => {
  const dir = join(tmpRoot, 'second')
  mkdirSync(dir, { recursive: true })
  const db = openDb(join(dir, 'tangent.db'))
  try {
    createStatsStore(db).add([['2026-11-17', 'page', 'home', 0, 1]])
    const again = createStatsStore(db)
    expect(again.totals()).toEqual([['page', 'home', 0, 1]])
    expect(again.has('page', 'home', 0)).toBe(true)
    expect(again.has('page', 'units', 0)).toBe(false)
  } finally {
    db.close()
  }
})
