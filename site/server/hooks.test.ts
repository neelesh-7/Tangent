/**
 * The two hooks other server modules plug into (statsTypes.ts): the progress save hook
 * (createProgressRouter's onSaved, used by the account facts) and the admin mount
 * (AdminOptions.mount, used by the admin analytics). Both files are frozen, so their promises are
 * pinned here: the hook runs once per successful save and can never fail a save, and mounted routes
 * sit behind the admin gate.
 */
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import express from 'express'
import cookieParser from 'cookie-parser'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAdminRouter } from './admin.ts'
import { createAuth } from './auth.ts'
import { openDb } from './db.ts'
import { createProgressRouter, type ProgressRouterOptions } from './progress.ts'
import type { MountAdmin } from './statsTypes.ts'
import { UploadActivity } from './uploads.ts'

const tmpRoot = mkdtempSync(join(tmpdir(), 'tangent-hooks-test-'))
let counter = 0

interface Harness {
  base: string
  close(): Promise<void>
}

const running: Harness[] = []

/**
 * A small API with the same order as index.ts (cookies, session, auth routes, progress, admin),
 * on its own database. Every listed admin name counts as listed a minute from now, so accounts
 * signed up during a test are older than the list and get admin rights.
 */
async function start(opts: { onSaved?: ProgressRouterOptions['onSaved']; adminUsernames?: string[]; mount?: MountAdmin } = {}): Promise<Harness> {
  const dir = join(tmpRoot, `app-${++counter}`)
  mkdirSync(dir, { recursive: true })
  const db = openDb(join(dir, 'tangent.db'))
  const auth = createAuth({ db, secureCookies: false, signupLimitPerHour: 1000 })
  const admin = createAdminRouter({
    db,
    auth,
    adminUsernames: opts.adminUsernames ?? [],
    uploadDir: join(dir, 'uploads'),
    uploadMaxBytes: 10_000,
    uploadChunkBytes: 64,
    statfs: async () => ({ bavail: 1_000_000_000n, bsize: 1n }),
    activity: new UploadActivity(),
    now: () => Date.now() + 60_000,
    mount: opts.mount,
  })
  const api = express.Router()
  api.use(cookieParser())
  api.use(auth.session)
  api.use(auth.router)
  api.use('/progress', createProgressRouter(db, auth, Date.now, { onSaved: opts.onSaved }))
  api.use('/admin', admin)
  const app = express()
  app.use('/api', api)
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const { port } = server.address() as AddressInfo
  const h: Harness = {
    base: `http://127.0.0.1:${port}`,
    async close() {
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
      auth.dispose()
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

function call(h: Harness, path: string, init: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...init.headers }
  if (init.cookie) headers.Cookie = init.cookie
  return fetch(h.base + path, {
    method: init.method ?? 'GET',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
}

async function signup(h: Harness, username: string): Promise<{ cookie: string }> {
  const res = await call(h, '/api/auth/signup', { method: 'POST', body: { username, password: 'secret123' } })
  const raw = res.headers.getSetCookie().find((c) => c.startsWith('tg_session='))
  if (!raw) throw new Error(`signup for ${username} returned no cookie (status ${res.status})`)
  return { cookie: raw.split(';')[0] }
}

const state = (marker: string) => ({
  schemaVersion: 1,
  deviceId: marker,
  updatedAt: 1,
  videos: {},
  attempts: [{ id: marker }],
  sessions: [],
  skills: {},
  notKept: 'dropped by the whitelist',
})

const save = (h: Harness, cookie: string, baseVersion: number, marker: string) =>
  call(h, '/api/progress', { method: 'PUT', cookie, body: { baseVersion, state: state(marker) } })

/** Long enough for a rejected promise to be reported as unhandled. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 30))

describe('the progress save hook (onSaved)', () => {
  it('is called once after each successful save, with what was stored and its version', async () => {
    const calls: [number, Record<string, unknown>, number][] = []
    const h = await start({ onSaved: (userId, clean, version) => void calls.push([userId, clean, version]) })
    const { cookie } = await signup(h, 'learner1')

    const first = await save(h, cookie, 0, 'a')
    expect(first.status).toBe(200)
    expect(await first.json()).toEqual({ version: 1 })
    const second = await save(h, cookie, 1, 'b')
    expect(await second.json()).toEqual({ version: 2 })

    expect(calls.map(([, , v]) => v)).toEqual([1, 2])
    const [userId, clean] = calls[1]
    expect(userId).toBeGreaterThan(0)
    expect(calls[0][0]).toBe(userId)
    // the cleaned state that was stored, not the raw body
    expect(clean.deviceId).toBe('b')
    expect(clean).not.toHaveProperty('notKept')
    const stored = (await (await call(h, '/api/progress', { cookie })).json()) as { state: unknown; version: number }
    expect(stored).toEqual({ state: clean, version: 2 })
  })

  it('is not called on a conflict (409) or a bad body (400)', async () => {
    const calls: number[] = []
    const h = await start({ onSaved: (_u, _c, version) => void calls.push(version) })
    const { cookie } = await signup(h, 'learner2')
    expect((await save(h, cookie, 0, 'a')).status).toBe(200)

    expect((await save(h, cookie, 0, 'b')).status).toBe(409) // already saved once
    expect((await save(h, cookie, 5, 'b')).status).toBe(409) // stale version
    const bad = await call(h, '/api/progress', { method: 'PUT', cookie, body: { baseVersion: 1, state: { schemaVersion: 2 } } })
    expect(bad.status).toBe(400)
    expect((await call(h, '/api/progress', { method: 'PUT', cookie, body: { state: state('c') } })).status).toBe(400)
    expect((await call(h, '/api/progress', { method: 'PUT', body: { baseVersion: 1, state: state('c') } })).status).toBe(401)

    expect(calls).toEqual([1])
  })

  it('a hook that throws never fails a save', async () => {
    let calls = 0
    const h = await start({
      onSaved: () => {
        calls++
        throw new Error('facts broke')
      },
    })
    const { cookie } = await signup(h, 'learner3')
    const first = await save(h, cookie, 0, 'a')
    expect(first.status).toBe(200)
    expect(await first.json()).toEqual({ version: 1 })
    expect((await save(h, cookie, 1, 'b')).status).toBe(200)
    expect(calls).toBe(2)
  })

  it('an async hook that rejects never fails a save and leaves no unhandled rejection', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => void unhandled.push(reason)
    process.on('unhandledRejection', onUnhandled)
    try {
      let calls = 0
      const h = await start({
        // TypeScript accepts an async function for a void callback
        onSaved: async () => {
          calls++
          await Promise.resolve()
          throw new Error('facts broke later')
        },
      })
      const { cookie } = await signup(h, 'learner4')
      expect((await save(h, cookie, 0, 'a')).status).toBe(200)
      expect((await save(h, cookie, 1, 'b')).status).toBe(200)
      await settle()
      expect(calls).toBe(2)
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('saves as before without a hook', async () => {
    const h = await start()
    const { cookie } = await signup(h, 'learner5')
    expect(await (await save(h, cookie, 0, 'a')).json()).toEqual({ version: 1 })
  })
})

describe('the admin mount', () => {
  const probe =
    (seen: { listed: string[] }): MountAdmin =>
    (router, ctx) => {
      seen.listed = [...ctx.listedAt.keys()].sort()
      router.get('/probe', (_req, res) => {
        res.json({ ok: true })
      })
    }

  it('puts mounted routes behind the gate: 401 signed out, 403 for other accounts and cross-site, 200 for an admin', async () => {
    const seen = { listed: [] as string[] }
    const h = await start({ adminUsernames: ['teacher'], mount: probe(seen) })
    expect(seen.listed).toEqual(['teacher'])

    const out = await call(h, '/api/admin/probe')
    expect(out.status).toBe(401)
    expect(await out.json()).toMatchObject({ error: 'unauthenticated' })

    const learner = await signup(h, 'learner6')
    const other = await call(h, '/api/admin/probe', { cookie: learner.cookie })
    expect(other.status).toBe(403)
    expect(await other.json()).toMatchObject({ error: 'forbidden' })

    const teacher = await signup(h, 'Teacher')
    const ok = await call(h, '/api/admin/probe', { cookie: teacher.cookie })
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ ok: true })

    const cross = await call(h, '/api/admin/probe', { cookie: teacher.cookie, headers: { 'Sec-Fetch-Site': 'cross-site' } })
    expect(cross.status).toBe(403)
    expect(await cross.json()).toMatchObject({ error: 'cross_site_request' })
  })

  it('answers 404 for mounted routes when the admin list is empty', async () => {
    const seen = { listed: ['x'] }
    const h = await start({ adminUsernames: [], mount: probe(seen) })
    expect(seen.listed).toEqual([])
    const { cookie } = await signup(h, 'teacher')
    expect((await call(h, '/api/admin/probe')).status).toBe(404)
    expect((await call(h, '/api/admin/probe', { cookie })).status).toBe(404)
  })

  it('leaves the existing admin routes in place', async () => {
    const h = await start({ adminUsernames: ['teacher'], mount: probe({ listed: [] }) })
    const teacher = await signup(h, 'teacher')
    const me = await call(h, '/api/admin/me', { cookie: teacher.cookie })
    expect(me.status).toBe(200)
  })
})
