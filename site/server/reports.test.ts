import { afterAll, describe, expect, it } from 'vitest'
import express from 'express'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAuth } from './auth.ts'
import { openDb } from './db.ts'
import { RateLimiter } from './rateLimit.ts'
import { REPORT_MESSAGE_MAX, cleanContext, cleanMessage, createIpHasher, createReports, ipLockout } from './reports.ts'

describe('cleanMessage', () => {
  it('trims, normalises line endings and strips control characters', () => {
    expect(cleanMessage('  a\r\nb\rc\u0000\u0007\u009B d\t ')).toBe('a\nb\nc d')
  })

  it('strips zero-width and bidi characters (they could make the admin output lie)', () => {
    expect(cleanMessage('pay\u202Eetnemyap\u202C done\u200B\u200D\u2066x\u2069\uFEFF')).toBe('payetnemyap donex')
  })

  it('treats empty and missing messages as null', () => {
    expect(cleanMessage(undefined)).toBeNull()
    expect(cleanMessage(null)).toBeNull()
    expect(cleanMessage('   \n ')).toBeNull()
  })

  it('rejects non-strings and messages over the limit (counted in characters)', () => {
    expect(cleanMessage(5)).toBeUndefined()
    expect(cleanMessage({ text: 'x' })).toBeUndefined()
    expect(cleanMessage('x'.repeat(REPORT_MESSAGE_MAX))).toHaveLength(REPORT_MESSAGE_MAX)
    expect(cleanMessage('x'.repeat(REPORT_MESSAGE_MAX + 1))).toBeUndefined()
    expect(cleanMessage('é'.repeat(REPORT_MESSAGE_MAX))).not.toBeUndefined()
  })
})

describe('cleanContext', () => {
  it('keeps whitelisted, well-formed fields only', () => {
    expect(
      cleanContext({ lessonId: 'mcv4u.u1.l2', skillId: 'quotient-rule', seed: 7, difficulty: 3, path: '/lesson/x?y=1#z', email: 'a@b.c', name: 'P' }),
    ).toEqual({ lessonId: 'mcv4u.u1.l2', skillId: 'quotient-rule', seed: 7, difficulty: 3, path: '/lesson/x?y=1' })
  })

  it('drops malformed values instead of failing', () => {
    expect(cleanContext({ lessonId: '<script>', skillId: '', seed: Number.MAX_SAFE_INTEGER + 2, difficulty: -1, path: '//evil.example' })).toEqual({})
    expect(cleanContext({ path: '/a b' })).toEqual({})
    expect(cleanContext({ path: `/${'a'.repeat(400)}` })).toEqual({})
    // C1 controls (e.g. CSI, which a terminal acts on), bidi overrides and zero-width characters
    for (const ch of ['\u009B', '\u0085', '\u202E', '\u2066', '\u200B', '\uFEFF']) expect(cleanContext({ path: `/x${ch}2J` }), JSON.stringify(ch)).toEqual({})
    expect(cleanContext({ path: '/lesson/%E2%80%AE?q=1' })).toEqual({ path: '/lesson/%E2%80%AE?q=1' })
  })

  it('accepts a missing context and rejects non-objects', () => {
    expect(cleanContext(undefined)).toEqual({})
    expect(cleanContext(null)).toEqual({})
    expect(cleanContext('x')).toBeUndefined()
    expect(cleanContext([])).toBeUndefined()
  })
})

describe('createIpHasher', () => {
  const DAY = 24 * 60 * 60 * 1000

  it('never returns the IP itself and is stable within a day', () => {
    let t = 10 * DAY + 1000
    const hasher = createIpHasher(() => t)
    const a = hasher.keys('203.0.113.9')
    expect(a.current).not.toContain('203.0.113.9')
    expect(a.current).toMatch(/^[A-Za-z0-9_-]{43}$/)
    t += DAY / 2
    expect(hasher.keys('203.0.113.9').current).toBe(a.current)
    expect(hasher.keys('203.0.113.10').current).not.toBe(a.current)
  })

  it('rotates the salt at UTC midnight and keeps yesterday’s key for counting only', () => {
    let t = 10 * DAY + 1000
    const hasher = createIpHasher(() => t)
    const day10 = hasher.keys('198.51.100.1')
    expect(day10.previous).toBeUndefined()
    t = 11 * DAY + 5
    const day11 = hasher.keys('198.51.100.1')
    expect(day11.current).not.toBe(day10.current)
    expect(day11.previous).toBe(day10.current)
    // after a gap of more than a day, nothing links back
    t = 13 * DAY
    const day13 = hasher.keys('198.51.100.1')
    expect(day13.previous).toBeUndefined()
    expect([day10.current, day11.current]).not.toContain(day13.current)
  })

  it('uses a different salt per process, so keys are not reproducible elsewhere', () => {
    const now = () => 5 * DAY
    expect(createIpHasher(now).keys('192.0.2.1').current).not.toBe(createIpHasher(now).keys('192.0.2.1').current)
  })
})

