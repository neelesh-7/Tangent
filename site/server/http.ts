/**
 * Cross-cutting HTTP middleware: security headers, the CSRF guard for
 * cookie-authenticated writes, JSON error responses.
 */
import type { ErrorRequestHandler, Request, RequestHandler, Response } from 'express'

export function sendError(res: Response, status: number, error: string): void {
  // Force the type: a failed static send may already have set e.g. video/mp4.
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.status(status).json({ error })
}

/** Client IP for rate limiting (honours `trust proxy`). */
export function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? 'unknown'
}

export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  next()
}

/** API responses are per-user and must never be cached by browsers or proxies. */
export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  next()
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * CSRF defence for cookie auth. Every state-changing API request must be
 * `Content-Type: application/json` (a cross-site HTML form cannot send that
 * without a CORS preflight, which this server never approves). Requests the
 * browser itself labels as cross-site are refused outright.
 */
export const csrfGuard: RequestHandler = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next()
  if (req.get('sec-fetch-site') === 'cross-site') return sendError(res, 403, 'cross_site_request')
  const mediaType = (req.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase()
  if (mediaType !== 'application/json') return sendError(res, 415, 'unsupported_media_type')
  next()
}

export const apiNotFound: RequestHandler = (_req, res) => sendError(res, 404, 'not_found')

function statusOf(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const { status, statusCode } = err as { status?: unknown; statusCode?: unknown }
    const s = typeof status === 'number' ? status : typeof statusCode === 'number' ? statusCode : 500
    if (Number.isInteger(s) && s >= 400 && s <= 599) return s
  }
  return 500
}

function typeOf(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'type' in err && typeof err.type === 'string') return err.type
  return undefined
}

/** http-errors convention: client errors may carry headers (e.g. Content-Range on a 416). */
function applyErrorHeaders(res: Response, err: unknown): void {
  if (typeof err !== 'object' || err === null || !('headers' in err)) return
  const { headers } = err
  if (typeof headers !== 'object' || headers === null) return
  for (const [name, value] of Object.entries(headers)) if (typeof value === 'string') res.setHeader(name, value)
}

/** Central error handler. Never leaks stack traces or internal messages. */
export function errorHandler(log: (err: unknown) => void): ErrorRequestHandler {
  return (err, _req, res, next) => {
    if (res.headersSent) return next(err)
    // Drop validators/caching a static handler may have set before failing.
    for (const name of ['ETag', 'Last-Modified', 'Content-Range']) res.removeHeader(name)
    res.setHeader('Cache-Control', 'no-store')
    const status = statusOf(err)
    if (status === 413) return sendError(res, 413, 'payload_too_large')
    if (typeOf(err) === 'entity.parse.failed') return sendError(res, 400, 'invalid_json')
    if (status < 500) {
      applyErrorHeaders(res, err)
      const code = status === 404 ? 'not_found' : status === 416 ? 'range_not_satisfiable' : 'bad_request'
      return sendError(res, status, code)
    }
    log(err)
    sendError(res, 500, 'server_error')
  }
}
