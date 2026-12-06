/**
 * Cross-cutting HTTP middleware: security headers, the CSRF guard for
 * cookie-authenticated writes, the JSON body parser, JSON error responses.
 */
import express from 'express'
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

/** `scheme://host[:port]` this request was addressed to (honours `trust proxy`), or null if the Host is unusable. */
export function requestOrigin(req: Request): string | null {
  const host = req.host
  if (!host) return null
  try {
    return new URL(`${req.protocol}://${host}`).origin
  } catch {
    return null
  }
}

export interface CsrfGuardOptions {
  /** Origins other than the API's own that may send writes (CORS_ORIGINS). Default: none. */
  allowedOrigins?: readonly string[]
  /**
   * True for the few routes that take a raw `application/octet-stream` body (chunked uploads).
   * Every other write must be JSON. Default: no route.
   */
  allowBinary?: (req: Request) => boolean
}

/**
 * CSRF defence for cookie auth. Every state-changing API request must be
 * `Content-Type: application/json` (a cross-site HTML form cannot send that
 * without a CORS preflight, which this server approves only for CORS_ORIGINS),
 * except routes `allowBinary` names, which may also send `application/octet-stream`.
 * Refused with 403 `cross_site_request`: requests the browser itself labels as
 * cross-site, and requests whose Origin is neither this server's own origin nor
 * one of `allowedOrigins`. (The static site calling the API host is same-site,
 * so it passes the first check; its origin must be listed to pass the second.)
 */
export function createCsrfGuard(opts: CsrfGuardOptions = {}): RequestHandler {
  const allowedOrigins = new Set(opts.allowedOrigins ?? [])
  const allowBinary = opts.allowBinary ?? (() => false)
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next()
    if (req.get('sec-fetch-site') === 'cross-site') return sendError(res, 403, 'cross_site_request')
    const origin = req.get('origin')
    if (origin !== undefined && !allowedOrigins.has(origin) && origin !== requestOrigin(req)) {
      return sendError(res, 403, 'cross_site_request')
    }
    const mediaType = (req.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase()
    if (mediaType === 'application/json') return next()
    if (mediaType === 'application/octet-stream' && allowBinary(req)) return next()
    sendError(res, 415, 'unsupported_media_type')
  }
}

/** The guard with no extra origins and JSON-only writes. */
export const csrfGuard: RequestHandler = createCsrfGuard()

export const apiNotFound: RequestHandler = (_req, res) => sendError(res, 404, 'not_found')

/** Marks an error that came from reading a JSON body (`jsonBody`), for the central error handler. */
const BODY_ERROR = Symbol('tangent.bodyError')

/**
 * express.json with a size limit, for every route that reads a JSON body (never express.json itself).
 * Its errors go on to the central error handler marked as body errors, so a body that could not be
 * read (cut short, not the length it declared, or compressed data that does not decompress) is
 * `400 invalid_body` there and not the generic `bad_request`.
 */
export function jsonBody(limit: string | number): RequestHandler {
  const parse = express.json({ limit })
  return (req, res, next) => {
    parse(req, res, (err?: unknown) => {
      // Reflect, not Object.defineProperty: a frozen error must not throw here, outside any handler
      if (typeof err === 'object' && err !== null) Reflect.defineProperty(err, BODY_ERROR, { value: true })
      next(err)
    })
  }
}

function isBodyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && BODY_ERROR in err
}

/** raw-body's types for a body that stopped early or did not match its Content-Length. */
const BODY_READ_TYPES = new Set(['request.aborted', 'request.size.invalid'])

/**
 * The `error` code for a 4xx that reached the central handler (from the JSON body parser, a static
 * file handler or Express itself): the code that names the status, `bad_request` when none fits.
 * A route that answers its own errors (sendError) is not affected. Listed in server/README.md.
 */
export function clientErrorCode(status: number, type: string | undefined, fromBody: boolean): string {
  if (type === 'entity.parse.failed') return 'invalid_json'
  switch (status) {
    case 400:
      return fromBody || (type !== undefined && BODY_READ_TYPES.has(type)) ? 'invalid_body' : 'bad_request'
    case 403:
      return 'forbidden'
    case 404:
      return 'not_found'
    case 412:
      return 'precondition_failed'
    case 413:
      return 'payload_too_large'
    // a charset other than UTF (charset.unsupported) or a Content-Encoding the parser doesn't know (encoding.unsupported)
    case 415:
      return 'unsupported_media_type'
    case 416:
      return 'range_not_satisfiable'
    default:
      return 'bad_request'
  }
}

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
    const type = typeOf(err)
    if (type === 'entity.parse.failed') return sendError(res, 400, 'invalid_json')
    if (status < 500) {
      applyErrorHeaders(res, err)
      return sendError(res, status, clientErrorCode(status, type, isBodyError(err)))
    }
    log(err)
    sendError(res, 500, 'server_error')
  }
}
