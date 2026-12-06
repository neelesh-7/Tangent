/**
 * Tangent API + static server (Express 5 + node:sqlite).
 *
 *   tsx server/index.ts          dev: /api + /media on :8787 (Vite proxies to it)
 *   tsx server/index.ts --prod   also serves dist/ with SPA history fallback (unless SERVE_SPA=0)
 *
 * /api/admin + /api/worker run when ADMIN_USERNAMES / WORKER_TOKEN are set (admin.ts, worker.ts).
 * The admin dashboard is a page of the site (/admin); on this host /admin redirects there when
 * ADMIN_SITE_URL is set, and otherwise (local dev) serves the built dist-admin/ when it exists.
 * POST /api/stats takes the anonymous usage counts (stats.ts); the admin analytics routes sit
 * behind the admin gate (adminAnalytics.ts), fed by those counts and the account facts.
 *
 * See server/README.md for environment variables.
 */
import express from 'express'
import type { Express } from 'express'
import cookieParser from 'cookie-parser'
import { existsSync, realpathSync } from 'node:fs'
import type { Server } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { STATS_PATH } from '../src/lib/stats/contract.ts'
import { createAccountFacts } from './accountFacts.ts'
import { adminDashboardRedirect, adminDashboardStatic, createAdminAccess, createAdminRouter, parseAdminSiteUrl } from './admin.ts'
import { createAdminAnalytics } from './adminAnalytics.ts'
import { DEFAULT_SIGNUP_GLOBAL_LIMIT, createAuth } from './auth.ts'
import { createCors } from './cors.ts'
import { contentSecurityPolicy, parseOrigins } from './csp.ts'
import { openDb } from './db.ts'
import { apiNotFound, createCsrfGuard, errorHandler, noStore, securityHeaders, sendError } from './http.ts'
import { createProgressRouter } from './progress.ts'
import { ADMIN_TOKEN_MIN_LENGTH, DEFAULT_REPORTS_GLOBAL_LIMIT, DEFAULT_REPORTS_LIMIT, createReports } from './reports.ts'
import { apiHostNoindex, mediaHandler, spaRouter } from './static.ts'
import { DEFAULT_STATS_FLUSH_MS, DEFAULT_STATS_GLOBAL_PER_HOUR, DEFAULT_STATS_PER_IP_PER_HOUR, createStats } from './stats.ts'
import { createStatsStore } from './statsStore.ts'
import {
  DEFAULT_UPLOAD_CHUNK_BYTES,
  DEFAULT_UPLOAD_MAX_BYTES,
  MAX_UPLOAD_CHUNK_BYTES,
  SWEEP_INTERVAL_MS,
  UploadActivity,
  cleanupUploadFiles,
  defaultStatfs,
  isBinaryUploadRoute,
  parseAdminUsernames,
  parseMediaOrigin,
  sweepStaleJobs,
  type StatfsFn,
} from './uploads.ts'
import { WORKER_TOKEN_MIN_LENGTH, createWorker } from './worker.ts'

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
  /** Sign-ups allowed per IP per hour (each counted once past the checks, before its account is made). Default: env SIGNUP_LIMIT_PER_HOUR or 300 (a whole school shares one IP). */
  signupLimitPerHour?: number
  /** Sign-ups allowed per hour from all IPs together, counted the same way. Default: env SIGNUP_GLOBAL_LIMIT_PER_HOUR or 1000. */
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
  /**
   * Usernames (compared lower-cased) allowed into the admin dashboard and /api/admin.
   * Default: env ADMIN_USERNAMES (comma-separated). Empty turns every /api/admin route into a 404.
   */
  adminUsernames?: string[]
  /**
   * Shared secret for /api/worker (`Authorization: Bearer ...`). Default: env WORKER_TOKEN.
   * Unset or shorter than 32 characters turns every /api/worker route into a 404.
   */
  workerToken?: string
  /** Raw uploads and job outputs. Default: env UPLOAD_DIR or site/data/uploads (created on first upload). */
  uploadDir?: string
  /** Largest recording accepted. Default: env UPLOAD_MAX_BYTES or 2 GiB. */
  uploadMaxBytes?: number
  /** Upload chunk size (at most 100 MiB). Default: env UPLOAD_CHUNK_BYTES or 32 MiB. */
  uploadChunkBytes?: number
  /** Public origin of MEDIA_DIR (published lesson videos). Default: env MEDIA_PUBLIC_ORIGIN or https://media.stayonthetangent.ca. */
  mediaPublicOrigin?: string
  /**
   * Built dashboard served at /admin when the folder exists and `adminSiteUrl` is unset (local dev).
   * Default: env ADMIN_DIST_DIR or site/dist-admin.
   */
  adminDistDir?: string
  /**
   * Where /admin on this host redirects (302), now that the dashboard is a page of the site, e.g.
   * https://stayonthetangent.ca/admin. Default: env ADMIN_SITE_URL. Unset, empty or not an http(s)
   * URL: /admin serves `adminDistDir` instead.
   */
  adminSiteUrl?: string
  /** Free-space probe for the upload disk (tests replace it). Default: fs.promises.statfs. */
  statfs?: StatfsFn
  /** Largest worker output file in bytes (tests lower it). Default: 100 MiB. */
  outputMaxBytes?: number
  /** Where unexpected (500) errors are reported. Default: console.error. */
  logError?: (err: unknown) => void
  /** Job events (ids only, never names, tokens or file contents). Default: console.log. */
  logInfo?: (msg: string) => void
  /** Startup warnings about the settings (counts only, never names or secrets). Default: console.warn. */
  logWarn?: (msg: string) => void
  /** Anonymous counts (POST /api/stats) accepted per IP per hour. Default: env STATS_LIMIT_PER_HOUR or 6000. */
  statsLimitPerHour?: number
  /** Anonymous counts accepted per hour from everyone together. Default: env STATS_GLOBAL_LIMIT_PER_HOUR or 60000. */
  statsGlobalLimitPerHour?: number
  /** How often the counts held in memory are written. Default: 60 s; 0 writes only on shutdown (tests). */
  statsFlushMs?: number
  /**
   * Count anonymous counts from headless browsers and scripts too, for local end-to-end runs.
   * Ignored when `prod`. Default: env STATS_ALLOW_BOTS=1 (outside production only), else false.
   */
  statsAllowBots?: boolean
  /** Clock for the counts and the account facts (tests move it). Default: Date.now. */
  now?: () => number
}

