/**
 * The Privacy page in each build, rendered to static markup with the build's VITE_* variables (the
 * page reads them when it loads, so each build is imported fresh). The live site (GitHub Pages,
 * with the API host) says it is hosted on GitHub Pages and keeps the Backups part; the review
 * preview (scripts/publish-preview.sh: no API origin, VITE_PREVIEW=1) says it is served from
 * Tangent's own server with the main site's videos, and has no Backups part, since it never writes
 * to the server's database.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const LIVE = { VITE_STATIC_SITE: '1', VITE_API_ORIGIN: 'https://api.stayonthetangent.ca' }
const PREVIEW = { VITE_STATIC_SITE: '1', VITE_API_ORIGIN: '', VITE_STATS: '0', VITE_PREVIEW: '1' }
const EM_DASH = String.fromCharCode(0x2014)

/** The page's text in a build with these variables, tags dropped and spaces collapsed. */
async function privacyText(env: Record<string, string>): Promise<string> {
  vi.resetModules()
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)
  const { default: PrivacyPage } = await import('./PrivacyPage')
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PrivacyPage)))
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('the Privacy page in each build', () => {
  it('on the live site: hosted on GitHub Pages, with the backups', async () => {
    const text = await privacyText(LIVE)
    expect(text).toContain(
      'The site is hosted on GitHub Pages and its fonts come from Google Fonts. Like any web host, they see your IP address when your browser loads the site.',
    )
    expect(text).toContain('Backups The server’s database is backed up every night.')
    expect(text).not.toContain('review copy')
  })

  it('on the review preview: its own server, the main site’s videos, and no backups', async () => {
    const text = await privacyText(PREVIEW)
    expect(text).toContain(
      'This review copy of the site is hosted on Tangent’s own server, its lesson videos come from the main site on GitHub Pages, and its fonts come from Google Fonts.',
    )
    expect(text).toContain('Like any web host, each one sees your IP address when your browser loads something from it.')
    expect(text).toContain('Tangent has no ads and no trackers, and shares nothing with anyone.')
    expect(text).not.toContain('The site is hosted on GitHub Pages')
    expect(text).not.toContain('Backups')
    expect(text).not.toContain('backed up')
    // no counts and no accounts on the preview either
    expect(text).not.toContain('Anonymous counts')
    expect(text).not.toContain('If you make an account')
    expect(text).not.toContain(EM_DASH)
  })
})
