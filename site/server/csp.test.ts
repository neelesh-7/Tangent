import { afterAll, describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Request, Response } from 'express'
import { buildCsp, contentSecurityPolicy, inlineScriptHashes, parseOrigins } from './csp.ts'

const THEME_SCRIPT = `
      // Apply the saved colour theme before first paint (no flash).
      try {
        var t = localStorage.getItem('tangent.theme')
        if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t)
      } catch (e) {}
    `
const sha = (s: string) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`

const indexHtml = (script: string) =>
  `<!doctype html><html><head><script>${script}</script>` +
  `<script type="module" crossorigin src="/assets/index-abc.js"></script></head><body><div id="root"></div></body></html>`

const tmp = mkdtempSync(join(tmpdir(), 'tangent-csp-test-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

/** Run the middleware once and return the header it set. */
function headerFrom(mw: ReturnType<typeof contentSecurityPolicy>): string {
  let value = ''
  const res = { setHeader: (name: string, v: string) => (name === 'Content-Security-Policy' ? (value = v) : undefined) } as unknown as Response
  mw({} as Request, res, () => {})
  return value
}

const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `)) ?? ''

describe('inlineScriptHashes', () => {
  it('hashes inline scripts exactly as written, skipping external and empty ones', () => {
    const html = indexHtml(THEME_SCRIPT) + '<script src="/x.js"></script><script>  </script><SCRIPT>a()</SCRIPT>'
    expect(inlineScriptHashes(html)).toEqual([sha(THEME_SCRIPT), sha('a()')])
  })

  it('hashes the text the browser sees: CRLF and lone CR become LF first (HTML input-stream rules)', () => {
    const lf = THEME_SCRIPT
    expect(inlineScriptHashes(indexHtml(lf.replace(/\n/g, '\r\n')))).toEqual([sha(lf)])
    expect(inlineScriptHashes(indexHtml(lf.replace(/\n/g, '\r')))).toEqual([sha(lf)])
    expect(inlineScriptHashes(indexHtml(lf))).toEqual([sha(lf)])
  })

  it('returns nothing for a page without inline scripts', () => {
    expect(inlineScriptHashes('<!doctype html><div id="root"></div>')).toEqual([])
  })

  it('finds the same one theme script in the site (index.html) and the dashboard build (admin.html)', () => {
    // Vite keeps a classic inline script as written, so each build's CSP allows this hash
    const page = (name: string) => inlineScriptHashes(readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8'))
    const site = page('index.html')
    expect(site).toHaveLength(1)
    expect(page('admin.html')).toEqual(site)
  })
})

describe('parseOrigins', () => {
  it('keeps http(s) origins only, deduplicated, without paths', () => {
    expect(parseOrigins("https://cdn.example.com/videos/ https://cdn.example.com,http://lan.local:8080 'unsafe-inline' javascript:alert(1) *")).toEqual([
      'https://cdn.example.com',
      'http://lan.local:8080',
    ])
    expect(parseOrigins(undefined)).toEqual([])
  })
})

describe('buildCsp', () => {
  it('allows what the app needs and nothing more', () => {
    const csp = buildCsp({ scriptHashes: ["'sha256-abc'"], mediaOrigins: ['https://cdn.example.com'] })
    expect(directive(csp, 'default-src')).toBe("default-src 'self'")
    // no 'unsafe-eval': the answer checker evaluates its own syntax tree (no eval / new Function)
    expect(directive(csp, 'script-src')).toBe("script-src 'self' 'sha256-abc'")
    expect(directive(csp, 'script-src')).not.toContain("'unsafe-inline'")
    expect(directive(csp, 'style-src')).toBe("style-src 'self' 'unsafe-inline' https://fonts.googleapis.com")
    expect(directive(csp, 'font-src')).toBe("font-src 'self' data: https://fonts.gstatic.com")
    expect(directive(csp, 'media-src')).toBe("media-src 'self' blob: https://cdn.example.com")
    expect(directive(csp, 'img-src')).toBe("img-src 'self' data: blob: https://cdn.example.com")
    expect(directive(csp, 'frame-src')).toBe('frame-src https://www.youtube-nocookie.com')
    expect(directive(csp, 'object-src')).toBe("object-src 'none'")
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'self'")
    expect(directive(csp, 'base-uri')).toBe("base-uri 'self'")
  })
})

describe('contentSecurityPolicy middleware', () => {
  it('allows the inline theme script of the built index.html by hash', () => {
    const file = join(tmp, 'index.html')
    writeFileSync(file, indexHtml(THEME_SCRIPT))
    const csp = headerFrom(contentSecurityPolicy({ indexFile: file }))
    expect(directive(csp, 'script-src')).toBe(`script-src 'self' ${sha(THEME_SCRIPT)}`)
  })

  it('picks up a rebuilt index.html after the re-check interval', () => {
    const file = join(tmp, 'rebuilt.html')
    writeFileSync(file, indexHtml('one()'))
    utimesSync(file, 1_000, 1_000)
    let now = 0
    const mw = contentSecurityPolicy({ indexFile: file, now: () => now })
    expect(headerFrom(mw)).toContain(sha('one()'))

    writeFileSync(file, indexHtml('two()'))
    utimesSync(file, 2_000, 2_000)
    now = 1_000
    expect(headerFrom(mw)).toContain(sha('one()')) // cached within the interval
    now = 5_000
    const csp = headerFrom(mw)
    expect(csp).toContain(sha('two()'))
    expect(csp).not.toContain(sha('one()'))
  })

  it('works without an index file (dev, or before the first build)', () => {
    expect(directive(headerFrom(contentSecurityPolicy()), 'script-src')).toBe("script-src 'self'")
    expect(directive(headerFrom(contentSecurityPolicy({ indexFile: join(tmp, 'missing.html') })), 'script-src')).toBe("script-src 'self'")
  })
})
