import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { DEFAULT_SIGNUP_LIMIT, createApp, type CreateAppOptions, type TangentApp } from './index.ts'

interface Harness {
  base: string
  app: TangentApp
  server: Server
}

const tmpRoot = mkdtempSync(join(tmpdir(), 'tangent-server-test-'))
const mediaDir = join(tmpRoot, 'media')
const distDir = join(tmpRoot, 'dist')
const VIDEO_BYTES = 1000

function writeFixtures(): void {
  mkdirSync(join(mediaDir, 'videos'), { recursive: true })
  mkdirSync(join(mediaDir, 'captions'), { recursive: true })
  mkdirSync(join(mediaDir, 'posters'), { recursive: true })
  writeFileSync(join(mediaDir, 'videos', 'clip.mp4'), Buffer.alloc(VIDEO_BYTES, 7))
  writeFileSync(join(mediaDir, 'captions', 'clip.vtt'), 'WEBVTT\n\n00:00.000 --> 00:01.000\nHello\n')
  writeFileSync(join(mediaDir, 'posters', 'clip.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xd9]))
  writeFileSync(join(mediaDir, 'posters', 'clip.webp'), Buffer.from('RIFF0000WEBP'))
  mkdirSync(join(distDir, 'assets'), { recursive: true })
  writeFileSync(join(distDir, 'index.html'), '<!doctype html><title>Tangent</title><div id="root"></div>')
  writeFileSync(join(distDir, 'assets', 'index-abc123.js'), 'console.info(1)')
  writeFileSync(join(distDir, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>')
}

async function start(name: string, opts: Partial<CreateAppOptions> = {}): Promise<Harness> {
  const app = createApp({ dbPath: join(tmpRoot, `${name}.db`), mediaDir, distDir, prod: false, logError: () => {}, ...opts })
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const { port } = server.address() as AddressInfo
  return { base: `http://127.0.0.1:${port}`, app, server }
}

async function stop(h: Harness): Promise<void> {
  h.server.closeAllConnections()
  await new Promise<void>((resolve) => h.server.close(() => resolve()))
  h.app.shutdown()
}

/** `name=value` of the tg_session Set-Cookie, or undefined. */
function sessionCookie(res: Response): string | undefined {
  const raw = res.headers.getSetCookie().find((c) => c.startsWith('tg_session='))
  return raw?.split(';')[0]
}

function setCookieHeader(res: Response): string {
  return res.headers.getSetCookie().find((c) => c.startsWith('tg_session=')) ?? ''
}

function json(base: string, path: string, init: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...init.headers }
  if (init.cookie) headers.Cookie = init.cookie
  return fetch(base + path, {
    method: init.method ?? 'POST',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
}

async function signup(base: string, username: string, password = 'secret123'): Promise<{ res: Response; cookie: string }> {
  const res = await json(base, '/api/auth/signup', { body: { username, password } })
  const cookie = sessionCookie(res)
  if (!cookie) throw new Error(`signup for ${username} returned no cookie (status ${res.status})`)
  return { res, cookie }
}

function progressState(marker: string) {
  return {
    schemaVersion: 1,
    deviceId: marker,
    updatedAt: 1,
    videos: {},
    attempts: [{ id: marker }],
    sessions: [],
    skills: {},
  }
}

let h: Harness

beforeAll(async () => {
  writeFixtures()
  h = await start('main')
})

afterAll(async () => {
  await stop(h)
  rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

describe('basics', () => {
  it('reports health with hardening headers', async () => {
    const res = await fetch(`${h.base}/api/health`)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(res.headers.get('x-powered-by')).toBeNull()
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN')
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('sends a Content-Security-Policy on every response', async () => {
    for (const path of ['/api/health', '/media/captions/clip.vtt', '/nope']) {
      const res = await fetch(h.base + path)
      const csp = res.headers.get('content-security-policy') ?? ''
      expect(csp, path).toContain("default-src 'self'")
      expect(csp, path).toContain("object-src 'none'")
      expect(csp, path).toContain("frame-ancestors 'self'")
      expect(csp, path).toMatch(/script-src 'self'(;|$)/) // no inline hashes outside production
      await res.arrayBuffer()
    }
  })

  it('returns JSON 404 for unknown API routes', async () => {
    const res = await fetch(`${h.base}/api/nope`)
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'not_found' })
  })

  it('rejects non-JSON state-changing requests with 415', async () => {
    const res = await fetch(`${h.base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'username=alice&password=secret123',
    })
    expect(res.status).toBe(415)
    expect(await res.json()).toEqual({ error: 'unsupported_media_type' })

    const plain = await fetch(`${h.base}/api/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' })
    expect(plain.status).toBe(415)
  })

  it('refuses requests the browser marks as cross-site', async () => {
    const res = await json(h.base, '/api/auth/logout', { headers: { 'Sec-Fetch-Site': 'cross-site' } })
    expect(res.status).toBe(403)
  })

  it('answers malformed JSON with 400', async () => {
    const res = await fetch(`${h.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{nope' })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'invalid_json' })
  })
})

describe('accounts', () => {
  it('signs up, sets a hardened session cookie, and /me returns the account', async () => {
    const before = Date.now()
    const { res, cookie } = await signup(h.base, 'Alice_1', 'secret123')
    expect(res.status).toBe(201)
    const body = (await res.json()) as { account: { username: string; createdAt: number } }
    expect(body.account.username).toBe('Alice_1')
    expect(body.account.createdAt).toBeGreaterThanOrEqual(before)

    const header = setCookieHeader(res)
    expect(header).toMatch(/HttpOnly/i)
    expect(header).toMatch(/SameSite=Lax/i)
    expect(header).toMatch(/Path=\//)
    expect(header).toMatch(/Max-Age=2592000/)
    expect(header).not.toMatch(/;\s*Secure/i)

    const me = await fetch(`${h.base}/api/me`, { headers: { Cookie: cookie } })
    expect(me.status).toBe(200)
    expect(await me.json()).toEqual({ account: body.account })
  })

  it('returns 401 from /me when signed out', async () => {
    const res = await fetch(`${h.base}/api/me`)
    expect(res.status).toBe(401)
  })

  it('treats usernames as case-insensitively unique', async () => {
    await signup(h.base, 'casey')
    const res = await json(h.base, '/api/auth/signup', { body: { username: 'CASEY', password: 'another1' } })
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'username_taken' })
  })

  it.each([
    ['ab'],
    ['a'.repeat(25)],
    ['has space'],
    ['bad!chars'],
    ['émile'],
  ])('rejects invalid username %j', async (username) => {
    const res = await json(h.base, '/api/auth/signup', { body: { username, password: 'secret123' } })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'invalid_username' })
  })

  it('accepts usernames using every allowed character class', async () => {
    const { res } = await signup(h.base, 'a.B-c_9')
    expect(res.status).toBe(201)
  })

  it.each([['12345'], ['x'.repeat(201)], [123456]])('rejects weak/invalid password %j', async (password) => {
    const res = await json(h.base, '/api/auth/signup', { body: { username: 'weakling', password } })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'weak_password' })
  })

  it('logs in with good credentials (any username case) and rejects bad ones', async () => {
    await signup(h.base, 'Bobby', 'hunter22')

    const good = await json(h.base, '/api/auth/login', { body: { username: 'bobby', password: 'hunter22' } })
    expect(good.status).toBe(200)
    const body = (await good.json()) as { account: { username: string } }
    expect(body.account.username).toBe('Bobby')
    const cookie = sessionCookie(good)
    expect(cookie).toBeDefined()
    const me = await fetch(`${h.base}/api/me`, { headers: { Cookie: cookie ?? '' } })
    expect(me.status).toBe(200)

    const bad = await json(h.base, '/api/auth/login', { body: { username: 'Bobby', password: 'wrong-pass' } })
    expect(bad.status).toBe(401)
    expect(await bad.json()).toEqual({ error: 'bad_credentials' })
    expect(sessionCookie(bad)).toBeUndefined()

    const unknown = await json(h.base, '/api/auth/login', { body: { username: 'nobody-here', password: 'whatever' } })
    expect(unknown.status).toBe(401)
    expect(await unknown.json()).toEqual({ error: 'bad_credentials' })
  })

  it('rate limits the 11th login failure for the same username', async () => {
    await signup(h.base, 'target', 'correct-horse')
    for (let i = 1; i <= 10; i++) {
      const res = await json(h.base, '/api/auth/login', { body: { username: 'target', password: `wrong-${i}` } })
      expect(res.status, `attempt ${i}`).toBe(401)
    }
    const limited = await json(h.base, '/api/auth/login', { body: { username: 'TARGET', password: 'wrong-11' } })
    expect(limited.status).toBe(429)
    expect(await limited.json()).toEqual({ error: 'rate_limited' })

    // Locked even with the right password, but other usernames are unaffected.
    const right = await json(h.base, '/api/auth/login', { body: { username: 'target', password: 'correct-horse' } })
    expect(right.status).toBe(429)
    const other = await json(h.base, '/api/auth/login', { body: { username: 'Bobby', password: 'hunter22' } })
    expect(other.status).toBe(200)
  })

  it('lets a whole school network sign up: 300 per IP per hour by default', () => {
    expect(DEFAULT_SIGNUP_LIMIT).toBe(300)
  })

  it('caps sign-ups per IP per hour', async () => {
    const limited = await start('signup-limit', { signupLimitPerHour: 2 })
    try {
      await signup(limited.base, 'first')
      await signup(limited.base, 'second')
      const third = await json(limited.base, '/api/auth/signup', { body: { username: 'third', password: 'secret123' } })
      expect(third.status).toBe(429)
      expect(await third.json()).toEqual({ error: 'rate_limited' })
    } finally {
      await stop(limited)
    }
  })

  it('accepts JSON with a charset parameter', async () => {
    const res = await json(h.base, '/api/auth/login', {
      body: { username: 'Bobby', password: 'hunter22' },
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
    expect(res.status).toBe(200)
  })

  it('logs out: clears the cookie and invalidates the session server-side', async () => {
    const { cookie } = await signup(h.base, 'leaver')
    const res = await json(h.base, '/api/auth/logout', { cookie })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(setCookieHeader(res)).toMatch(/tg_session=;.*Expires=Thu, 01 Jan 1970/)

    const me = await fetch(`${h.base}/api/me`, { headers: { Cookie: cookie } })
    expect(me.status).toBe(401)
  })

  it('slides the session expiry once it is more than a day old, and drops expired sessions', async () => {
    const { cookie } = await signup(h.base, 'slider')
    const db = new DatabaseSync(join(tmpRoot, 'main.db'))
    try {
      const day = 24 * 60 * 60 * 1000
      const fresh = await fetch(`${h.base}/api/me`, { headers: { Cookie: cookie } })
      expect(sessionCookie(fresh)).toBeUndefined()

      db.prepare('UPDATE sessions SET expires_at = ? WHERE user_id = (SELECT id FROM users WHERE username = ?)').run(Date.now() + 20 * day, 'slider')
      const stale = await fetch(`${h.base}/api/me`, { headers: { Cookie: cookie } })
      expect(stale.status).toBe(200)
      expect(sessionCookie(stale)).toBe(cookie)
      const row = db.prepare('SELECT expires_at FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = ?)').get('slider')
      expect(Number(row?.expires_at)).toBeGreaterThan(Date.now() + 29 * day)

      db.prepare('UPDATE sessions SET expires_at = ? WHERE user_id = (SELECT id FROM users WHERE username = ?)').run(Date.now() - 1000, 'slider')
      const expired = await fetch(`${h.base}/api/me`, { headers: { Cookie: cookie } })
      expect(expired.status).toBe(401)
      expect(setCookieHeader(expired)).toMatch(/Expires=Thu, 01 Jan 1970/)
    } finally {
      db.close()
    }
  })
})

describe('progress sync', () => {
  it('requires a session', async () => {
    const get = await fetch(`${h.base}/api/progress`)
    expect(get.status).toBe(401)
    const put = await json(h.base, '/api/progress', { method: 'PUT', body: { state: progressState('x'), baseVersion: 0 } })
    expect(put.status).toBe(401)
  })

  it('saves with optimistic concurrency and returns the server copy on conflict', async () => {
    const { cookie } = await signup(h.base, 'syncer')

    const empty = await fetch(`${h.base}/api/progress`, { headers: { Cookie: cookie } })
    expect(empty.status).toBe(200)
    expect(await empty.json()).toEqual({ state: null, version: 0 })

    const first = progressState('device-a')
    const put1 = await json(h.base, '/api/progress', { method: 'PUT', cookie, body: { state: first, baseVersion: 0 } })
    expect(put1.status).toBe(200)
    expect(await put1.json()).toEqual({ version: 1 })

    const got = await fetch(`${h.base}/api/progress`, { headers: { Cookie: cookie } })
    expect(await got.json()).toEqual({ state: first, version: 1 })

    const stale = await json(h.base, '/api/progress', { method: 'PUT', cookie, body: { state: progressState('device-b'), baseVersion: 0 } })
    expect(stale.status).toBe(409)
    expect(await stale.json()).toEqual({ error: 'conflict', state: first, version: 1 })

    const second = progressState('merged')
    const put2 = await json(h.base, '/api/progress', { method: 'PUT', cookie, body: { state: second, baseVersion: 1 } })
    expect(await put2.json()).toEqual({ version: 2 })

    const ahead = await json(h.base, '/api/progress', { method: 'PUT', cookie, body: { state: second, baseVersion: 7 } })
    expect(ahead.status).toBe(409)
    expect(await ahead.json()).toEqual({ error: 'conflict', state: second, version: 2 })
  })

  it('reports a conflict with an empty server copy when baseVersion is ahead of a new user', async () => {
    const { cookie } = await signup(h.base, 'newbie')
    const res = await json(h.base, '/api/progress', { method: 'PUT', cookie, body: { state: progressState('n'), baseVersion: 3 } })
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'conflict', state: null, version: 0 })
  })

  it('validates the body', async () => {
    const { cookie } = await signup(h.base, 'validator')
    const cases: [unknown, string][] = [
      [{ state: { ...progressState('v'), schemaVersion: 2 }, baseVersion: 0 }, 'invalid_state'],
      [{ state: { schemaVersion: 1, attempts: [] }, baseVersion: 0 }, 'invalid_state'],
      [{ state: [], baseVersion: 0 }, 'invalid_state'],
      [{ state: progressState('v') }, 'invalid_version'],
      [{ state: progressState('v'), baseVersion: -1 }, 'invalid_version'],
      [{ state: progressState('v'), baseVersion: 1.5 }, 'invalid_version'],
    ]
    for (const [body, error] of cases) {
      const res = await json(h.base, '/api/progress', { method: 'PUT', cookie, body })
      expect(res.status, JSON.stringify(body)).toBe(400)
      expect(await res.json()).toEqual({ error })
    }
  })

  it('accepts large states but rejects bodies over 2 MB with a JSON 413', async () => {
    const { cookie } = await signup(h.base, 'bigdata')
    const big = { ...progressState('big'), attempts: [{ id: 'a', stemSnapshot: 'x'.repeat(1_500_000) }] }
    const ok = await json(h.base, '/api/progress', { method: 'PUT', cookie, body: { state: big, baseVersion: 0 } })
    expect(ok.status).toBe(200)

    const huge = { ...progressState('huge'), attempts: [{ id: 'a', stemSnapshot: 'x'.repeat(2_200_000) }] }
    const tooBig = await json(h.base, '/api/progress', { method: 'PUT', cookie, body: { state: huge, baseVersion: 1 } })
    expect(tooBig.status).toBe(413)
    expect(await tooBig.json()).toEqual({ error: 'payload_too_large' })
  })
})

describe('media', () => {
  it('serves byte ranges for video seeking', async () => {
    const res = await fetch(`${h.base}/media/videos/clip.mp4`, { headers: { Range: 'bytes=100-199' } })
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe(`bytes 100-199/${VIDEO_BYTES}`)
    expect(res.headers.get('content-length')).toBe('100')
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.headers.get('content-type')).toBe('video/mp4')
    expect(res.headers.get('cache-control')).toBe('public, max-age=86400')
    expect((await res.arrayBuffer()).byteLength).toBe(100)
  })

  it('serves whole files with the right content types', async () => {
    const full = await fetch(`${h.base}/media/videos/clip.mp4`)
    expect(full.status).toBe(200)
    expect(full.headers.get('content-length')).toBe(String(VIDEO_BYTES))
    await full.arrayBuffer()

    const types: [string, RegExp][] = [
      ['/media/captions/clip.vtt', /^text\/vtt/],
      ['/media/posters/clip.jpg', /^image\/jpeg$/],
      ['/media/posters/clip.webp', /^image\/webp$/],
    ]
    for (const [path, type] of types) {
      const res = await fetch(h.base + path)
      expect(res.status, path).toBe(200)
      expect(res.headers.get('content-type'), path).toMatch(type)
      await res.arrayBuffer()
    }
  })

  it('answers unsatisfiable ranges with 416 and missing files with a JSON 404', async () => {
    const bad = await fetch(`${h.base}/media/videos/clip.mp4`, { headers: { Range: 'bytes=5000-6000' } })
    expect(bad.status).toBe(416)
    expect(bad.headers.get('content-range')).toBe(`bytes */${VIDEO_BYTES}`)
    await bad.arrayBuffer()

    const missing = await fetch(`${h.base}/media/videos/nope.mp4`)
    expect(missing.status).toBe(404)
    expect(await missing.json()).toEqual({ error: 'not_found' })

    const traversal = await fetch(`${h.base}/media/..%2F..%2Fpackage.json`)
    expect(traversal.status).toBeGreaterThanOrEqual(400)
    await traversal.arrayBuffer()
  })

  it('does not serve the SPA outside production', async () => {
    const res = await fetch(`${h.base}/`)
    expect(res.status).toBe(404)
    await res.arrayBuffer()
  })
})

describe('production mode', () => {
  let prod: Harness

  beforeAll(async () => {
    prod = await start('prod', { prod: true })
  })

  afterAll(async () => {
    await stop(prod)
  })

  it('serves index.html for client routes with no-cache', async () => {
    for (const path of ['/', '/course/mcv4u/derivative-rules/derivatives-of-polynomials', '/practice/mcv4u.u1.l1', '/index.html']) {
      const res = await fetch(prod.base + path)
      expect(res.status, path).toBe(200)
      expect(res.headers.get('content-type'), path).toMatch(/^text\/html/)
      expect(res.headers.get('cache-control'), path).toBe('no-cache')
      expect(await res.text(), path).toContain('<div id="root">')
    }
  })

  it("allows the built index.html's inline theme script by hash in the CSP", async () => {
    const themeDist = join(tmpRoot, 'dist-theme')
    mkdirSync(themeDist, { recursive: true })
    const script = "\n      try { var t = localStorage.getItem('tangent.theme') } catch (e) {}\n    "
    writeFileSync(join(themeDist, 'index.html'), `<!doctype html><script>${script}</script><div id="root"></div>`)
    const themed = await start('prod-csp', { prod: true, distDir: themeDist, cspMediaOrigins: ['https://media.example.com'] })
    try {
      const res = await fetch(`${themed.base}/course/mcv4u`)
      expect(res.status).toBe(200)
      const csp = res.headers.get('content-security-policy') ?? ''
      const hash = createHash('sha256').update(script, 'utf8').digest('base64')
      expect(csp).toContain(`script-src 'self' 'sha256-${hash}'`)
      expect(csp).toContain("media-src 'self' blob: https://media.example.com")
      await res.text()
    } finally {
      await stop(themed)
    }
  })

  it('caches hashed assets for a year and 404s missing ones', async () => {
    const asset = await fetch(`${prod.base}/assets/index-abc123.js`)
    expect(asset.status).toBe(200)
    expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    await asset.arrayBuffer()

    const missing = await fetch(`${prod.base}/assets/index-gone.js`)
    expect(missing.status).toBe(404)
    await missing.arrayBuffer()

    const favicon = await fetch(`${prod.base}/favicon.svg`)
    expect(favicon.status).toBe(200)
    expect(favicon.headers.get('content-type')).toBe('image/svg+xml')
    await favicon.arrayBuffer()
  })

  it('keeps /api and /media out of the SPA fallback', async () => {
    const api = await fetch(`${prod.base}/api/unknown`)
    expect(api.status).toBe(404)
    expect(await api.json()).toEqual({ error: 'not_found' })
    const media = await fetch(`${prod.base}/media/missing.mp4`)
    expect(media.status).toBe(404)
    expect(await media.json()).toEqual({ error: 'not_found' })
  })

  it('marks the session cookie Secure by default', async () => {
    const { res } = await signup(prod.base, 'prod-user')
    expect(setCookieHeader(res)).toMatch(/; Secure/)
  })
})
