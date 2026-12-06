/**
 * The sign-in and sign-up limits across 00:00 UTC, when the IP key (reports.ts createIpHasher)
 * changes: auth.ts counts yesterday's key with today's (reports.ts ipLockout), so a limit reached
 * just before midnight still holds just after it. Also the limits' Retry-After on a clock the test
 * moves, and the global sign-up ceiling against sign-ups from many IPs at once. The rest of auth is
 * tested through createApp in app.test.ts, which runs on the real clock.
 */
import { afterAll, describe, expect, it } from 'vitest'
import express from 'express'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAuth } from './auth.ts'
import { openDb } from './db.ts'

const tmpRoot = mkdtempSync(join(tmpdir(), 'tangent-auth-test-'))
let n = 0

afterAll(() => {
  rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

/** The auth router on its own, with a clock the test moves. */
async function start(at: string, signupLimitPerHour = 300, signupGlobalLimitPerHour?: number) {
  let clock = Date.parse(at)
  const db = openDb(join(tmpRoot, `auth-${++n}.db`))
  const auth = createAuth({ db, secureCookies: false, signupLimitPerHour, signupGlobalLimitPerHour, now: () => clock })
  const app = express()
  app.set('trust proxy', true)
  app.use('/api', auth.router)
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/auth`
  const send = (path: string, ip: string, body: unknown) =>
    fetch(`${base}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip }, body: JSON.stringify(body) })
  return {
    setNow(iso: string) {
      clock = Date.parse(iso)
    },
    signup: (ip: string, username: string) => send('signup', ip, { username, password: 'secret123' }),
    login: (ip: string, username: string, password: string) => send('login', ip, { username, password }),
    async close() {
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
      auth.dispose()
      db.close()
    },
  }
}

describe('per-IP limits across 00:00 UTC, when the IP key changes', () => {
  it('keeps counting failed sign-ins across midnight', async () => {
    const h = await start('2026-12-01T23:58:00Z')
    try {
      expect((await h.signup('192.0.2.70', 'midnight-a')).status).toBe(201)
      expect((await h.signup('192.0.2.70', 'midnight-b')).status).toBe(201)
      // 10 failures for one name at 23:58:00 lock it until 00:08:00
      for (let i = 1; i <= 10; i++) expect((await h.login('192.0.2.70', 'midnight-a', `wrong-${i}`)).status, `try ${i}`).toBe(401)
      // 6 for the other name at 23:58:00, 4 after midnight
      for (let i = 1; i <= 6; i++) expect((await h.login('192.0.2.70', 'midnight-b', `wrong-${i}`)).status, `other try ${i}`).toBe(401)

      h.setNow('2026-12-02T00:01:00Z')
      const locked = await h.login('192.0.2.70', 'midnight-a', 'secret123')
      expect(locked.status).toBe(429)
      expect(await locked.json()).toEqual({ error: 'rate_limited' })
      for (let i = 7; i <= 10; i++) expect((await h.login('192.0.2.70', 'midnight-b', `wrong-${i}`)).status, `other try ${i}`).toBe(401)
      expect((await h.login('192.0.2.70', 'midnight-b', 'secret123')).status).toBe(429)
      // the same name from another IP is not affected
      expect((await h.login('198.51.100.70', 'midnight-a', 'secret123')).status).toBe(200)

      // the failures from before midnight expire at 00:08:00
      h.setNow('2026-12-02T00:08:00Z')
      expect((await h.login('192.0.2.70', 'midnight-a', 'secret123')).status).toBe(200)
      expect((await h.login('192.0.2.70', 'midnight-b', 'secret123')).status).toBe(200)
    } finally {
      await h.close()
    }
  })

  it('keeps counting sign-ups across midnight', async () => {
    const h = await start('2026-12-01T23:30:00Z', 2)
    try {
      expect((await h.signup('192.0.2.80', 'night-one')).status).toBe(201)
      h.setNow('2026-12-02T00:10:00Z')
      expect((await h.signup('192.0.2.80', 'night-two')).status).toBe(201)
      h.setNow('2026-12-02T00:20:00Z')
      const third = await h.signup('192.0.2.80', 'night-three')
      expect(third.status).toBe(429)
      expect(await third.json()).toEqual({ error: 'rate_limited' })
      // the sign-up from 23:30 counts until 00:30
      h.setNow('2026-12-02T00:30:00Z')
      expect((await h.signup('192.0.2.80', 'night-three')).status).toBe(201)
    } finally {
      await h.close()
    }
  })
})

describe('Retry-After on a sign-in or sign-up 429', () => {
  it('says when a locked sign-in opens again', async () => {
    const h = await start('2026-12-03T10:00:00Z')
    try {
      for (let i = 1; i <= 10; i++) expect((await h.login('192.0.2.90', 'locked-name', `wrong-${i}`)).status, `try ${i}`).toBe(401)
      const locked = await h.login('192.0.2.90', 'locked-name', 'wrong-11')
      expect(locked.status).toBe(429)
      expect(locked.headers.get('retry-after')).toBe('600')
      h.setNow('2026-12-03T10:04:00Z')
      expect((await h.login('192.0.2.90', 'locked-name', 'wrong-12')).headers.get('retry-after')).toBe('360')
    } finally {
      await h.close()
    }
  })

  it('says when an IP can sign up again', async () => {
    const h = await start('2026-12-03T10:00:00Z', 1)
    try {
      expect((await h.signup('192.0.2.91', 'hour-one')).status).toBe(201)
      h.setNow('2026-12-03T10:15:00Z')
      const second = await h.signup('192.0.2.91', 'hour-two')
      expect(second.status).toBe(429)
      expect(second.headers.get('retry-after')).toBe('2700')
    } finally {
      await h.close()
    }
  })
})

describe('the global sign-up ceiling', () => {
  it('holds against sign-ups sent at once from many IPs, and says when it lifts', async () => {
    const h = await start('2026-12-03T10:00:00Z', 300, 3)
    try {
      const tries = await Promise.all(Array.from({ length: 20 }, (_, i) => h.signup(`198.51.100.${i + 1}`, `crowd-${i}`)))
      const statuses = tries.map((res) => res.status)
      expect(statuses.filter((s) => s === 201)).toHaveLength(3)
      expect(statuses.filter((s) => s === 429)).toHaveLength(17)
      for (const res of tries) if (res.status === 429) expect(res.headers.get('retry-after')).toBe('3600')
      h.setNow('2026-12-03T11:00:00Z')
      expect((await h.signup('198.51.100.99', 'crowd-late')).status).toBe(201)
    } finally {
      await h.close()
    }
  })
})
