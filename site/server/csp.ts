/**
 * Content-Security-Policy for the app.
 *
 * - Scripts: same origin, plus the hash of every inline <script> in the built
 *   page (today: the tiny theme script that runs before first paint), computed
 *   from the file itself so it can never drift from the build. The page is the
 *   site's index.html in production; the dashboard build that the API host
 *   serves at /admin in local dev hashes its own admin.html (admin.ts).
 *   No 'unsafe-eval': the answer checker (src/engine/latex/) evaluates its own
 *   syntax tree and nothing in the bundle uses eval or `new Function`.
 * - Styles: same origin + Google Fonts CSS; 'unsafe-inline' because KaTeX and
 *   MathLive set inline styles (and MathLive injects <style> elements).
 * - Fonts: same origin (KaTeX/MathLive fonts are bundled) + Google Fonts files.
 * - Media and images: same origin, plus CSP_MEDIA_ORIGINS for a video CDN (and,
 *   for that /admin build only, the site and the media host its player loads
 *   live lesson videos from: admin.ts DASHBOARD_MEDIA_ORIGINS).
 * - Frames: only the privacy-enhanced YouTube embed. Framing by others: no.
 */
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import type { RequestHandler } from 'express'

export interface CspOptions {
  /** built page whose inline scripts are allowed by hash: dist/index.html in production, dist-admin/admin.html for /admin in local dev */
  indexFile?: string
  /** extra origins for media-src/img-src, e.g. ['https://media.example.com'] */
  mediaOrigins?: string[]
  /** for tests */
  now?: () => number
}

/** How often (ms) to re-check the built page for a rebuild. */
const RECHECK_MS = 2_000

const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi

/**
 * 'sha256-…' sources for each inline script (no src attribute) in an HTML
 * document. Browsers hash the script text after the HTML parser has turned
 * every CRLF and lone CR into LF, so the same is done here: a checkout with
 * Windows line endings must produce the hash the browser computes.
 */
export function inlineScriptHashes(html: string): string[] {
  const out: string[] = []
  for (const m of html.replace(/\r\n?/g, '\n').matchAll(SCRIPT_RE)) {
    const attrs = m[1] ?? ''
    const body = m[2] ?? ''
    if (/\bsrc\s*=/i.test(attrs) || body.trim() === '') continue
    const source = `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`
    if (!out.includes(source)) out.push(source)
  }
  return out
}

/** "https://a.example https://b.example/" → valid http(s) origins only (no paths, quotes or keywords). */
export function parseOrigins(raw: string | undefined): string[] {
  const out: string[] = []
  for (const token of (raw ?? '').split(/[\s,]+/)) {
    if (!token) continue
    try {
      const u = new URL(token)
      if ((u.protocol === 'https:' || u.protocol === 'http:') && !out.includes(u.origin)) out.push(u.origin)
    } catch {
      // not a URL: ignore rather than inject it into the header
    }
  }
  return out
}

export function buildCsp(opts: { scriptHashes?: string[]; mediaOrigins?: string[] } = {}): string {
  const media = opts.mediaOrigins ?? []
  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'", ...(opts.scriptHashes ?? [])]],
    ['style-src', ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com']],
    ['font-src', ["'self'", 'data:', 'https://fonts.gstatic.com']],
    ['img-src', ["'self'", 'data:', 'blob:', ...media]],
    ['media-src', ["'self'", 'blob:', ...media]],
    ['connect-src', ["'self'"]],
    ['frame-src', ['https://www.youtube-nocookie.com']],
    ['worker-src', ["'self'", 'blob:']],
    ['manifest-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'self'"]],
  ]
  return directives.map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ')
}

/** Sets Content-Security-Policy on every response (cheap: the header is cached and rebuilt only when the built page changes). */
export function contentSecurityPolicy(opts: CspOptions = {}): RequestHandler {
  const now = opts.now ?? Date.now
  const mediaOrigins = opts.mediaOrigins ?? []
  let cache: { header: string; mtimeMs: number | null; checkedAt: number } | null = null

  function current(): string {
    const t = now()
    if (cache && (opts.indexFile === undefined || t - cache.checkedAt < RECHECK_MS)) return cache.header
    let mtimeMs: number | null = null
    if (opts.indexFile !== undefined) {
      try {
        mtimeMs = statSync(opts.indexFile).mtimeMs
      } catch {
        mtimeMs = null
      }
    }
    if (cache && cache.mtimeMs === mtimeMs) {
      cache.checkedAt = t
      return cache.header
    }
    let scriptHashes: string[] = []
    if (opts.indexFile !== undefined && mtimeMs !== null) {
      try {
        scriptHashes = inlineScriptHashes(readFileSync(opts.indexFile, 'utf8'))
      } catch {
        scriptHashes = []
      }
    }
    cache = { header: buildCsp({ scriptHashes, mediaOrigins }), mtimeMs, checkedAt: t }
    return cache.header
  }

  return (_req, res, next) => {
    res.setHeader('Content-Security-Policy', current())
    next()
  }
}
