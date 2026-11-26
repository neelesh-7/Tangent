import { describe, expect, it } from 'vitest'

/**
 * Owner rule (Nov 26 2026): "practice" everywhere, the verb included ("Practice again",
 * "practiced", "practicing"), never the verb spelling with an s. This scans everything the site
 * and its server are built from (pages, content, captions, comments and tests too), so the old
 * spelling can't creep back in. Vite's ?raw glob keeps this test free of node:fs; the pattern is
 * built from parts so this file doesn't match itself.
 */
const FILES = import.meta.glob(
  [
    '/src/**/*.{ts,tsx,css,json,md,html}',
    '/server/**/*.{ts,mjs,js,json,md,sql}',
    '/scripts/**/*.{mjs,js,ts,sh,md}',
    '/docs/**/*.md',
    '/media/captions/*.vtt',
    '/public/*.{svg,webmanifest}',
    '/index.html',
    '/admin.html',
    '!**/node_modules/**',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>

const OLD = new RegExp(`\\bpracti${'s'}(?:e|ed|es|ing)\\b`, 'i')

describe('spelling', () => {
  it('says "practice", never the s spelling, anywhere in the site', () => {
    expect(Object.keys(FILES).length).toBeGreaterThan(100)
    const hits = Object.entries(FILES).flatMap(([file, text]) =>
      text.split('\n').flatMap((line, i) => (OLD.test(line) ? [`${file}:${i + 1}: ${line.trim().slice(0, 120)}`] : [])),
    )
    expect(hits).toEqual([])
  })
})
