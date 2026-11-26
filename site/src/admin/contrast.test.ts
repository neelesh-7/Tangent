/**
 * Non-text contrast (WCAG 1.4.11, 3:1) for the admin's small colour marks in both themes: the home
 * page's status dots, and the fill of every checked checkbox and radio.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FIXTURE_DAY, makeJob } from './home/fixtures'
import { HomeView } from './home/HomePage'

interface Theme {
  name: string
  dark: boolean
  colours: Record<string, string>
}

// Copied from the tokens in index.css. (src/formControls.test.ts reads that file itself, through
// test.css.include in vite.config.ts; vitest hands every other .css import over empty.)
// Only the colours these marks and their backgrounds use; a mark on any other token stops the test.
const LIGHT: Theme = {
  name: 'light',
  dark: false,
  colours: {
    canvas: '#f6f6f3',
    surface: '#ffffff',
    'surface-2': '#f1f1ed',
    'brand-50': '#eef2ff',
    faint: '#656a7b',
    muted: '#5b6070',
    'brand-400': '#6680fb',
    'brand-600': '#2f45d8',
    'accent-500': '#f5a524',
    'accent-700': '#a8620a',
    success: '#0e7650',
    danger: '#c8313a',
    warning: '#a05405',
  },
}
const DARK: Theme = {
  name: 'dark',
  dark: true,
  colours: {
    ...LIGHT.colours,
    canvas: '#0e1016',
    surface: '#161922',
    'surface-2': '#1d212c',
    'brand-50': '#171c3a',
    faint: '#858b9e',
    muted: '#a3a8b8',
    success: '#3fcf8e',
    danger: '#ff6b72',
    warning: '#ffb84d',
  },
}
const THEMES = [LIGHT, DARK]

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
function colour(theme: Theme, name: string): string {
  const hex = theme.colours[name]
  if (!hex) throw new Error(`--color-${name} is not in this test's copy of the tokens: add it from index.css`)
  return hex
}

describe('status dots on the dashboard home', () => {
  // one job per status the dashboard shows, each a different tone (rejected is the outline one)
  const statuses = ['queued', 'processing', 'ready_for_review', 'published', 'failed', 'rejected']
  const NOW = Date.UTC(2026, 10, 17, 15, 0)
  const html = renderToStaticMarkup(
    createElement(HomeView, {
      jobs: statuses.map((status, i) => makeJob(`j${i}`, { status, updatedAt: NOW - (i + 1) * 60_000 })),
      jobsError: null,
      report: null,
      reportError: null,
      live: null,
      liveError: null,
      today: FIXTURE_DAY,
      now: NOW,
    }),
  )
  const dots = [...html.matchAll(/<span aria-hidden="true" class="size-2\.5 shrink-0 rounded-full ([^"]*)"/g)].map((m) => m[1])

  /** The colour a dot's classes paint (fill or ring) in a theme: the dark: class wins in dark mode. */
  function dotColour(classes: string, theme: Theme): string {
    const named = classes
      .split(' ')
      .map((c) => /^(dark:)?(?:bg|border)-([a-z][\w-]*)$/.exec(c))
      .filter((m): m is RegExpExecArray => m !== null)
    const pick = (theme.dark ? named.find((m) => m[1]) : undefined) ?? named.find((m) => !m[1])
    if (!pick) throw new Error(`no colour class in "${classes}"`)
    return colour(theme, pick[2])
  }

  it('draws one dot per job, a different one for each tone', () => {
    expect(dots).toHaveLength(statuses.length)
    expect(new Set(dots).size).toBe(statuses.length)
  })

  it('keeps every dot at 3:1 against the panel and the row hover, in both themes', () => {
    const low = THEMES.flatMap((theme) =>
      dots.flatMap((classes) =>
        ['surface', 'surface-2']
          .map((bg) => ({ bg, ratio: contrast(dotColour(classes, theme), colour(theme, bg)) }))
          .filter(({ ratio }) => ratio < 3)
          .map(({ bg, ratio }) => `${theme.name}: "${classes}" on ${bg} is ${ratio.toFixed(2)}:1`),
      ),
    )
    expect(low).toEqual([])
  })
})

describe('checkboxes and radios in the admin', () => {
  // the checked fill: brand-600 is too dark to see on the dark surface, so dark mode takes brand-400
  const FILL = { light: 'brand-600', dark: 'brand-400' }
  const fillClass = `accent-${FILL.light} dark:accent-${FILL.dark}`

  const sources = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.*'], { query: '?raw', import: 'default', eager: true })
  const boxes = Object.entries(sources).flatMap(([file, text]) =>
    [...text.matchAll(/<input\b[\s\S]*?\/>/g)].map((m) => ({ file, tag: m[0] })).filter(({ tag }) => /type="(?:checkbox|radio)"/.test(tag)),
  )
  const show = ({ file, tag }: { file: string; tag: string }) => `${file}: ${tag.replace(/\s+/g, ' ')}`

  it('all take the brand fill that reads in both themes', () => {
    // the files that have them today, so a change in how they are written can't make this pass on nothing
    expect(boxes.map((b) => b.file)).toEqual(expect.arrayContaining(['./AnswersForm.tsx', './ReplaceVideo.tsx', './RetimePanel.tsx']))
    expect(boxes.filter(({ tag }) => !tag.includes(fillClass)).map(show)).toEqual([])
  })

  it('all keep one 16px size, even beside text that wraps on a phone', () => {
    // a sized native box has no minimum width in a flex row, so without shrink-0 it gets squeezed by long text
    const sized = (tag: string) => {
      const classes = /className="([^"]*)"/.exec(tag)?.[1].split(' ') ?? []
      return classes.includes('size-4') && classes.includes('shrink-0')
    }
    expect(boxes.length).toBeGreaterThan(0)
    expect(boxes.filter(({ tag }) => !sized(tag)).map(show)).toEqual([])
  })

  it('fill at 3:1 against every background they sit on, with a tick that stands out', () => {
    for (const theme of THEMES) {
      const fillName = theme.dark ? FILL.dark : FILL.light
      const fill = colour(theme, fillName)
      // the page, a card, a muted row, and a chosen radio's tinted box
      for (const bg of ['canvas', 'surface', 'surface-2', 'brand-50']) {
        expect(contrast(fill, colour(theme, bg)), `${theme.name}: ${fillName} on ${bg}`).toBeGreaterThanOrEqual(3)
      }
      // the browser draws the tick white or near-black, whichever suits the fill's lightness
      expect(Math.max(contrast(fill, '#ffffff'), contrast(fill, '#202124')), `${theme.name}: tick on ${fillName}`).toBeGreaterThanOrEqual(3)
    }
  })
})
