/**
 * Checked checkboxes, radios and on/off switches on the student pages stay visible in both themes
 * (WCAG 1.4.11, 3:1). The native controls take their fill from the global rule in index.css; the
 * switches, the multiple-choice letters, the chosen chip in a group of choices (Settings, Account,
 * pill tabs) draw their own, and so does the on-screen math keyboard. The dashboard's controls have
 * their own test (admin/contrast.test.ts).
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

// the checked fill in each theme: white (brand-600) on the grey theme; on graphite a white box would glare,
// so dark mode takes brand-400, a mid grey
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

  /** The thumb's colour classes, read from the first `size-N rounded-full` span after the switch's role. */
  function thumbClasses(text: string): string[] {
    const after = text.slice(text.indexOf('role="switch"'))
    const literal = /'([^']*\bsize-\d+ rounded-full\b[^']*)'/.exec(after)?.[1] ?? ''
    return literal.split(' ').filter((c) => /^(dark:)?bg-/.test(c))
  }
  /** The colour a thumb paints in a theme: its dark: class wins in dark mode. */
  function thumbColour(classes: string[], theme: (typeof THEMES)[number]): string {
    const name = ((theme.dark && classes.find((c) => c.startsWith('dark:'))) || classes.find((c) => !c.startsWith('dark:')) || '').replace(/^(dark:)?bg-/, '')
    if (name === 'white') return '#ffffff'
    if (name === 'black') return '#000000'
    return colour(theme.colours, name)
  }

  it('keep the track at 3:1 against the page and the thumb at 3:1 against the track', () => {
    // Settings draws the thumb in the surface colour, the transcript's Follow video switch in white
    expect(switches.map(([file, text]) => `${file}: ${thumbClasses(text).join(' ')}`)).toEqual(
      expect.arrayContaining([expect.stringMatching(/Transcript\.tsx: bg-/), expect.stringMatching(/SettingControls\.tsx: bg-surface$/)]),
    )
    const low: string[] = []
    for (const theme of THEMES) {
      const fill = colour(theme.colours, theme.dark ? FILL.dark : FILL.light)
      for (const bg of ['canvas', 'surface', 'surface-2']) {
        expect(contrast(fill, colour(theme.colours, bg)), `${theme.name}: track on ${bg}`).toBeGreaterThanOrEqual(3)
      }
      for (const [file, text] of switches) {
        const thumb = thumbColour(thumbClasses(text), theme)
        const ratio = contrast(fill, thumb)
        if (ratio < 3) low.push(`${theme.name}: ${file} thumb ${thumb} on the track (${fill}) is ${ratio.toFixed(2)}:1`)
      }
    }
    expect(low).toEqual([])
  })
})

describe('drawn stand-ins for hidden radios', () => {
  const sources = import.meta.glob<string>(['./components/problem/ChoiceInput.tsx'], {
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

})

/**
 * What shows a chip is the chosen one in a theme: its ring, else its border, else its fill, read from
 * the chip's class literal (a dark: class wins in dark mode; solid colours only, so ring-white/20 does
 * not count). `fill` is the chip's own background, the colour a ring or border sits against inside.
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

describe('the chosen option in a group of choices', () => {
  // The Settings choices, the Sign in / Create account tabs and the pill tabs: the chosen chip is
  // bg-surface in a bg-surface-2 group (1.1:1 apart in both themes), and in grey the text cue is gone
  // too (ink and muted are both near white). So the chip needs a ring, border or fill of its own at
  // 3:1 against the chip and the group, in every theme (WCAG 1.4.11 counts states).
  const sources = import.meta.glob<string>(['./components/progress/SettingControls.tsx', './components/account/AccountForm.tsx', './components/ui/Tabs.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true,
  })
  const GROUPS = [
    { file: './components/progress/SettingControls.tsx', chosen: /checked \? '([^']*)'/, group: 'surface-2' },
    { file: './components/account/AccountForm.tsx', chosen: /mode === m \? '([^']*)'/, group: 'surface-2' },
    { file: './components/ui/Tabs.tsx', chosen: /variant === 'pill'\s*\?\s*cx\('[^']*',\s*selected \? '([^']*)'/, group: 'surface-2' },
  ]

  it('marks the chosen chip at 3:1 against the chip and the group, in every theme', () => {
    const low: string[] = []
    for (const { file, chosen, group } of GROUPS) {
      const literal = chosen.exec(sources[file] ?? '')?.[1]
      expect(literal, `${file}: the chosen chip's classes`).toBeDefined()
      for (const theme of THEMES) {
        const mark = chosenMark(literal ?? '', theme.dark)
        if (!mark) {
          low.push(`${theme.name}: ${file} has no ring, border or fill on the chosen chip`)
          continue
        }
        const hex = (name: string) => (name === 'white' ? '#ffffff' : name === 'black' ? '#000000' : colour(theme.colours, name))
        for (const bg of mark.kind === 'fill' ? [group] : [mark.fill ?? group, group]) {
          const ratio = contrast(hex(mark.colour), hex(bg))
          if (ratio < 3) low.push(`${theme.name}: ${file} ${mark.kind} ${mark.colour} on ${bg} is ${ratio.toFixed(2)}:1`)
        }
      }
    }
    expect(low).toEqual([])
  })
})

describe('the on-screen math keyboard', () => {
  // MathLive draws its keyboard light or dark from the device setting, not the site's theme, on its own plates
  const PLATE = { light: '#cacfd7', dark: '#151515' }
  const vars = (body: string | undefined) =>
    Object.fromEntries([...(body ?? '').matchAll(/--keyboard-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim().toLowerCase()]))
  const light = vars(/\.ML__keyboard \{([^}]*)\}/.exec(mathCss)?.[1])
  const dark = { ...light, ...vars(/@media \(prefers-color-scheme: dark\) \{\s*\.ML__keyboard \{([^}]*)\}/.exec(mathCss)?.[1]) }
  const KEYBOARDS = [
    { name: 'light keyboard', plate: PLATE.light, colours: light },
    { name: 'dark keyboard', plate: PLATE.dark, colours: dark },
  ]

  it('takes fixed colours for both keyboards (a site token follows the site theme, not the keyboard)', () => {
    for (const kb of KEYBOARDS) {
      expect(kb.colours['accent-color'], kb.name).toMatch(/^#[0-9a-f]{6}$/)
      expect(kb.colours['toolbar-text-active'], kb.name).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('labels the chosen tab at 4.5:1 on each keyboard', () => {
    for (const kb of KEYBOARDS) {
      expect(contrast(kb.colours['toolbar-text-active'], kb.plate), kb.name).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps the labels on pressed keys and the return key (white and #ddd on the accent) at 4.5:1', () => {
    for (const kb of KEYBOARDS) {
      for (const label of ['#ffffff', '#dddddd']) {
        expect(contrast(label, kb.colours['accent-color']), `${kb.name}: ${label}`).toBeGreaterThanOrEqual(4.5)
      }
    }
    // and the accented keys stand out from the light plate
    expect(contrast(light['accent-color'], PLATE.light)).toBeGreaterThanOrEqual(3)
  })
})
