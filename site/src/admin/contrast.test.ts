/**
 * Non-text contrast (WCAG 1.4.11, 3:1) for the admin's small colour marks in both themes: the home
 * page's status tiles and stat card tiles, the fill of every checked checkbox and radio, what shows
 * the current page in the sidebar, the current analytics tab, the transcript's current cue and the
 * chosen filter, the analytics charts' series marks on the redesign's surfaces, and the text on a
 * chosen filter's pill and on the count pills.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
// vitest returns the stylesheet's real text only because vite.config.ts lists it under test.css.include
import css from '../index.css?raw'
import { TONES } from './analytics/chartTones'
import { FIXTURE_DAY, makeJob } from './home/fixtures'
import { HomeView } from './home/HomePage'

interface Theme {
  name: string
  dark: boolean
  colours: Record<string, string>
}

// Copied from the tokens in index.css, and checked against it below ('the copy of the tokens').
// Only the colours these marks and their backgrounds use; a mark on any other token stops the test.
const LIGHT: Theme = {
  name: 'light',
  dark: false,
  colours: {
    canvas: '#6e6e6e',
    surface: '#676767',
    'surface-2': '#5f5f5f',
    'brand-50': '#585858',
    ink: '#ffffff',
    faint: '#f2f2f2',
    muted: '#f4f4f4',
    'line-strong': '#474747',
    field: '#d6d6d6',
    'brand-200': '#8a8a8a',
    'brand-400': '#c8c8c8',
    'brand-600': '#ffffff',
    'on-brand': '#6e6e6e',
    'accent-500': '#0a0a0a',
    'accent-700': '#f1f1f1',
    success: '#c6ffde',
    danger: '#ffeef0',
    warning: '#fff2c9',
    'success-soft': '#346046',
    'danger-soft': '#82464b',
    'warning-soft': '#645636',
    'success-mark': '#6be6a4',
    'danger-mark': '#ffb5bc',
    'warning-mark': '#ffc23d',
  },
}
const DARK: Theme = {
  name: 'dark',
  dark: true,
  colours: {
    ...LIGHT.colours,
    canvas: '#141414',
    surface: '#1c1c1c',
    'surface-2': '#242424',
    'brand-50': '#2a2a2a',
    faint: '#a3a3a3',
    muted: '#b8b8b8',
    'line-strong': '#404040',
    field: '#767676',
    'brand-200': '#4f4f4f',
    'brand-400': '#8f8f8f',
    'on-brand': '#141414',
    'accent-500': '#c2c2c2',
    success: '#3fcf8e',
    danger: '#ff6b72',
    warning: '#ffb84d',
    'success-soft': '#0f2a20',
    'danger-soft': '#331517',
    'warning-soft': '#33240f',
    'success-mark': '#3fcf8e',
    'danger-mark': '#ff6b72',
    'warning-mark': '#ffb84d',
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
  if (name === 'white') return '#ffffff'
  if (name === 'black') return '#000000'
  const hex = theme.colours[name]
  if (!hex) throw new Error(`--color-${name} is not in this test's copy of the tokens: add it from index.css`)
  return hex
}

describe('the copy of the tokens', () => {
  /** The `--color-*: #hex` values declared inside the first block of index.css that opens with `opener`. */
  function block(opener: string): Record<string, string> {
    const start = css.indexOf(opener)
    if (start < 0) throw new Error(`index.css has no "${opener}" block`)
    const body = css.slice(start, css.indexOf('\n  }', start))
    return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
  }

  it('matches index.css in both themes', () => {
    const light = block('@theme {')
    const real = { light, dark: { ...light, ...block(":root[data-theme='dark'] {") } }
    for (const theme of THEMES) {
      const source = theme.dark ? real.dark : real.light
      expect(theme.colours, theme.name).toEqual(Object.fromEntries(Object.keys(theme.colours).map((name) => [name, source[name]])))
    }
  })
})