describe('ipLockout', () => {
  const MIN = 60_000
  const keys = { current: 'today', previous: 'yesterday' }

  it('counts yesterday’s key with today’s, and waits only until enough hits expire', () => {
    let t = 0
    const limiter = new RateLimiter({ limit: 3, windowMs: 10 * MIN, now: () => t })
    try {
      limiter.hit('yesterday')
      limiter.hit('yesterday')
      expect(ipLockout(limiter, keys)).toBeUndefined()
      t = MIN
      limiter.hit('today')
      // 2 + 1 reach the limit; when yesterday's 2 expire (at 10 min) only 1 is left
      expect(ipLockout(limiter, keys)).toBe(9 * MIN)
      // today's key alone is under the limit
      expect(ipLockout(limiter, { current: 'today' })).toBeUndefined()
      t = 10 * MIN
      expect(ipLockout(limiter, keys)).toBeUndefined()
    } finally {
      limiter.dispose()
    }
  })

  it('waits for today’s window when today’s hits alone reach the limit', () => {
    let t = 0
    const limiter = new RateLimiter({ limit: 3, windowMs: 10 * MIN, now: () => t })
    try {
      limiter.hit('yesterday')
      t = 2 * MIN
      for (let i = 0; i < 3; i++) limiter.hit('today')
      expect(ipLockout(limiter, keys)).toBe(10 * MIN)
      t = 10 * MIN
      expect(ipLockout(limiter, keys)).toBe(2 * MIN)
      t = 12 * MIN
      expect(ipLockout(limiter, keys)).toBeUndefined()
    } finally {
      limiter.dispose()
    }
  })
})

describe('per-IP limits across 00:00 UTC, when the IP key changes', () => {
  const tmpRoot = mkdtempSync(join(tmpdir(), 'tangent-reports-test-'))
  const ADMIN_TOKEN = 'reports-admin-token-0123456789'
  let n = 0

  afterAll(() => {
    rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  })

  /** The reports router on its own, with a clock the test moves (createApp uses the real one). */
  async function start(at: string, limitPerHour = 20) {
    let clock = Date.parse(at)
    const now = () => clock
    const db = openDb(join(tmpRoot, `reports-${++n}.db`))
    const auth = createAuth({ db, secureCookies: false, signupLimitPerHour: 10, now })
    const reports = createReports({ db, auth, limitPerHour, globalLimitPerHour: 1000, adminToken: ADMIN_TOKEN, now })
    const app = express()
    app.set('trust proxy', true)
    app.use('/api/reports', reports.router)
    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s))
    })
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/reports`
    return {
      setNow(iso: string) {
        clock = Date.parse(iso)
      },
      list: (ip: string, token = ADMIN_TOKEN) => fetch(base, { headers: { 'x-admin-token': token, 'X-Forwarded-For': ip } }),
      report: (ip: string) =>
        fetch(base, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
          body: JSON.stringify({ kind: 'site', category: 'other' }),
        }),
      async close() {
        server.closeAllConnections()
        await new Promise<void>((resolve) => server.close(() => resolve()))
        reports.dispose()
        auth.dispose()
        db.close()
      },
    }
  }

  it('keeps counting wrong admin tokens across midnight', async () => {
    const h = await start('2026-12-01T23:58:00Z')
    try {
      // 10 wrong tokens at 23:58:00 lock the IP out until 00:08:00
      for (let i = 1; i <= 10; i++) expect((await h.list('192.0.2.50', `guess-${i}`)).status, `guess ${i}`).toBe(403)
      // another IP: 6 at 23:58:00, 4 after midnight
      for (let i = 1; i <= 6; i++) expect((await h.list('198.51.100.20', `guess-${i}`)).status, `other guess ${i}`).toBe(403)

      h.setNow('2026-12-02T00:01:00Z')
      const locked = await h.list('192.0.2.50')
      expect(locked.status).toBe(429)
      expect(await locked.json()).toEqual({ error: 'rate_limited' })
      expect(locked.headers.get('retry-after')).toBe('420')

      for (let i = 7; i <= 10; i++) expect((await h.list('198.51.100.20', `guess-${i}`)).status, `other guess ${i}`).toBe(403)
      const mixed = await h.list('198.51.100.20')
      expect(mixed.status).toBe(429)
      // under the limit again once the 6 from before midnight expire at 00:08:00
      expect(mixed.headers.get('retry-after')).toBe('420')
      // an IP with no wrong tokens is not affected
      expect((await h.list('203.0.113.30')).status).toBe(200)

      h.setNow('2026-12-02T00:08:00Z')
      const back = await h.list('192.0.2.50')
      expect(back.status).toBe(200)
      expect(await back.json()).toEqual({ reports: [], nextBefore: null })
      expect((await h.list('198.51.100.20')).status).toBe(200)
    } finally {
      await h.close()
    }
  })

  it('keeps counting reports across midnight', async () => {
    const h = await start('2026-12-01T23:30:00Z', 2)
    try {
      expect((await h.report('192.0.2.60')).status).toBe(201)
      h.setNow('2026-12-02T00:10:00Z')
      expect((await h.report('192.0.2.60')).status).toBe(201)
      h.setNow('2026-12-02T00:20:00Z')
      const over = await h.report('192.0.2.60')
      expect(over.status).toBe(429)
      // the report from 23:30 counts until 00:30
      expect(over.headers.get('retry-after')).toBe('600')
      h.setNow('2026-12-02T00:30:00Z')
      expect((await h.report('192.0.2.60')).status).toBe(201)
    } finally {
      await h.close()
    }
  })
})