/** The Express app plus `shutdown()`, which stops timers and closes the database. */
export type TangentApp = Express & { shutdown(): void }

/**
 * How long a whole request may take to arrive, body included. Node's default is 5 minutes, which
 * cuts off a 32 MiB upload chunk or a 100 MiB worker output on a slow uplink (Caddy streams the
 * body through, so the timer runs for the whole upload). 15 minutes matches worker.py's 900 s and
 * the dashboard's chunk timeout. Headers must still arrive within Node's 60 s headersTimeout.
 */
export const REQUEST_TIMEOUT_MS = 15 * 60 * 1000

export function applyServerTimeouts(server: Pick<Server, 'requestTimeout'>): void {
  server.requestTimeout = REQUEST_TIMEOUT_MS
}

const HOUR_MS = 60 * 60 * 1000
/** The first analytics housekeeping (account-facts backfill, old counts purged) a minute after start. */
const FIRST_HOUSEKEEPING_MS = 60 * 1000
/** School networks put every student behind one IP, so a class signing up at once must fit comfortably. */
export const DEFAULT_SIGNUP_LIMIT = 300

const serverDir = dirname(fileURLToPath(import.meta.url))
const siteDir = resolve(serverDir, '..')

export const defaultPaths = {
  dbPath: join(siteDir, 'data', 'tangent.db'),
  mediaDir: join(siteDir, 'media'),
  distDir: join(siteDir, 'dist'),
  uploadDir: join(siteDir, 'data', 'uploads'),
  adminDistDir: join(siteDir, 'dist-admin'),
} as const

