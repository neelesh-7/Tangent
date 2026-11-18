/**
 * POST /api/auth/delete-account: the owner deletes their own account from the site.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createApp, type TangentApp } from './index.ts'
import { verifyPassword } from './password.ts'

// The real verifyPassword, wrapped so a test can hold one check open (see deleteDuringCheck).
vi.mock('./password.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('./password.ts')>()
  return { ...real, verifyPassword: vi.fn(real.verifyPassword) }
})

const SITE = 'https://stayonthetangent.ca'
const PATH = '/api/auth/delete-account'

const tmpRoot = mkdtempSync(join(tmpdir(), 'tangent-delete-account-'))
const dbPath = join(tmpRoot, 'tangent.db')
/** Every line the server logged through its loggers while these tests ran. */
const logged: string[] = []

let app: TangentApp
let server: Server
let base: string

beforeAll(async () => {
  app = createApp({
    dbPath,
    mediaDir: join(tmpRoot, 'media'),
    distDir: join(tmpRoot, 'dist'),
    uploadDir: join(tmpRoot, 'uploads'),
    adminDistDir: join(tmpRoot, 'dist-admin'),
    prod: false,
    serveSpa: false,
    trustProxy: false,
    corsOrigins: [SITE],
    // mixed case and padded on purpose: the list is compared lower-cased
    adminUsernames: [' Teacher-One '],
    statsFlushMs: 0,
    logError: (err) => logged.push(String(err)),
    logInfo: (msg) => logged.push(msg),
    logWarn: (msg) => logged.push(msg),
  })
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise<void>((resolve) => server.close(() => resolve()))
  app.shutdown()
  rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

afterEach(() => {
  vi.restoreAllMocks()
})

function post(path: string, init: { body?: unknown; cookie?: string; headers?: Record<string, string>; method?: string } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...init.headers }
  if (init.cookie) headers.Cookie = init.cookie
  return fetch(base + path, {
    method: init.method ?? 'POST',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
}

const deleteAccount = (cookie: string | undefined, body: unknown, headers?: Record<string, string>) => post(PATH, { cookie, body, headers })

/** `name=value` of the tg_session Set-Cookie, or undefined. */
function sessionCookie(res: Response): string | undefined {
  return res.headers
    .getSetCookie()
    .find((c) => c.startsWith('tg_session='))
    ?.split(';')[0]
}

function setCookieHeader(res: Response): string {
  return res.headers.getSetCookie().find((c) => c.startsWith('tg_session=')) ?? ''
}

async function signup(username: string, password: string): Promise<string> {
  const res = await post('/api/auth/signup', { body: { username, password } })
  const cookie = sessionCookie(res)
  if (res.status !== 201 || !cookie) throw new Error(`signup for ${username} failed (status ${res.status})`)
  return cookie
}

async function login(username: string, password: string): Promise<Response> {
  return post('/api/auth/login', { body: { username, password } })
}

async function me(cookie: string): Promise<number> {
  const res = await fetch(`${base}/api/me`, { headers: { Cookie: cookie } })
  await res.arrayBuffer()
  return res.status
}

function withDb<T>(fn: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(dbPath)
  try {
    return fn(db)
  } finally {
    db.close()
  }
}

function userId(username: string): number | undefined {
  return withDb((db) => {
    const row = db.prepare('SELECT id FROM users WHERE username = ?').get(username)
    return row === undefined ? undefined : Number(row.id)
  })
}

function rowsFor(id: number) {
  return withDb((db) => {
    const n = (sql: string) => Number(db.prepare(sql).get(id)?.n)
    return {
      users: n('SELECT COUNT(*) AS n FROM users WHERE id = ?'),
      sessions: n('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?'),
      progress: n('SELECT COUNT(*) AS n FROM progress WHERE user_id = ?'),
      facts: n('SELECT COUNT(*) AS n FROM account_facts WHERE user_id = ?'),
    }
  })
}

function progressState(marker: string) {
  return { schemaVersion: 1, deviceId: marker, updatedAt: 1, videos: {}, attempts: [{ id: marker }], sessions: [], skills: {} }
}

/**
 * Sends a delete with `cookie` and holds it inside its password check (the scrypt await, after the
 * session was read) while `meanwhile` runs, then lets it finish and returns its answer.
 */
async function deleteDuringCheck(cookie: string, password: string, meanwhile: () => Promise<void>): Promise<Response> {
  const actual = await vi.importActual<typeof import('./password.ts')>('./password.ts')
  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let entered = () => {}
  const checking = new Promise<void>((resolve) => {
    entered = resolve
  })
  vi.mocked(verifyPassword).mockImplementationOnce(async (pw, stored) => {
    entered()
    await gate
    return actual.verifyPassword(pw, stored)
  })
  const pending = deleteAccount(cookie, { password })
  try {
    const early = await Promise.race([checking.then(() => null), pending])
    if (early) throw new Error(`the delete answered ${early.status} before it checked the password`)
    await meanwhile()
  } finally {
    release()
  }
  return pending
}

describe('POST /api/auth/delete-account', () => {
  it('needs a session', async () => {
    const res = await deleteAccount(undefined, { password: 'whatever1' })
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'unauthenticated' })

    const stale = await deleteAccount(`tg_session=${'A'.repeat(43)}`, { password: 'whatever1' })
    expect(stale.status).toBe(401)
    expect(await stale.json()).toEqual({ error: 'unauthenticated' })
  })

  it('answers 400 invalid_body when the password is missing or not a string', async () => {
    const cookie = await signup('body-check', 'first-pass')
    for (const body of [{}, { password: 12345678 }, { password: null }, { pass: 'first-pass' }, ['first-pass']]) {
      const res = await deleteAccount(cookie, body)
      expect(res.status, JSON.stringify(body)).toBe(400)
      expect(await res.json()).toEqual({ error: 'invalid_body' })
    }
    expect(await me(cookie)).toBe(200)
  })

  it('refuses a wrong password like change-password does (403 bad_credentials) and keeps the account', async () => {
    const cookie = await signup('wrong-pass', 'first-pass')
    for (const password of ['not-it', '', 'x'.repeat(1000)]) {
      const res = await deleteAccount(cookie, { password })
      expect(res.status).toBe(403)
      expect(await res.json()).toEqual({ error: 'bad_credentials' })
      expect(setCookieHeader(res)).toBe('')
    }
    // the same code change-password answers for a wrong current password
    const change = await post('/api/auth/change-password', { cookie, body: { currentPassword: 'not-it', newPassword: 'second-pass' } })
    expect(change.status).toBe(403)
    expect(await change.json()).toEqual({ error: 'bad_credentials' })

    expect(await me(cookie)).toBe(200)
    expect((await login('wrong-pass', 'first-pass')).status).toBe(200)
  }, 30_000)

  it('shares the per-session limit with change-password: 10 wrong tries in 10 minutes, then 429 rate_limited', async () => {
    const cookie = await signup('guesser', 'first-pass')
    for (let i = 1; i <= 5; i++) {
      const res = await post('/api/auth/change-password', { cookie, body: { currentPassword: `wrong-${i}`, newPassword: 'second-pass' } })
      expect(res.status, `change ${i}`).toBe(403)
    }
    for (let i = 6; i <= 10; i++) {
      const res = await deleteAccount(cookie, { password: `wrong-${i}` })
      expect(res.status, `delete ${i}`).toBe(403)
    }
    // the right password doesn't help once this session's tries are used up
    const limited = await deleteAccount(cookie, { password: 'first-pass' })
    expect(limited.status).toBe(429)
    expect(await limited.json()).toEqual({ error: 'rate_limited' })
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(setCookieHeader(limited)).toBe('')
    expect(await me(cookie)).toBe(200)
    expect(userId('guesser')).toBeTypeOf('number')

    // counted per session: another session of the same account still can
    const other = sessionCookie(await login('guesser', 'first-pass')) ?? ''
    expect(other).not.toBe('')
    const res = await deleteAccount(other, { password: 'first-pass' })
    expect(res.status).toBe(200)
    expect(userId('guesser')).toBeUndefined()
  }, 40_000)

  it('refuses an account on ADMIN_USERNAMES with 409 admin_account, before checking the password', async () => {
    // made after the name was listed, so not a working admin; still on the list, so still refused
    const cookie = await signup('teacher-one', 'long-teacher-password')
    for (const password of ['long-teacher-password', 'a-wrong-guess']) {
      const res = await deleteAccount(cookie, { password })
      expect(res.status).toBe(409)
      expect(await res.json()).toEqual({ error: 'admin_account' })
      expect(setCookieHeader(res)).toBe('')
    }
    expect(await me(cookie)).toBe(200)
    expect((await login('Teacher-One', 'long-teacher-password')).status).toBe(200)
  }, 20_000)

  it('refuses cross-site requests like the other auth routes', async () => {
    const cookie = await signup('cross-check', 'first-pass')
    const marked = await deleteAccount(cookie, { password: 'first-pass' }, { 'Sec-Fetch-Site': 'cross-site' })
    expect(marked.status).toBe(403)
    expect(await marked.json()).toEqual({ error: 'cross_site_request' })

    // even from the allowed site, when the browser marks it cross-site
    const markedSite = await deleteAccount(cookie, { password: 'first-pass' }, { Origin: SITE, 'Sec-Fetch-Site': 'cross-site' })
    expect(markedSite.status).toBe(403)

    for (const origin of ['https://evil.example', 'https://www.stayonthetangent.ca', 'null']) {
      const res = await deleteAccount(cookie, { password: 'first-pass' }, { Origin: origin })
      expect(res.status, origin).toBe(403)
      expect(await res.json()).toEqual({ error: 'cross_site_request' })
      expect(res.headers.get('access-control-allow-origin')).toBeNull()
    }

    // a cross-site form can't send JSON
    const form = await fetch(base + PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie },
      body: 'password=first-pass',
    })
    expect(form.status).toBe(415)
    await form.arrayBuffer()

    expect(await me(cookie)).toBe(200)
    expect(userId('cross-check')).toBeTypeOf('number')
  }, 20_000)

  it('works from the site (CORS_ORIGINS, a same-site JSON request)', async () => {
    const pre = await fetch(base + PATH, {
      method: 'OPTIONS',
      headers: { Origin: SITE, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    })
    expect(pre.status).toBe(204)
    expect(pre.headers.get('access-control-allow-origin')).toBe(SITE)
    expect(pre.headers.get('access-control-allow-credentials')).toBe('true')
    await pre.arrayBuffer()

    const cookie = await signup('from-the-site', 'first-pass')
    const res = await deleteAccount(cookie, { password: 'first-pass' }, { Origin: SITE, 'Sec-Fetch-Site': 'same-site' })
    expect(res.status).toBe(200)
    expect(res.headers.get('access-control-allow-origin')).toBe(SITE)
    expect(await res.json()).toEqual({ ok: true })
    expect(userId('from-the-site')).toBeUndefined()
  }, 20_000)

  it('deletes the account and what hangs off it, keeps reports and uploads with no user, and frees the name', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    const loggedBefore = logged.length

    const laptop = await signup('Leaving-Kid', 'first-pass')
    const phone = sessionCookie(await login('leaving-kid', 'first-pass')) ?? ''
    expect(phone).not.toBe('')
    const put = await post('/api/progress', { method: 'PUT', cookie: laptop, body: { state: progressState('bye'), baseVersion: 0 } })
    expect(put.status).toBe(200)
    const report = await post('/api/reports', { cookie: laptop, body: { kind: 'lesson', category: 'typo', message: 'teh' } })
    expect(report.status).toBe(201)

    const id = userId('Leaving-Kid')
    if (id === undefined) throw new Error('no user row')
    const jobId = '11111111-2222-4333-8444-555555555555'
    const uploadId = '66666666-7777-4888-8999-aaaaaaaaaaaa'
    withDb((db) => {
      // an upload and its job made back when this account was on the admin list
      db.prepare("INSERT INTO lesson_jobs (id, status, created_by, created_at, updated_at) VALUES (?, 'published', ?, 1, 1)").run(jobId, id)
      db.prepare("INSERT INTO uploads (id, job_id, status, created_by, created_at, updated_at) VALUES (?, ?, 'deleted', ?, 1, 1)").run(uploadId, jobId, id)
      // the account facts (normally built just after the save)
      db.prepare("INSERT INTO account_facts (user_id, version, updated_at, facts) VALUES (?, 1, 1, '{}') ON CONFLICT (user_id) DO NOTHING").run(id)
    })
    expect(rowsFor(id)).toEqual({ users: 1, sessions: 2, progress: 1, facts: 1 })

    const res = await deleteAccount(laptop, { password: 'first-pass' })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })

    // the cookie is cleared exactly as logout clears it
    const logout = await post('/api/auth/logout', { body: {} })
    const cleared = setCookieHeader(res)
    expect(cleared).toMatch(/^tg_session=;.*Expires=Thu, 01 Jan 1970/)
    expect(cleared).toBe(setCookieHeader(logout))
    await logout.arrayBuffer()

    // sessions (both devices), progress and account facts cascade
    expect(rowsFor(id)).toEqual({ users: 0, sessions: 0, progress: 0, facts: 0 })
    expect(await me(laptop)).toBe(401)
    expect(await me(phone)).toBe(401)
    const again = await deleteAccount(phone, { password: 'first-pass' })
    expect(again.status).toBe(401)
    await again.arrayBuffer()

    // the report, the upload and the job stay, with no user
    withDb((db) => {
      expect(db.prepare("SELECT user_id FROM reports WHERE message = 'teh'").get()).toEqual({ user_id: null })
      expect(db.prepare('SELECT created_by FROM uploads WHERE id = ?').get(uploadId)).toEqual({ created_by: null })
      expect(db.prepare('SELECT created_by, status FROM lesson_jobs WHERE id = ?').get(jobId)).toEqual({ created_by: null, status: 'published' })
    })

    // the old password no longer signs in, and the name can be taken again (any case), starting empty
    expect((await login('leaving-kid', 'first-pass')).status).toBe(401)
    const fresh = await signup('leaving-KID', 'other-pass')
    const progress = await fetch(`${base}/api/progress`, { headers: { Cookie: fresh } })
    expect(await progress.json()).toEqual({ state: null, version: 0 })

    // nothing logged names the user
    const consoleLines = spies.flatMap((spy) => spy.mock.calls.map((args) => args.map(String).join(' ')))
    for (const line of [...logged.slice(loggedBefore), ...consoleLines]) expect(line.toLowerCase()).not.toContain('leaving-kid')
  }, 30_000)

  it('deletes nothing when the password is changed on another device while it checks the password', async () => {
    const laptop = await signup('race-change', 'first-pass')
    const phone = sessionCookie(await login('race-change', 'first-pass')) ?? ''
    expect(phone).not.toBe('')
    const put = await post('/api/progress', { method: 'PUT', cookie: laptop, body: { state: progressState('kept'), baseVersion: 0 } })
    expect(put.status).toBe(200)
    const id = userId('race-change')
    if (id === undefined) throw new Error('no user row')

    // the right password, but the change signs every other session out (the laptop's too) meanwhile
    const res = await deleteDuringCheck(laptop, 'first-pass', async () => {
      const change = await post('/api/auth/change-password', { cookie: phone, body: { currentPassword: 'first-pass', newPassword: 'second-pass' } })
      expect(change.status).toBe(200)
      await change.arrayBuffer()
    })
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'unauthenticated' })
    expect(setCookieHeader(res)).toMatch(/^tg_session=;.*Expires=Thu, 01 Jan 1970/)

    // the account and its progress are still there, with the new password
    expect(rowsFor(id)).toMatchObject({ users: 1, progress: 1 })
    expect(await me(laptop)).toBe(401)
    expect((await login('race-change', 'second-pass')).status).toBe(200)
  }, 30_000)

  it('deletes nothing when this session is signed out while it checks the password', async () => {
    const cookie = await signup('race-logout', 'first-pass')
    const id = userId('race-logout')
    if (id === undefined) throw new Error('no user row')
    const res = await deleteDuringCheck(cookie, 'first-pass', async () => {
      const logout = await post('/api/auth/logout', { cookie, body: {} })
      expect(logout.status).toBe(200)
      await logout.arrayBuffer()
    })
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'unauthenticated' })
    expect(rowsFor(id)).toMatchObject({ users: 1, sessions: 0 })
    expect((await login('race-logout', 'first-pass')).status).toBe(200)
  }, 30_000)

  it('deletes nothing when another device deleted the account meanwhile, not even a new account that got the same id', async () => {
    const laptop = await signup('race-delete', 'first-pass')
    const phone = sessionCookie(await login('race-delete', 'first-pass')) ?? ''
    expect(phone).not.toBe('')
    const id = userId('race-delete')
    if (id === undefined) throw new Error('no user row')

    let newcomer = ''
    const res = await deleteDuringCheck(laptop, 'first-pass', async () => {
      const other = await deleteAccount(phone, { password: 'first-pass' })
      expect(other.status).toBe(200)
      await other.arrayBuffer()
      newcomer = await signup('newcomer', 'other-pass')
    })
    // users.id has no AUTOINCREMENT, so the newest id is handed out again: the case this guards
    expect(userId('newcomer')).toBe(id)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'unauthenticated' })
    expect(setCookieHeader(res)).toMatch(/^tg_session=;.*Expires=Thu, 01 Jan 1970/)

    expect(userId('race-delete')).toBeUndefined()
    expect(rowsFor(id)).toMatchObject({ users: 1, sessions: 1 })
    expect(await me(newcomer)).toBe(200)
  }, 30_000)
})