describe('status tiles on the dashboard home', () => {
  // one job per status the dashboard shows, each tone among them (rejected is the hollow one)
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
  const tiles = [...html.matchAll(/<span aria-hidden="true" class="grid size-9 shrink-0 place-items-center rounded-lg ([^"]*)">(<svg.*?<\/svg>)<\/span>/g)].map((m) => ({
    classes: m[1],
    icon: m[2],
  }))

  /** The colour a tile's classes give `prefix` (bg, text or border) in a theme: a dark: class wins in dark mode; null for none. */
  function tone(classes: string, prefix: 'bg' | 'text' | 'border', theme: Theme): string | null {
    const named = classes
      .split(' ')
      .map((c) => new RegExp(`^(dark:)?${prefix}-([a-z][\\w-]*)$`).exec(c))
      .filter((m): m is RegExpExecArray => m !== null)
    const pick = (theme.dark ? named.find((m) => m[1]) : undefined) ?? named.find((m) => !m[1])
    return pick ? colour(theme, pick[2]) : null
  }

  it('draws one tile per job, each tone its own tint and each status its own icon', () => {
    expect(tiles).toHaveLength(statuses.length)
    expect(new Set(tiles.map((t) => t.classes)).size).toBe(statuses.length)
    expect(new Set(tiles.map((t) => t.icon)).size).toBe(statuses.length)
    // the job waiting on you is the white tile, as the redesign's pills are white
    expect(tiles[statuses.indexOf('ready_for_review')].classes.split(' ')).toEqual(expect.arrayContaining(['bg-brand-600', 'text-on-brand']))
  })

  it('keeps every icon at 3:1 against its tile, in both themes', () => {
    const low: string[] = []
    for (const theme of THEMES) {
      for (const { classes } of tiles) {
        const icon = tone(classes, 'text', theme)
        if (!icon) throw new Error(`no icon colour in "${classes}"`)
        const fill = tone(classes, 'bg', theme)
        // a hollow tile shows the panel, or the row's hover fill, through it
        for (const bg of fill ? [fill] : [colour(theme, 'surface'), colour(theme, 'surface-2')]) {
          const ratio = contrast(icon, bg)
          if (ratio < 3) low.push(`${theme.name}: "${classes}" icon on ${bg} is ${ratio.toFixed(2)}:1`)
        }
      }
    }
    expect(low).toEqual([])
  })

  it('outlines a hollow tile at 3:1 against the panel and the row hover, in both themes', () => {
    const hollow = tiles.filter(({ classes }) => !classes.split(' ').some((c) => c.startsWith('bg-')))
    expect(hollow).toHaveLength(1)
    for (const theme of THEMES) {
      for (const { classes } of hollow) {
        const border = tone(classes, 'border', theme)
        if (!border) throw new Error(`no border colour in "${classes}"`)
        for (const bg of ['surface', 'surface-2']) expect(contrast(border, colour(theme, bg)), `${theme.name}: "${classes}" on ${bg}`).toBeGreaterThanOrEqual(3)
      }
    }
  })
})

