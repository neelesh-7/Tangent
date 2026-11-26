/**
 * Checked checkboxes, radios and on/off switches on the student pages stay visible in both themes
 * (WCAG 1.4.11, 3:1). The native controls take their fill from the global rule in index.css; the
 * switches, the multiple-choice letters and the Settings choices draw their own, and so does the
 * on-screen math keyboard. The dashboard's controls have their own test (admin/contrast.test.ts).
 */
import { describe, expect, it } from 'vitest'
// vitest returns these files' real text only because vite.config.ts lists them under test.css.include
import mathCss from './components/math/math-input.css?raw'
import css from './index.css?raw'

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

/** The `--color-*: #hex` values declared inside the first block that opens with `opener`. */
function block(opener: string): Record<string, string> {
  const start = css.indexOf(opener)
  if (start < 0) throw new Error(`index.css has no "${opener}" block`)
  const body = css.slice(start, css.indexOf('\n  }', start))
  return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
}
const LIGHT = block('@theme {')
// dark mode is declared twice, once for the Dark setting and once for a dark device on System; test both
const THEMES = [
  { name: 'light', dark: false, colours: LIGHT },
  { name: 'dark', dark: true, colours: { ...LIGHT, ...block(":root[data-theme='dark'] {") } },
  { name: 'dark (device setting)', dark: true, colours: { ...LIGHT, ...block(":root:not([data-theme='light']) {") } },
]
function colour(colours: Record<string, string>, name: string): string {
  const hex = colours[name]
  if (!hex) throw new Error(`--color-${name} is not a hex token in index.css`)
  return hex
}

// the checked fill in each theme: brand-600 is about 2.5:1 on the dark surfaces, so dark mode takes brand-400
const FILL = { light: 'brand-600', dark: 'brand-400' }

describe('native checkboxes and radios', () => {
  it('take brand-600, and brand-400 in dark mode, from the global rule', () => {
    const rule = /input\[type='checkbox'\],\s*input\[type='radio'\],\s*progress\s*\{([\s\S]*?)\n {2}\}/.exec(css)?.[1]
    expect(rule, 'the global form-control rule in index.css').toBeDefined()
    expect(rule).toMatch(new RegExp(`^\\s*accent-color: var\\(--color-${FILL.light}\\);`))
    expect(rule).toMatch(new RegExp(`@variant dark \\{\\s*accent-color: var\\(--color-${FILL.dark}\\);\\s*\\}`))
  })

  it('fill at 3:1 against the page, a card and every answer state they sit on, with a tick that stands out', () => {
    for (const theme of THEMES) {
      const fillName = theme.dark ? FILL.dark : FILL.light
      const fill = colour(theme.colours, fillName)
      // the Notes check-yourself choices: unpicked, picked (brand-50), then right or not quite
      for (const bg of ['canvas', 'surface', 'surface-2', 'brand-50', 'success-soft', 'warning-soft']) {
        expect(contrast(fill, colour(theme.colours, bg)), `${theme.name}: ${fillName} on ${bg}`).toBeGreaterThanOrEqual(3)
      }
      // the browser draws the tick or dot white or near-black, whichever suits the fill's lightness
      expect(Math.max(contrast(fill, '#ffffff'), contrast(fill, '#202124')), `${theme.name}: tick on ${fillName}`).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('on/off switches', () => {
  const sources = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.*', '!./admin/**'], { query: '?raw', import: 'default', eager: true })
  const switches = Object.entries(sources).filter(([, text]) => text.includes('role="switch"'))
  const pair = `bg-${FILL.light} dark:bg-${FILL.dark}`

  it('fill their track with the pair that reads in both themes', () => {
    // the files that have them today, so a change in how they are written can't make this pass on nothing
    expect(switches.map(([file]) => file)).toEqual(
      expect.arrayContaining(['./components/lesson/Transcript.tsx', './components/progress/SettingControls.tsx', './pages/SettingsPage.tsx']),
    )
    for (const [file, text] of switches) {
      expect(text, file).toContain(`'${pair}'`)
      expect(text, `${file}: a track with brand-600 and no dark fill`).not.toMatch(new RegExp(`'bg-${FILL.light}'`))
    }
  })

  it('keep the track at 3:1 against the page and the thumb at 3:1 against the track', () => {
    for (const theme of THEMES) {
      const fill = colour(theme.colours, theme.dark ? FILL.dark : FILL.light)
      for (const bg of ['canvas', 'surface', 'surface-2']) {
        expect(contrast(fill, colour(theme.colours, bg)), `${theme.name}: track on ${bg}`).toBeGreaterThanOrEqual(3)
      }
      // Settings draws the thumb in the surface colour, the transcript's Follow video switch in white
      for (const thumb of [colour(theme.colours, 'surface'), '#ffffff']) {
        expect(contrast(fill, thumb), `${theme.name}: thumb ${thumb} on the track`).toBeGreaterThanOrEqual(3)
      }
    }
  })
})

describe('drawn stand-ins for hidden radios', () => {
  const sources = import.meta.glob<string>(['./components/problem/ChoiceInput.tsx', './components/progress/SettingControls.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true,
  })

  it('fill the picked multiple-choice letter with the pair, and keep the letter readable on it', () => {
    // practice, unit tests and the exam: the radio is sr-only and this letter badge shows the pick
    expect(sources['./components/problem/ChoiceInput.tsx']).toContain(
      `state === 'selected' && 'border-${FILL.light} bg-${FILL.light} text-on-brand dark:border-${FILL.dark} dark:bg-${FILL.dark} dark:text-canvas'`,
    )
    for (const theme of THEMES) {
      const fill = colour(theme.colours, theme.dark ? FILL.dark : FILL.light)
      // the picked answer's tinted box, and the card around it
      for (const bg of ['brand-50', 'surface']) {
        expect(contrast(fill, colour(theme.colours, bg)), `${theme.name}: badge on ${bg}`).toBeGreaterThanOrEqual(3)
      }
      // a 14px bold letter is normal-size text: 4.5:1 (white on brand-400 is only 3.5:1, hence text-canvas)
      const letter = colour(theme.colours, theme.dark ? 'canvas' : 'on-brand')
      expect(contrast(letter, fill), `${theme.name}: letter on the badge`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('ring the chosen Settings option in dark mode, where its fill is 1.1:1 against the group', () => {
    expect(sources['./components/progress/SettingControls.tsx']).toContain(
      `checked ? 'bg-surface text-ink shadow-card dark:ring-1 dark:ring-${FILL.dark}' : 'text-muted hover:text-ink'`,
    )
    for (const theme of THEMES.filter((t) => t.dark)) {
      // the ring sits between the chosen option (surface) and the group's box (surface-2)
      for (const bg of ['surface', 'surface-2']) {
        expect(contrast(colour(theme.colours, FILL.dark), colour(theme.colours, bg)), `${theme.name}: ring on ${bg}`).toBeGreaterThanOrEqual(3)
      }
    }
  })
})

describe('the on-screen math keyboard', () => {
  it('labels the chosen tab in brand-400 on its dark keyboard, which follows the device setting', () => {
    expect(mathCss).toMatch(/@media \(prefers-color-scheme: dark\) \{\s*\.ML__keyboard \{\s*--keyboard-toolbar-text-active: var\(--color-brand-400\);\s*\}/)
    // MathLive's dark keyboard background is #151515; the label is text, so 4.5:1
    expect(contrast(colour(LIGHT, 'brand-400'), '#151515')).toBeGreaterThanOrEqual(4.5)
  })
})
