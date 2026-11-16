/**
 * Tangent API + static server (Express 5 + node:sqlite).
 *
 *   tsx server/index.ts          dev: /api + /media on :8787 (Vite proxies to it)
 *   tsx server/index.ts --prod   also serves dist/ with SPA history fallback (unless SERVE_SPA=0)
 *
 * See server/README.md for environment variables.
 */
import express from 'express'
import type { Express } from 'express'
import cookieParser from 'cookie-parser'
import { existsSync, realpathSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_SIGNUP_GLOBAL_LIMIT, createAuth } from './auth.ts'
import { createCors } from './cors.ts'
import { contentSecurityPolicy, parseOrigins } from './csp.ts'
import { openDb } from './db.ts'
import { apiNotFound, createCsrfGuard, errorHandler, noStore, securityHeaders, sendError } from './http.ts'
import { createProgressRouter } from './progress.ts'
import { ADMIN_TOKEN_MIN_LENGTH, DEFAULT_REPORTS_GLOBAL_LIMIT, DEFAULT_REPORTS_LIMIT, createReports } from './reports.ts'
import { apiHostNoindex, mediaHandler, spaRouter } from './static.ts'

export type TrustProxy = boolean | number | string

export interface CreateAppOptions {
  dbPath: string
  mediaDir: string
  distDir: string
  prod: boolean
  /** Secure flag on the session cookie. Default: `prod`. */
  secureCookies?: boolean
  /** Express "trust proxy" setting. Default: parsed from env TRUST_PROXY (off when unset). */
  trustProxy?: TrustProxy
  /** Successful sign-ups allowed per IP per hour. Default: env SIGNUP_LIMIT_PER_HOUR or 300 (a whole school shares one IP). */
  signupLimitPerHour?: number
  /** Successful sign-ups allowed per hour from all IPs together. Default: env SIGNUP_GLOBAL_LIMIT_PER_HOUR or 1000. */
  signupGlobalLimitPerHour?: number
  /** Extra origins allowed for video/images in the CSP (e.g. a media CDN). Default: env CSP_MEDIA_ORIGINS. */
  cspMediaOrigins?: string[]
  /**
   * Origins allowed to call /api cross-origin with the session cookie (CORS + the CSRF guard),
   * e.g. ['https://stayonthetangent.ca'] on the API host. Default: env CORS_ORIGINS (none: CORS off).
   */
  corsOrigins?: string[]
  /**
   * Serve the built SPA from distDir in production. False on the API host, which serves only
   * /api and /media and marks every response noindex. Default: env SERVE_SPA (on unless "0"/"false").
   */
  serveSpa?: boolean
  /** Reports ("Report a mistake") accepted per IP per hour. Default: env REPORTS_LIMIT_PER_HOUR or 20. */
  reportsLimitPerHour?: number
  /** Reports accepted per hour from all IPs together. Default: env REPORTS_GLOBAL_LIMIT_PER_HOUR or 2000. */
  reportsGlobalLimitPerHour?: number
  /**
   * Enables the read-only GET /api/reports admin view for requests sending it as `x-admin-token`.
   * Default: env ADMIN_TOKEN. Unset (or shorter than 16 characters) keeps the view off.
   */
  adminToken?: string
  /** Where unexpected (500) errors are reported. Default: console.error. */
  logError?: (err: unknown) => void
}

/** The Express app plus `shutdown()`, which stops timers and closes the database. */
export type TangentApp = Express & { shutdown(): void }

const HOUR_MS = 60 * 60 * 1000
/** School networks put every student behind one IP, so a class signing up at once must fit comfortably. */
export const DEFAULT_SIGNUP_LIMIT = 300

const serverDir = dirname(fileURLToPath(import.meta.url))
const siteDir = resolve(serverDir, '..')

export const defaultPaths = {
  dbPath: join(siteDir, 'data', 'tangent.db'),
  mediaDir: join(siteDir, 'media'),
  distDir: join(siteDir, 'dist'),
} as const