describe('the stat cards’ icon tiles and the count pills', () => {
  const sources = import.meta.glob<string>(['./home/HomePage.tsx', './parts.tsx'], { query: '?raw', import: 'default', eager: true })
  const literal = (file: string, re: RegExp) => re.exec(sources[file] ?? '')?.[1] ?? ''

  it('draws each stat card’s icon at 3:1 on its tile, in both themes', () => {
    const tile = literal('./home/HomePage.tsx', /const STAT_TILE_CLASS = '([^']*)'/).split(' ')
    const fill = tile.find((c) => c.startsWith('bg-'))?.slice(3)
    const icon = tile.find((c) => c.startsWith('text-'))?.slice(5)
    expect([fill, icon]).toEqual(['brand-50', 'ink'])
    for (const theme of THEMES) {
      expect(contrast(colour(theme, icon ?? ''), colour(theme, fill ?? '')), theme.name).toBeGreaterThanOrEqual(3)
    }
  })

  it('sets a count in a white pill, its digits at 4.5:1 in both themes', () => {
    const pill = literal('./parts.tsx', /export const countPillClass =\s*'([^']*)'/).split(' ')
    expect(pill).toEqual(expect.arrayContaining(['rounded-full', 'bg-brand-600', 'text-on-brand']))
    for (const theme of THEMES) {
      expect(colour(theme, 'brand-600'), theme.name).toBe('#ffffff')
      expect(contrast(colour(theme, 'on-brand'), colour(theme, 'brand-600')), theme.name).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('checkboxes and radios in the admin', () => {
  // the checked fill: brand-600 (white) on the grey theme; on graphite a white box would glare, so dark mode takes brand-400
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

/**
 * What shows an item is the current or chosen one in a theme: its ring, else its border, else its fill,
 * read from the item's class literal (a dark: class wins in dark mode; solid colours only). `fill` is
 * the item's own background, the colour a ring or border sits against inside.
 */
function chosenMark(literal: string, dark: boolean): { kind: 'ring' | 'border' | 'fill'; colour: string; fill: string | null } | null {
  const pick = (read: (utility: string) => string | null): string | null => {
    const hits = literal
      .split(/\s+/)
      .filter((c) => c && (!c.startsWith('dark:') || dark))
      .map((c) => ({ dark: c.startsWith('dark:'), value: c.includes(':') && !c.startsWith('dark:') ? null : read(c.replace(/^dark:/, '')) }))
      .filter((h) => h.value !== null)
    return (hits.find((h) => h.dark) ?? hits[0])?.value ?? null
  }
  const width = /^border(-[trblxyse])?(-\d+)?$/
  const ring = pick((u) => (/^ring(-\d+)?$/.test(u) ? u : null)) && pick((u) => /^ring-(?!inset$|offset)([a-z][\w-]*)$/.exec(u)?.[1] ?? null)
  const border = pick((u) => (width.test(u) ? u : null)) && pick((u) => (width.test(u) ? null : (/^border(?:-[trblxyse])?-([a-z][\w-]*)$/.exec(u)?.[1] ?? null)))
  const fill = pick((u) => /^bg-([a-z][\w-]*)$/.exec(u)?.[1] ?? null)
  if (ring) return { kind: 'ring', colour: ring, fill }
  if (border) return { kind: 'border', colour: border, fill }
  return fill ? { kind: 'fill', colour: fill, fill } : null
}

describe('the current page in the sidebar, the current tab and cue, and the chosen filter', () => {
  // A tint alone can't show a state here: brand-50 and surface-2 sit 1.1 to 1.4:1 from the panels and
  // the page in both themes, with near-white text either way. So the item needs a ring, border or
  // fill of its own at 3:1 against the item and what it sits on, in both themes (WCAG 1.4.11 counts
  // states): the sidebar's left bar (on the page colour), the tab's underline (on the page), the
  // transcript cue's left bar (on a panel) and the filters' white pills (on the filter panel).
  const sources = import.meta.glob<string>(['./AdminSidebar.tsx', './analytics/Filters.tsx', './analytics/AnalyticsPage.tsx', './TranscriptPanel.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true,
  })
  const CHOSEN = [
    { what: 'the current page', file: './AdminSidebar.tsx', chosen: /current \? '([^']*)'/, panel: 'canvas' },
    { what: 'the current analytics tab', file: './analytics/AnalyticsPage.tsx', chosen: /^\s+active \? '([^']*)'/m, panel: 'canvas' },
    { what: 'the cue playing now', file: './TranscriptPanel.tsx', chosen: /i === current \? '([^']*)'/, panel: 'surface' },
    { what: 'the chosen date range', file: './analytics/Filters.tsx', chosen: /active \? '([^']*)'/, panel: 'surface' },
    { what: 'the chosen source', file: './analytics/Filters.tsx', chosen: /filters\.source === value \? '([^']*)'/, panel: 'surface' },
  ]

  it('marks each at 3:1 against the item and the panel, in both themes', () => {
    const low: string[] = []
    for (const { what, file, chosen, panel } of CHOSEN) {
      const literal = chosen.exec(sources[file] ?? '')?.[1]
      expect(literal, `${file}: ${what}`).toBeDefined()
      for (const theme of THEMES) {
        const mark = chosenMark(literal ?? '', theme.dark)
        if (!mark) {
          low.push(`${theme.name}: ${what} (${file}) has no ring, border or fill`)
          continue
        }
        for (const bg of mark.kind === 'fill' ? [panel] : [mark.fill ?? panel, panel]) {
          const ratio = contrast(colour(theme, mark.colour), colour(theme, bg))
          if (ratio < 3) low.push(`${theme.name}: ${what} (${file}) ${mark.kind} ${mark.colour} on ${bg} is ${ratio.toFixed(2)}:1`)
        }
      }
    }
    expect(low).toEqual([])
  })
})