/** A path from the environment (relative paths resolve from site/), or `fallback` when unset. */
function envPath(name: string, fallback: string): string {
  const v = process.env[name]?.trim()
  if (!v) return fallback
  return v === ':memory:' ? v : resolve(siteDir, v)
}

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
  const logError = opts.logError ?? ((err: unknown) => console.error('[tangent] unhandled error', err))
  const logInfo = opts.logInfo ?? ((msg: string) => console.log(msg))
  const logWarn = opts.logWarn ?? ((msg: string) => console.warn(msg))
  const now = opts.now ?? Date.now
  const db = openDb(opts.dbPath)
  let closed = false
  const corsOrigins = opts.corsOrigins ?? parseOrigins(process.env.CORS_ORIGINS)

  // Anonymous usage counts (stats.ts, statsStore.ts) and per-account summaries (accountFacts.ts)
  const statsStore = createStatsStore(db)
  const stats = createStats({
    store: statsStore,
    allowedOrigins: corsOrigins,
    now,
    flushMs: opts.statsFlushMs ?? DEFAULT_STATS_FLUSH_MS,
    perIpPerHour: opts.statsLimitPerHour ?? parsePositiveInt(process.env.STATS_LIMIT_PER_HOUR, DEFAULT_STATS_PER_IP_PER_HOUR),
    globalPerHour: opts.statsGlobalLimitPerHour ?? parsePositiveInt(process.env.STATS_GLOBAL_LIMIT_PER_HOUR, DEFAULT_STATS_GLOBAL_PER_HOUR),
    allowBots: !opts.prod && (opts.statsAllowBots ?? parseBool(process.env.STATS_ALLOW_BOTS) === true),
    logError,
    logWarn,
  })
  if (opts.prod && (opts.statsAllowBots === true || parseBool(process.env.STATS_ALLOW_BOTS) === true)) {
    logWarn('[tangent] STATS_ALLOW_BOTS is ignored in production')
  }
  const facts = createAccountFacts({ db, now })
  /** Hourly (and once shortly after start): old daily counts out, missing account facts in. */
  const housekeeping = () => {
    if (closed) return
    try {
      stats.daily(now())
    } catch (err) {
      logError(err)
    }
    try {
      facts.backfill()
    } catch (err) {
      logError(err)
    }
  }

  // Admin uploads and the pipeline worker (admin.ts, worker.ts, uploads.ts)
  const uploadDir = opts.uploadDir ?? envPath('UPLOAD_DIR', defaultPaths.uploadDir)
  const uploadActivity = new UploadActivity()
  let cleaning = false
  const cleanUp = () => {
    if (closed || cleaning) return
    cleaning = true
    cleanupUploadFiles({ db, uploadDir, now: Date.now(), busy: uploadActivity, logInfo })
      .catch((err: unknown) => {
        if (!closed) logError(err)
      })
      .finally(() => {
        cleaning = false
      })
  }
  const sweep = () => {
    if (closed) return
    try {
      sweepStaleJobs(db, Date.now(), logInfo)
    } catch (err) {
      logError(err)
    }
  }

  db.purgeExpiredSessions(Date.now())
  sweep()
  // hourly: expired sessions, then unfinished uploads (48 h), confirmed raw files and old outputs (30 days),
  // then the analytics housekeeping
  const purgeTimer = setInterval(() => {
    if (closed) return
    db.purgeExpiredSessions(Date.now())
    cleanUp()
    housekeeping()
  }, HOUR_MS)
  purgeTimer.unref()
  // the first account-facts pass shouldn't wait an hour after a deploy
  const firstHousekeeping = setTimeout(housekeeping, FIRST_HOUSEKEEPING_MS)
  firstHousekeeping.unref()
  // every 5 minutes: jobs whose worker stopped reporting for 30 minutes go back to the queue
  const sweepTimer = setInterval(sweep, SWEEP_INTERVAL_MS)
  sweepTimer.unref()

  const adminUsernames = opts.adminUsernames ?? parseAdminUsernames(process.env.ADMIN_USERNAMES)
  const adminNames = new Set(adminUsernames.map((name) => name.trim().toLowerCase()))
  // who passes the admin gate: shared by /api/admin and GET /api/me's `admin` flag
  const adminAccess = createAdminAccess({ db, adminUsernames, logWarn })
  const auth = createAuth({
    db,
    secureCookies: opts.secureCookies ?? opts.prod,
    signupLimitPerHour: opts.signupLimitPerHour ?? parsePositiveInt(process.env.SIGNUP_LIMIT_PER_HOUR, DEFAULT_SIGNUP_LIMIT),
    signupGlobalLimitPerHour: opts.signupGlobalLimitPerHour ?? parsePositiveInt(process.env.SIGNUP_GLOBAL_LIMIT_PER_HOUR, DEFAULT_SIGNUP_GLOBAL_LIMIT),
    onEvent: stats.count,
    // a listed account can't be deleted from the site until its name comes off ADMIN_USERNAMES
    isAdminName: (username) => adminNames.has(username.trim().toLowerCase()),
    isAdmin: adminAccess.isAdmin,
  })

  const adminToken = opts.adminToken ?? process.env.ADMIN_TOKEN?.trim()
  if (adminToken && adminToken.length < ADMIN_TOKEN_MIN_LENGTH) {
    logWarn(`[tangent] ADMIN_TOKEN is shorter than ${ADMIN_TOKEN_MIN_LENGTH} characters; the reports admin view stays off`)
  }
  const reports = createReports({
    db,
    auth,
    limitPerHour: opts.reportsLimitPerHour ?? parsePositiveInt(process.env.REPORTS_LIMIT_PER_HOUR, DEFAULT_REPORTS_LIMIT),
    globalLimitPerHour:
      opts.reportsGlobalLimitPerHour ?? parsePositiveInt(process.env.REPORTS_GLOBAL_LIMIT_PER_HOUR, DEFAULT_REPORTS_GLOBAL_LIMIT),
    adminToken,
  })

  const workerToken = opts.workerToken ?? process.env.WORKER_TOKEN?.trim()
  if (workerToken && workerToken.length < WORKER_TOKEN_MIN_LENGTH) {
    logWarn(`[tangent] WORKER_TOKEN is shorter than ${WORKER_TOKEN_MIN_LENGTH} characters; the worker API stays off`)
  }
  const worker = createWorker({
    db,
    token: workerToken,
    uploadDir,
    mediaDir: opts.mediaDir,
    mediaPublicOrigin: parseMediaOrigin(opts.mediaPublicOrigin ?? process.env.MEDIA_PUBLIC_ORIGIN),
    outputMaxBytes: opts.outputMaxBytes,
    logInfo,
  })
  const adminRouter = createAdminRouter({
    db,
    auth,
    access: adminAccess,
    uploadDir,
    uploadMaxBytes: opts.uploadMaxBytes ?? parsePositiveInt(process.env.UPLOAD_MAX_BYTES, DEFAULT_UPLOAD_MAX_BYTES),
    uploadChunkBytes: Math.min(
      MAX_UPLOAD_CHUNK_BYTES,
      opts.uploadChunkBytes ?? parsePositiveInt(process.env.UPLOAD_CHUNK_BYTES, DEFAULT_UPLOAD_CHUNK_BYTES),
    ),
    statfs: opts.statfs ?? defaultStatfs,
    activity: uploadActivity,
    logInfo,
    logWarn,
    // the analytics routes, behind the admin gate
    mount: createAdminAnalytics({ db, store: statsStore, stats, facts, now }),
  })
  const adminDistDir = opts.adminDistDir ?? envPath('ADMIN_DIST_DIR', defaultPaths.adminDistDir)
  const adminSiteRaw = opts.adminSiteUrl ?? process.env.ADMIN_SITE_URL
  const adminSiteUrl = parseAdminSiteUrl(adminSiteRaw)
  if (adminSiteUrl === undefined && adminSiteRaw !== undefined && adminSiteRaw.trim() !== '') {
    logWarn('[tangent] ADMIN_SITE_URL is not an http(s) address; /admin serves the built dashboard instead')
  }
  const serveSpa = opts.serveSpa ?? parseServeSpa(process.env.SERVE_SPA)
  // a production server that is the whole site has the dashboard in dist/ (the site's own /admin page)
  const servesSite = opts.prod && serveSpa
  if (servesSite && adminSiteUrl !== undefined) {
    logWarn("[tangent] ADMIN_SITE_URL is ignored: this server serves the site, and /admin is the site's own page")
  } else if (adminSiteUrl !== undefined && !corsOrigins.includes(new URL(adminSiteUrl).origin)) {
    logWarn("[tangent] ADMIN_SITE_URL's origin is not in CORS_ORIGINS, so the dashboard there can't call /api/admin")
  }

  const cspMediaOrigins = opts.cspMediaOrigins ?? parseOrigins(process.env.CSP_MEDIA_ORIGINS)

  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', opts.trustProxy ?? parseTrustProxy(process.env.TRUST_PROXY))
  app.use(securityHeaders)
  app.use(
    contentSecurityPolicy({
      // the SPA is only served in production; its inline theme script is allowed by hash
      indexFile: servesSite ? join(opts.distDir, 'index.html') : undefined,
      mediaOrigins: cspMediaOrigins,
    }),
  )
  // the API host: noindex on every response, and its own robots.txt
  if (!serveSpa) app.use(apiHostNoindex())

  const api = express.Router()
  api.use(noStore)
  // before the CSRF guard, which lets the OPTIONS preflight through; /api/admin gets CORS for
  // CORS_ORIGINS too (the dashboard is a page of the site), /api/worker never
  api.use(createCors({ allowedOrigins: corsOrigins }))
  api.get('/health', (_req, res) => {
    res.json({ ok: db.ping() })
  })
  // the anonymous counts: a text/plain simple request with no cookie, so before the CSRF guard (JSON
  // only), cookieParser and the session; the router runs its own Origin, type and size checks
  api.use(STATS_PATH.slice('/api'.length), stats.router)
  // writes are JSON only, except the upload chunk and worker output PUTs (application/octet-stream)
  api.use(createCsrfGuard({ allowedOrigins: corsOrigins, allowBinary: isBinaryUploadRoute }))
  api.use(cookieParser())
  api.use(auth.session)
  api.use(auth.router)
  api.use('/progress', createProgressRouter(db, auth, Date.now, { onSaved: facts.onSaved }))
  api.use('/reports', reports.router)
  api.use('/admin', adminRouter)
  api.use('/worker', worker.router)
  api.use(apiNotFound)
  app.use('/api', api)

  app.use('/media', mediaHandler(opts.mediaDir))
  // the old dashboard address on the API host: a redirect to the site's /admin (ADMIN_SITE_URL), or in
  // local dev the built dashboard (npm run build:admin) when there is one; before the 404. A server
  // that is the whole site leaves /admin to the SPA fallback, where the dashboard is a page. The built
  // dashboard sets its own CSP (admin.html's theme script, the live lesson player's origins).
  if (!servesSite && adminSiteUrl !== undefined) app.use('/admin', adminDashboardRedirect(adminSiteUrl))
  else if (!servesSite && existsSync(adminDistDir)) app.use('/admin', adminDashboardStatic(adminDistDir, { mediaOrigins: cspMediaOrigins }))
  if (servesSite) app.use(spaRouter(opts.distDir))
  app.use((_req, res) => sendError(res, 404, 'not_found'))
  app.use(errorHandler(logError))

  return Object.assign(app, {
    shutdown() {
      if (closed) return
      closed = true
      clearInterval(purgeTimer)
      clearTimeout(firstHousekeeping)
      clearInterval(sweepTimer)
      auth.dispose()
      reports.dispose()
      worker.dispose()
      // the counts still in memory go to the database before it closes
      stats.flush()
      stats.dispose()
      facts.dispose()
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
  const adminSiteUrl = parseAdminSiteUrl(process.env.ADMIN_SITE_URL)
  if (adminSiteUrl !== undefined && !(prod && serveSpa)) console.log(`[tangent] /admin redirects to ${adminSiteUrl}`)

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
  applyServerTimeouts(server)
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
