/**
 * The Days active calendar on My progress: its five shades (empty to busiest) step up in lightness
 * in both themes, each step far enough from the last to tell apart, with the busiest at text
 * contrast on the page; every active day stands apart from the page and from an empty day at 3:1
 * by its fill or its ring; and a day's shade follows its question count.
 */
import { describe, expect, it } from 'vitest'
// vitest returns the file's real text only because vite.config.ts lists it under test.css.include
import css from '../../index.css?raw'
import { ACTIVITY_LEVELS, activityLevel } from './activityLevels'

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/** The `--color-*: #hex` values declared inside the first block that opens with `opener`. */
function block(opener: string): Record<string, string> {
  const start = css.indexOf(opener)
  if (start < 0) throw new Error(`index.css has no "${opener}" block`)
  const body = css.slice(start, css.indexOf('\n  }', start))
  return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
}
const LIGHT = block('@theme {')
const THEMES = [
  { name: 'light', dark: false, colours: LIGHT },
  { name: 'dark', dark: true, colours: { ...LIGHT, ...block(":root[data-theme='dark'] {") } },
  { name: 'dark (device setting)', dark: true, colours: { ...LIGHT, ...block(":root:not([data-theme='light']) {") } },
]

/** The fill a shade's classes paint in a theme: its dark: class wins in dark mode. */
function fill(classes: string, theme: (typeof THEMES)[number]): string {
  const list = classes.split(/\s+/)
  const pick = (theme.dark && list.find((c) => c.startsWith('dark:bg-'))) || list.find((c) => c.startsWith('bg-'))
  const name = (pick ?? '').replace(/^(dark:)?bg-/, '')
  const hex = theme.colours[name]
  if (!hex) throw new Error(`${classes}: --color-${name} is not a hex token`)
  return hex
}

/** The colour of a shade's ring in a theme (its dark: classes win in dark mode), or null when it has none. */
function ring(classes: string, theme: (typeof THEMES)[number]): string | null {
  const list = classes.split(/\s+/)
  const pick = (re: RegExp) => (theme.dark && list.find((c) => re.test(c) && c.startsWith('dark:'))) || list.find((c) => re.test(c) && !c.includes(':'))
  const width = pick(/^(dark:)?ring(-\d+)?$/)
  if (!width || /-0$/.test(width)) return null
  const colour = pick(/^(dark:)?ring-(?!inset$|\d+$)[\w-]+$/)
  const name = (colour ?? '').replace(/^(dark:)?ring-/, '')
  const hex = theme.colours[name]
  if (!hex) throw new Error(`${classes}: its ring has no hex token colour (${colour ?? 'none'})`)
  return hex
}

describe('the Days active shades', () => {
  it('are the monochrome scale the redesign asked for: brand-200, -300, -400 and -600 in the grey theme', () => {
    expect(ACTIVITY_LEVELS).toHaveLength(5)
    expect(ACTIVITY_LEVELS.slice(1).map((c) => c.split(' ')[0])).toEqual(['bg-brand-200', 'bg-brand-300', 'bg-brand-400', 'bg-brand-600'])
  })

  it('get lighter at every step in every theme, each step at least 1.2:1 from the last', () => {
    const low: string[] = []
    for (const theme of THEMES) {
      const lum = ACTIVITY_LEVELS.map((c) => luminance(fill(c, theme)))
      for (let i = 1; i < lum.length; i++) {
        const step = ratio(lum[i], lum[i - 1])
        if (lum[i] <= lum[i - 1] || step < 1.2) low.push(`${theme.name}: level ${i - 1} → ${i} is ${step.toFixed(2)}:1`)
      }
    }
    expect(low).toEqual([])
  })

  it('show any activity apart from the page, and the busiest day at 4.5:1 on it', () => {
    for (const theme of THEMES) {
      const page = luminance(theme.colours.canvas)
      for (const shade of ACTIVITY_LEVELS.slice(1)) {
        expect(ratio(luminance(fill(shade, theme)), page), `${theme.name}: ${shade} on the page`).toBeGreaterThanOrEqual(1.4)
      }
      expect(ratio(luminance(fill(ACTIVITY_LEVELS[4], theme)), page), `${theme.name}: the busiest shade`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('tell every active day from the page and from an empty day at 3:1 (WCAG 1.4.11), by its fill or its ring', () => {
    const low: string[] = []
    for (const theme of THEMES) {
      const grounds = [
        ['the page', theme.colours.canvas],
        ['an empty day', fill(ACTIVITY_LEVELS[0], theme)],
      ] as const
      ACTIVITY_LEVELS.slice(1).forEach((shade, i) => {
        const edges = [fill(shade, theme), ring(shade, theme)].filter((hex): hex is string => hex !== null)
        for (const [ground, hex] of grounds) {
          const best = Math.max(...edges.map((edge) => ratio(luminance(edge), luminance(hex))))
          if (best < 3) low.push(`${theme.name}: level ${i + 1} on ${ground} is ${best.toFixed(2)}:1`)
        }
      })
    }
    expect(low).toEqual([])
  })

  it('reads each ring as the test expects: the field colour where a fill is under 3:1, none where it is off', () => {
    const [light, dark] = THEMES
    expect(ring(ACTIVITY_LEVELS[1], light)).toBe(light.colours.field)
    expect(ring(ACTIVITY_LEVELS[1], dark)).toBe(dark.colours.field)
    expect(ring(ACTIVITY_LEVELS[2], light)).toBe(light.colours.field)
    expect(ring(ACTIVITY_LEVELS[2], dark)).toBeNull()
    expect(ring(ACTIVITY_LEVELS[4], light)).toBeNull()
  })

  it('give a day its shade by the questions answered (a video alone counts as active)', () => {
    expect(activityLevel(undefined)).toBe(0)
    expect(activityLevel({ questions: 0, videos: 0 })).toBe(0)
    expect(activityLevel({ questions: 0, videos: 1 })).toBe(1)
    expect(activityLevel({ questions: 4, videos: 0 })).toBe(1)
    expect(activityLevel({ questions: 5, videos: 0 })).toBe(2)
    expect(activityLevel({ questions: 15, videos: 0 })).toBe(3)
    expect(activityLevel({ questions: 30, videos: 0 })).toBe(4)
  })
})