describe('the chosen filter pill', () => {
  const filters = import.meta.glob<string>('./analytics/Filters.tsx', { query: '?raw', import: 'default', eager: true })['./analytics/Filters.tsx'] ?? ''

  it('takes the page grey on its white fill, at 4.5:1 or more in both themes', () => {
    const literals = [/active \? '([^']*)'/, /filters\.source === value \? '([^']*)'/].map((re) => re.exec(filters)?.[1] ?? '')
    for (const literal of literals) {
      const fill = /(?:^|\s)bg-([a-z][\w-]*)/.exec(literal)?.[1]
      const text = /(?:^|\s)text-([a-z][\w-]*)/.exec(literal)?.[1]
      expect(fill, literal).toBe('brand-600')
      expect(text, literal).toBe('on-brand')
      for (const theme of THEMES) expect(contrast(colour(theme, text ?? ''), colour(theme, fill ?? '')), `${theme.name}: ${literal}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('the analytics charts on the redesign surfaces', () => {
  /** The token a utility names in a theme (a dark: class wins in dark mode), e.g. bg-brand-600. */
  function token(classes: string, prefix: 'bg' | 'stroke', theme: Theme): string {
    const utility = prefix === 'bg' ? /^(dark:)?bg-([a-z][\w-]*?)(?:\/\d+)?$/ : /^(dark:)?stroke-([a-z][\w-]*?)(?:\/\d+)?$/
    const hits = classes
      .split(' ')
      .map((c) => utility.exec(c))
      .filter((m): m is RegExpExecArray => m !== null)
    const pick = (theme.dark ? hits.find((m) => m[1]) : undefined) ?? hits.find((m) => !m[1])
    if (!pick) throw new Error(`no ${prefix}- class in "${classes}"`)
    return pick[2]
  }

  it('draws every series mark at 3:1 against the panel, a bar track (surface-2) and the page, in both themes', () => {
    const low: string[] = []
    for (const theme of THEMES) {
      for (const [i, tone] of TONES.entries()) {
        const fill = token(tone.bg, 'bg', theme)
        // the line is drawn in the same colour as the legend, the point and the bars
        expect(token(tone.stroke, 'stroke', theme), `series ${i + 1}`).toBe(fill)
        for (const bg of ['surface', 'surface-2', 'canvas']) {
          const ratio = contrast(colour(theme, fill), colour(theme, bg))
          if (ratio < 3) low.push(`${theme.name}: series ${i + 1} (${fill}) on ${bg} is ${ratio.toFixed(2)}:1`)
        }
      }
    }
    expect(low).toEqual([])
  })

  it('tells the second series from the first by its dash and its point, not by colour alone', () => {
    expect(TONES.length).toBeGreaterThanOrEqual(2)
    const [first, second] = TONES
    expect(first.dash).toBeUndefined()
    expect(second.dash).toMatch(/^\d+ \d+$/)
    expect(second.point).not.toBe(first.point)
    // and by colour too, in both themes
    for (const theme of THEMES) {
      expect(token(first.bg, 'bg', theme), theme.name).not.toBe(token(second.bg, 'bg', theme))
    }
  })
})
