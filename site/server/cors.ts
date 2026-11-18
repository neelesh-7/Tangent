/**
 * CORS for the API, so the static site (https://stayonthetangent.ca on GitHub Pages) can call the
 * API host (https://api.stayonthetangent.ca) with the session cookie: the learner routes, and the
 * admin dashboard's /api/admin/* (the dashboard is a page of the site, /admin).
 *
 * - Off unless CORS_ORIGINS lists origins (parsed with csp.ts parseOrigins; never `*`).
 * - Only a listed Origin is echoed back, with `Access-Control-Allow-Credentials: true`.
 * - Preflights (OPTIONS with Access-Control-Request-Method) from a listed origin are answered
 *   here with 204; anything else carries on to the API (the CSRF guard lets OPTIONS through).
 * - /api/admin/* gets the same treatment: the admin gate (admin.ts) still decides who gets in, and
 *   the CSRF guard still checks every write's Origin.
 * - /api/worker/* (the pipeline worker, no browser) never gets CORS headers, whatever the Origin.
 *
 * Mounted on the /api router, so `req.path` here is relative to /api.
 */
import type { RequestHandler } from 'express'

/** PUT covers progress saves, the dashboard's JSON edits and its application/octet-stream upload chunks. */
export const CORS_ALLOW_METHODS = 'GET, POST, PUT'
export const CORS_ALLOW_HEADERS = 'Content-Type, Accept'
export const CORS_MAX_AGE_SECONDS = 600

/** Routes under /api that are never shared cross-origin (Express routing ignores case, so this does too). */
const PRIVATE_ROUTES = /^\/+worker(\/|$)/i

export function isCorsExcludedPath(apiPath: string): boolean {
  return PRIVATE_ROUTES.test(apiPath)
}

export interface CorsOptions {
  /** Exact origins allowed to call the API with credentials, e.g. ['https://stayonthetangent.ca']. */
  allowedOrigins: readonly string[]
}

export function createCors(opts: CorsOptions): RequestHandler {
  const allowed = new Set(opts.allowedOrigins)
  return (req, res, next) => {
    if (allowed.size === 0 || isCorsExcludedPath(req.path)) return next()
    // The answer depends on Origin, so shared caches must key on it (API responses are no-store anyway).
    res.vary('Origin')
    const origin = req.get('origin')
    if (origin === undefined || !allowed.has(origin)) return next()

    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Credentials', 'true')
    if (req.method === 'OPTIONS' && req.get('access-control-request-method') !== undefined) {
      res.setHeader('Access-Control-Allow-Methods', CORS_ALLOW_METHODS)
      res.setHeader('Access-Control-Allow-Headers', CORS_ALLOW_HEADERS)
      res.setHeader('Access-Control-Max-Age', String(CORS_MAX_AGE_SECONDS))
      res.status(204).end()
      return
    }
    next()
  }
}