/** TRUST_PROXY: "true" | "false" | hop count ("1") | Express preset/CIDR list ("loopback", "10.0.0.0/8"). */
export function parseTrustProxy(raw: string | undefined): TrustProxy {
  const v = raw?.trim() ?? ''
  if (v === '' || v === 'false') return false
  if (v === 'true') return true
  if (/^\d+$/.test(v)) return Number(v)
  return v
}

function parseBool(raw: string | undefined): boolean | undefined {
  const v = raw?.trim().toLowerCase()
  if (v === 'true' || v === '1') return true
  if (v === 'false' || v === '0') return false
  return undefined
}

/** SERVE_SPA: on unless "0" / "false" (an API-only host). */
export function parseServeSpa(raw: string | undefined): boolean {
  return parseBool(raw) ?? true
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw)
  return raw !== undefined && raw.trim() !== '' && Number.isSafeInteger(n) && n > 0 ? n : fallback
}

export function createApp(opts: CreateAppOptions): TangentApp {
  const db = openDb(opts.dbPath)
  db.purgeExpiredSessions(Date.now())
  const purgeTimer = setInterval(() => db.purgeExpiredSessions(Date.now()), HOUR_MS)
  purgeTimer.unref()

  const auth = createAuth({
    db,
    secureCookies: opts.secureCookies ?? opts.prod,
    signupLimitPerHour: opts.signupLimitPerHour ?? parsePositiveInt(process.env.SIGNUP_LIMIT_PER_HOUR, DEFAULT_SIGNUP_LIMIT),
    signupGlobalLimitPerHour: opts.signupGlobalLimitPerHour ?? parsePositiveInt(process.env.SIGNUP_GLOBAL_LIMIT_PER_HOUR, DEFAULT_SIGNUP_GLOBAL_LIMIT),
  })

  const adminToken = opts.adminToken ?? process.env.ADMIN_TOKEN?.trim()
  if (adminToken && adminToken.length < ADMIN_TOKEN_MIN_LENGTH) {
    console.warn(`[tangent] ADMIN_TOKEN is shorter than ${ADMIN_TOKEN_MIN_LENGTH} characters; the reports admin view stays off`)
  }
  const reports = createReports({
    db,
    auth,
    limitPerHour: opts.reportsLimitPerHour ?? parsePositiveInt(process.env.REPORTS_LIMIT_PER_HOUR, DEFAULT_REPORTS_LIMIT),
    globalLimitPerHour:
      opts.reportsGlobalLimitPerHour ?? parsePositiveInt(process.env.REPORTS_GLOBAL_LIMIT_PER_HOUR, DEFAULT_REPORTS_GLOBAL_LIMIT),
    adminToken,
  })

  const serveSpa = opts.serveSpa ?? parseServeSpa(process.env.SERVE_SPA)
  const corsOrigins = opts.corsOrigins ?? parseOrigins(process.env.CORS_ORIGINS)

  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', opts.trustProxy ?? parseTrustProxy(process.env.TRUST_PROXY))
  app.use(securityHeaders)
  app.use(
    contentSecurityPolicy({
      // the SPA is only served in production; its inline theme script is allowed by hash
      indexFile: opts.prod && serveSpa ? join(opts.distDir, 'index.html') : undefined,
      mediaOrigins: opts.cspMediaOrigins ?? parseOrigins(process.env.CSP_MEDIA_ORIGINS),
    }),
  )
  // the API host: noindex on every response, and its own robots.txt
  if (!serveSpa) app.use(apiHostNoindex())

  const api = express.Router()
  api.use(noStore)
  // before the CSRF guard, which lets the OPTIONS preflight through; never for /api/admin or /api/worker
  api.use(createCors({ allowedOrigins: corsOrigins }))
  api.get('/health', (_req, res) => {
    res.json({ ok: db.ping() })
  })
  // allowBinary: no route takes application/octet-stream yet (default: JSON-only writes)
  api.use(createCsrfGuard({ allowedOrigins: corsOrigins }))
  api.use(cookieParser())
  api.use(auth.session)
  api.use(auth.router)
  api.use('/progress', createProgressRouter(db, auth))
  api.use('/reports', reports.router)
  api.use(apiNotFound)
  app.use('/api', api)

  app.use('/media', mediaHandler(opts.mediaDir))
  if (opts.prod && serveSpa) app.use(spaRouter(opts.distDir))
  app.use((_req, res) => sendError(res, 404, 'not_found'))
  app.use(errorHandler(opts.logError ?? ((err) => console.error('[tangent] unhandled error', err))))

  let closed = false
  return Object.assign(app, {
    shutdown() {
      if (closed) return
      closed = true
      clearInterval(purgeTimer)
      auth.dispose()
      reports.dispose()
      db.close()
    },
  })
}

