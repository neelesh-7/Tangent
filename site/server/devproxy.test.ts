/**
 * `npm run dev` and `vite preview` put Vite in front of the API: the browser loads the site from the
 * Vite origin and Vite proxies /api to this server. Browsers send that Vite origin as the `Origin` of
 * every POST and PUT (same-origin ones too), and the CSRF guard accepts it only when it matches the
 * request's own origin, which the server reads from the Host header. So the /api proxy must pass the
 * browser's Host through unchanged (`changeOrigin: false`). Vite's string shorthand
 * (`'/api': 'http://localhost:8787'`) turns changeOrigin on, and then every sign-up, sign-in,
 * progress save and report is refused with 403 in local dev.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer, type ProxyOptions, type ViteDevServer } from 'vite'
import viteConfig from '../vite.config.ts'
import { createApp, type TangentApp } from './index.ts'

type ProxyEntry = string | ProxyOptions

const configuredApiProxy: ProxyEntry | undefined = viteConfig.server?.proxy?.['/api']

/** Only the object form can keep the Host: the string shorthand means `{ target, changeOrigin: true }`. */
function keepsBrowserHost(entry: ProxyEntry | undefined): boolean {
  return typeof entry === 'object' && entry.changeOrigin !== true
}

describe('vite.config.ts /api proxy', () => {
  it("passes the browser's Host through (changeOrigin false), in dev and in vite preview", () => {
    expect(configuredApiProxy, 'server.proxy["/api"]').toBeDefined()
    expect(keepsBrowserHost(configuredApiProxy), 'server.proxy["/api"] must be { target, changeOrigin: false }').toBe(true)
    // vite preview uses preview.proxy, or server.proxy when it has none
    const previewEntry = viteConfig.preview?.proxy?.['/api'] ?? configuredApiProxy
    expect(keepsBrowserHost(previewEntry), 'the /api proxy vite preview uses').toBe(true)
  })
})

describe('browser writes through the Vite dev proxy (as configured in vite.config.ts)', () => {
  let root: string
  let app: TangentApp
  let api: Server
  let vite: ViteDevServer
  let viteOrigin: string

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'tangent-devproxy-test-'))
    mkdirSync(join(root, 'media'))
    // the dev API exactly as `npm run dev` starts it: no CORS_ORIGINS, no TRUST_PROXY
    app = createApp({
      dbPath: join(root, 'dev.db'),
      mediaDir: join(root, 'media'),
      distDir: join(root, 'dist'),
      prod: false,
      corsOrigins: [],
      serveSpa: true,
      trustProxy: false,
      logError: () => {},
    })
    api = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s))
    })
    const target = `http://127.0.0.1:${(api.address() as AddressInfo).port}`
    // the configured /api entry pointed at this test's API; a string stays a string, so Vite applies its own shorthand
    const entry: ProxyEntry = typeof configuredApiProxy === 'object' ? { ...configuredApiProxy, target } : target
    vite = await createServer({
      configFile: false,
      root,
      cacheDir: join(root, '.vite'),
      logLevel: 'silent',
      appType: 'custom',
      optimizeDeps: { noDiscovery: true },
      server: { host: '127.0.0.1', port: 0, ws: false, watch: null, proxy: { '/api': entry } },
    })
    await vite.listen()
    const address = vite.httpServer?.address()
    if (!address || typeof address === 'string') throw new Error('the Vite dev server did not report a port')
    viteOrigin = `http://127.0.0.1:${address.port}`
  }, 120_000)

  afterAll(async () => {
    await vite?.close()
    if (api) {
      api.closeAllConnections()
      await new Promise<void>((resolve) => api.close(() => resolve()))
    }
    app?.shutdown()
    rmSync(root, { recursive: true, force: true })
  })

  /** A write the way a browser on the Vite page sends it: its own origin as Origin, marked same-origin. */
  function browserWrite(path: string, method: string, body: unknown, extra: Record<string, string> = {}) {
    return fetch(viteOrigin + path, {
      method,
      headers: { 'Content-Type': 'application/json', Origin: viteOrigin, 'Sec-Fetch-Site': 'same-origin', ...extra },
      body: JSON.stringify(body),
    })
  }

  it('signs up, saves progress and signs out', async () => {
    const signup = await browserWrite('/api/auth/signup', 'POST', { username: 'dev-proxy', password: 'secret123' })
    const signupBody = await signup.text()
    expect(signup.status, signupBody).toBe(201)
    const cookie = signup.headers.getSetCookie().find((c) => c.startsWith('tg_session='))?.split(';')[0]
    if (!cookie) throw new Error('sign-up through the proxy set no session cookie')

    const state = { schemaVersion: 1, deviceId: 'dev', updatedAt: 1, videos: {}, attempts: [{ id: 'a' }], sessions: [], skills: {} }
    const put = await browserWrite('/api/progress', 'PUT', { state, baseVersion: 0 }, { Cookie: cookie })
    const putBody = await put.text()
    expect(put.status, putBody).toBe(200)
    expect(JSON.parse(putBody)).toEqual({ version: 1 })

    const logout = await browserWrite('/api/auth/logout', 'POST', {}, { Cookie: cookie })
    const logoutBody = await logout.text()
    expect(logout.status, logoutBody).toBe(200)
  })

  it('still refuses a write from another origin', async () => {
    const res = await fetch(`${viteOrigin}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ username: 'dev-intruder', password: 'secret123' }),
    })
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: 'cross_site_request' })
  })
})
