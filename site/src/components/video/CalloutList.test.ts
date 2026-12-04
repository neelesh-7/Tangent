/**
 * "Notes & corrections" under the video: a key step's and a title's tag is the redesign's outline pill
 * (R568, owner: buttons and tags are white pills, imdday style), no longer a grey-filled one, and a
 * correction keeps its warning tint (its hue means something). Every tag reads on each row it can sit
 * on (the panel, a hovered row, the row on screen now) in both themes: its text at 4.5:1, an outline's
 * border at 3:1. (Rendered to static markup: the tests run without a DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
// vitest returns the stylesheet's real text only because vite.config.ts lists it under test.css.include
import css from '../../index.css?raw'
import { CalloutList } from './CalloutList'
import { prepareCallouts } from './callouts'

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
/** The `--color-*: #hex` values declared inside the first block of index.css that opens with `opener`. */
function block(opener: string): Record<string, string> {
  const start = css.indexOf(opener)
  expect(start, opener).toBeGreaterThanOrEqual(0)
  const body = css.slice(start, css.indexOf('\n  }', start))
  return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
}
const LIGHT = block('@theme {')
const THEMES = [
  { name: 'grey', dark: false, colours: LIGHT },
  { name: 'graphite', dark: true, colours: { ...LIGHT, ...block(":root[data-theme='dark'] {") } },
  { name: 'graphite (device setting)', dark: true, colours: { ...LIGHT, ...block(":root:not([data-theme='light']) {") } },
]
type Theme = (typeof THEMES)[number]

const words = (s: string) => s.split(/\s+/).filter(Boolean)
/** The colour token a class list paints for `utility` (bg, text, border) in a theme; null for transparent. */
function painted(classes: string[], utility: string, theme: Theme): string | null | undefined {
  for (const prefix of theme.dark ? ['dark:', ''] : ['']) {
    for (const c of classes) {
      const m = new RegExp(`^${prefix}${utility}-([a-z][\\w-]*)$`).exec(c)
      if (!m) continue
      if (m[1] === 'transparent') return null
      if (m[1] in theme.colours) return m[1]
    }
  }
  return undefined
}

const callouts = prepareCallouts([
  { t: 0.3, until: 7.7, kind: 'title', text: 'Derivatives Using the Quotient Rule' },
  { t: 42, until: 50, kind: 'key-step', text: 'Square the denominator' },
  { t: 95, until: 101, kind: 'correction', text: 'The sign should be negative' },
])
/** the key step is on screen now: its row takes the highlight */
const html = renderToStaticMarkup(createElement(CalloutList, { callouts, activeKeys: [callouts[1].key], onSelect: () => {} }))
const section = words(/<section [^>]*class="([^"]*)"/.exec(html)?.[1] ?? '')
/** each row's classes and its tag's classes and label, in time order */
const rows = [...html.matchAll(/<li class="([^"]*)">([\s\S]*?)<\/li>/g)].map((m) => {
  const tag = /<span class="([^"]*\brounded-full\b[^"]*)">([^<]*)<\/span>/.exec(m[2])
  return { row: words(m[1]), tag: words(tag?.[1] ?? ''), label: tag?.[2] ?? '' }
})

describe('the tags in Notes & corrections', () => {
  it('found a row and a tag for each note', () => {
    expect(rows.map((r) => r.label)).toEqual(['Title', 'Key step', 'Correction'])
  })

  it('are outline pills for a key step and a title, like the redesign’s other tags (R568)', () => {
    for (const { label, tag } of rows.slice(0, 2)) {
      expect(tag, label).toEqual(expect.arrayContaining(['rounded-full', 'border', 'border-field', 'bg-transparent', 'text-ink']))
      // no grey fill (the old brand-50 and surface-2 tints)
      expect(tag.filter((c) => /^bg-/.test(c) && c !== 'bg-transparent'), label).toEqual([])
    }
  })

  it('keep the warning tint for a correction', () => {
    expect(rows[2].tag).toEqual(expect.arrayContaining(['rounded-full', 'bg-warning-soft', 'text-warning']))
  })

  it('read on every row they sit on, in both themes: text at 4.5:1, an outline at 3:1', () => {
    const panel = painted(section, 'bg', THEMES[0])
    expect(panel).toBe('surface')
    // the row on screen now takes its highlight; the others show the panel, and a hovered one its fill
    expect(rows[1].row).toContain('bg-brand-50')
    expect(rows[0].row).toContain('hover:bg-surface-2')
    const low: string[] = []
    for (const theme of THEMES) {
      for (const { label, row, tag } of rows) {
        const own = painted(row, 'bg', theme)
        const hover = /^hover:bg-([a-z][\w-]*)$/.exec(row.find((c) => c.startsWith('hover:bg-')) ?? '')?.[1]
        const backdrops = own ? [own] : [panel!, ...(hover ? [hover] : [])]
        for (const backdrop of backdrops) {
          const fill = painted(tag, 'bg', theme) ?? backdrop
          const text = painted(tag, 'text', theme)
          if (!text) {
            low.push(`${label}: no text colour`)
            continue
          }
          const ratio = contrast(theme.colours[text], theme.colours[fill])
          if (ratio < 4.5) low.push(`${theme.name}, ${label} on ${backdrop}: ${text} on ${fill} is ${ratio.toFixed(2)}:1`)
          if (painted(tag, 'bg', theme) === null) {
            const border = painted(tag, 'border', theme)
            const edge = border ? contrast(theme.colours[border], theme.colours[backdrop]) : 0
            if (edge < 3) low.push(`${theme.name}, ${label} on ${backdrop}: border ${border} is ${edge.toFixed(2)}:1`)
          }
        }
      }
    }
    expect(low).toEqual([])
  })
})

describe('the time buttons in Notes & corrections', () => {
  const buttons = [...html.matchAll(/<button [^>]*class="([^"]*)"/g)].map((m) => words(m[1]))

  it('are outline pills at rest and a white pill on the row on screen now (R568), the same size either way', () => {
    expect(buttons).toHaveLength(3)
    for (const i of [0, 2]) {
      expect(buttons[i]).toEqual(expect.arrayContaining(['border', 'border-field', 'bg-transparent', 'text-ink']))
      expect(buttons[i].filter((c) => /^bg-/.test(c) && c !== 'bg-transparent')).toEqual([])
    }
    expect(buttons[1]).toEqual(expect.arrayContaining(['border', 'border-transparent', 'bg-brand-600', 'text-on-brand']))
  })

  it('read at rest on the panel and a hovered row in both themes: text at 4.5:1', () => {
    const low: string[] = []
    for (const theme of THEMES) {
      for (const backdrop of ['surface', 'surface-2']) {
        const text = painted(buttons[0], 'text', theme)!
        const ratio = contrast(theme.colours[text], theme.colours[backdrop])
        if (ratio < 4.5) low.push(`${theme.name} on ${backdrop}: ${ratio.toFixed(2)}:1`)
      }
    }
    expect(low).toEqual([])
  })
})