function samePath(a: string, b: string): boolean {
  const norm = (p: string) => {
    const real = realpathSync(resolve(p))
    return process.platform === 'win32' ? real.toLowerCase() : real
  }
  try {
    return norm(a) === norm(b)
  } catch {
    return false
  }
}

function main(): void {
  const prod = process.argv.includes('--prod') || process.env.NODE_ENV === 'production'
  const envPath = (name: string, fallback: string) => {
    const v = process.env[name]?.trim()
    if (!v) return fallback
    return v === ':memory:' ? v : resolve(siteDir, v)
  }
  const distDir = envPath('DIST_DIR', defaultPaths.distDir)

  // PORT is the public port: in production this server is the whole site, so it
  // may take PORT (hosting platforms set it). In dev, PORT belongs to Vite (which
  // proxies /api and /media here), so the API keeps to API_PORT / 8787.
  const portSetting = prod ? (process.env.API_PORT ?? process.env.PORT) : process.env.API_PORT
  const port = Number(portSetting ?? 8787)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error(`[tangent] invalid port: ${portSetting}`)
    process.exit(1)
  }
  const serveSpaRaw = process.env.SERVE_SPA
  if (serveSpaRaw !== undefined && serveSpaRaw.trim() !== '' && parseBool(serveSpaRaw) === undefined) {
    console.warn(`[tangent] SERVE_SPA=${serveSpaRaw} is not 1/0/true/false; serving the site`)
  }
  const serveSpa = parseServeSpa(serveSpaRaw)
  if (prod && serveSpa && !existsSync(join(distDir, 'index.html'))) {
    console.warn(`[tangent] ${join(distDir, 'index.html')} not found; run "npm run build" first`)
  }
  const corsOrigins = parseOrigins(process.env.CORS_ORIGINS)
  if (corsOrigins.length > 0) console.log(`[tangent] CORS allowed for ${corsOrigins.join(', ')}`)

  const app = createApp({
    dbPath: envPath('DB_PATH', defaultPaths.dbPath),
    mediaDir: envPath('MEDIA_DIR', defaultPaths.mediaDir),
    distDir,
    prod,
    secureCookies: parseBool(process.env.COOKIE_SECURE),
    corsOrigins,
    serveSpa,
  })

  const host = process.env.HOST?.trim()
  const server = host ? app.listen(port, host) : app.listen(port)
  server.on('listening', () => {
    const kind = prod ? (serveSpa ? 'production' : 'production API-only') : 'dev'
    console.log(`[tangent] ${kind} server on http://${host || 'localhost'}:${port}`)
  })
  server.on('error', (err) => {
    console.error('[tangent] server error', err)
    app.shutdown()
    process.exit(1)
  })

  const stop = () => {
    server.close(() => {
      app.shutdown()
      process.exit(0)
    })
    // Don't let lingering keep-alive or video-stream connections hold shutdown hostage.
    setTimeout(() => server.closeAllConnections(), 3000).unref()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}

if (process.argv[1] && samePath(process.argv[1], fileURLToPath(import.meta.url))) main()
