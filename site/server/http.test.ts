import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import express from 'express'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { isCorsExcludedPath } from './cors.ts'
import { createCsrfGuard, csrfGuard } from './http.ts'

const SITE = 'https://stayonthetangent.ca'

/** A bare app: the guard under test, then a handler that answers 200 to anything that got past it. */
async function serve(guard: express.RequestHandler): Promise<{ base: string; server: Server }> {
  const app = express()
  app.use(guard)
  app.use((_req, res) => {
    res.json({ ok: true })
  })
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server }
}

function send(base: string, path: string, method: string, headers: Record<string, string>, body?: string | Uint8Array) {
  return fetch(base + path, { method, headers, body })
}

describe('createCsrfGuard', () => {
  let binary: { base: string; server: Server }
  let plain: { base: string; server: Server }

  beforeAll(async () => {
    binary = await serve(
      createCsrfGuard({
        allowedOrigins: [SITE],
        allowBinary: (req) => req.method === 'PUT' && /^\/uploads\/[^/]+\/chunks\/\d+$/.test(req.path),
      }),
    )
    plain = await serve(csrfGuard)
  })

  afterAll(async () => {
    for (const s of [binary, plain]) {
      s.server.closeAllConnections()
      await new Promise<void>((resolve) => s.server.close(() => resolve()))
    }
  })

  it('accepts application/octet-stream only on the routes allowBinary names', async () => {
    const bytes = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70])
    const octet = { 'Content-Type': 'application/octet-stream' }
    expect((await send(binary.base, '/uploads/abc/chunks/0', 'PUT', octet, bytes)).status).toBe(200)
    for (const [path, method] of [
      ['/uploads/abc/chunks/0', 'POST'],
      ['/uploads/abc/complete', 'PUT'],
      ['/progress', 'PUT'],
    ]) {
      const res = await send(binary.base, path, method, octet, bytes)
      expect(res.status, `${method} ${path}`).toBe(415)
      expect(await res.json()).toEqual({ error: 'unsupported_media_type' })
    }
    // JSON is fine everywhere, and the binary route still applies the cross-site checks
    expect((await send(binary.base, '/progress', 'PUT', { 'Content-Type': 'application/json' }, '{}')).status).toBe(200)
    expect((await send(binary.base, '/uploads/abc/chunks/0', 'PUT', { ...octet, 'Sec-Fetch-Site': 'cross-site' }, bytes)).status).toBe(403)
    expect((await send(binary.base, '/uploads/abc/chunks/0', 'PUT', { ...octet, Origin: 'https://evil.example' }, bytes)).status).toBe(403)
  })

  it('defaults to JSON-only writes with no extra origins', async () => {
    const octet = await send(plain.base, '/uploads/abc/chunks/0', 'PUT', { 'Content-Type': 'application/octet-stream' }, new Uint8Array([1]))
    expect(octet.status).toBe(415)
    expect((await send(plain.base, '/x', 'POST', { 'Content-Type': 'text/plain' }, '{}')).status).toBe(415)
    expect((await send(plain.base, '/x', 'POST', { 'Content-Type': 'application/json' }, '{}')).status).toBe(200)
    const foreign = await send(plain.base, '/x', 'POST', { 'Content-Type': 'application/json', Origin: SITE }, '{}')
    expect(foreign.status).toBe(403)
    expect(await foreign.json()).toEqual({ error: 'cross_site_request' })
  })

  it('checks the Origin against this server and the allowed list', async () => {
    const jsonType = { 'Content-Type': 'application/json' }
    expect((await send(binary.base, '/x', 'POST', { ...jsonType, Origin: SITE }, '{}')).status).toBe(200)
    expect((await send(binary.base, '/x', 'POST', { ...jsonType, Origin: binary.base }, '{}')).status).toBe(200)
    expect((await send(binary.base, '/x', 'POST', { ...jsonType, Origin: `${SITE}/` }, '{}')).status).toBe(403)
    expect((await send(binary.base, '/x', 'POST', { ...jsonType, Origin: 'null' }, '{}')).status).toBe(403)
    // safe methods are never blocked (the CORS preflight is an OPTIONS)
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      const res = await send(binary.base, '/x', method, { Origin: 'https://evil.example' })
      expect(res.status, method).toBe(200)
      await res.arrayBuffer()
    }
  })
})

describe('isCorsExcludedPath', () => {
  it('covers /worker (any case, any depth) and nothing else; the dashboard on the site needs /admin', () => {
    for (const p of ['/worker', '/worker/', '/worker/claim', '/WORKER/jobs/1/status', '//worker/claim']) expect(isCorsExcludedPath(p), p).toBe(true)
    for (const p of ['/', '/auth/login', '/progress', '/reports', '/admin', '/admin/me', '/ADMIN/jobs/1', '/workers', '/me/worker']) {
      expect(isCorsExcludedPath(p), p).toBe(false)
    }
  })
})
