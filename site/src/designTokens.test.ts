/**
 * The colour tokens in index.css keep their contrast promises in all three theme blocks: the grey
 * theme (@theme), graphite when the Dark setting is on, and graphite on a dark device with the
 * System setting. Text roles are 4.5:1 (WCAG 1.4.3), form-field borders and marks that carry
 * meaning 3:1 (WCAG 1.4.11). The video player's fixed colours hold on its black chrome, the hue marks
 * stay apart from white and each other, and the components never paint white on the white brand or
 * use accent-400 as a mark on the page. The pages also keep the browser chrome and the fonts in step.
 */
import { describe, expect, it } from 'vitest'
import adminHtml from '../admin.html?raw'
import indexHtml from '../index.html?raw'
import manifest from '../public/site.webmanifest?raw'
// vitest returns the stylesheet's real text only because vite.config.ts lists it under test.css.include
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
/** `fg` at `alpha` over `bg`, as one hex (a translucent layer as the eye sees it). */
function over(fg: string, alpha: number, bg: string): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16)
  return `#${[1, 3, 5].map((i) => Math.round(channel(fg, i) * alpha + channel(bg, i) * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`
}
/** CIELAB (D65) of an sRGB hex, for how far apart two hues look, which luminance alone can't say. */
function lab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116)
  const [x, y, z] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883].map(f)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
/** CIE76 colour difference: about 2 is the smallest a viewer notices; 20 or more reads as another colour. */
function deltaE(a: string, b: string): number {
  const [p, q] = [lab(a), lab(b)]
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
}

/** The `--<prefix>*: #hex` values declared inside the first block that opens with `opener`. */
function block(opener: string, prefix = '--color-'): Record<string, string> {
  const start = css.indexOf(opener)
  if (start < 0) throw new Error(`index.css has no "${opener}" block`)
  const body = css.slice(start, css.indexOf('\n  }', start))
  const re = new RegExp(`${prefix}([\\w-]+):\\s*(#[0-9a-f]{6});`, 'gi')
  return Object.fromEntries([...body.matchAll(re)].map((m) => [m[1], m[2].toLowerCase()]))
}

const LIGHT = block('@theme {')
const DARK_SETTING = block(":root[data-theme='dark'] {")
const DARK_DEVICE = block(":root:not([data-theme='light']) {")
const THEMES = [
  { name: 'grey', dark: false, colours: LIGHT },
  { name: 'graphite', dark: true, colours: { ...LIGHT, ...DARK_SETTING } },
  { name: 'graphite (device setting)', dark: true, colours: { ...LIGHT, ...DARK_DEVICE } },
]
type Theme = (typeof THEMES)[number]

function colour(theme: Theme, name: string): string {
  const hex = theme.colours[name]
  if (!hex) throw new Error(`--color-${name} is not a hex token in index.css`)
  return hex
}

/** Every pair below `min`, as readable lines, so a failure names them all at once. */
function below(min: number, pairs: Array<[theme: Theme, fg: string, bg: string]>): string[] {
  return pairs
    .map(([theme, fg, bg]) => {
      const a = fg.startsWith('#') ? fg : colour(theme, fg)
      const b = bg.startsWith('#') ? bg : colour(theme, bg)
      return { line: `${theme.name}: ${fg} on ${bg}`, ratio: contrast(a, b) }
    })
    .filter(({ ratio }) => ratio < min)
    .map(({ line, ratio }) => `${line} is ${ratio.toFixed(2)}:1`)
}

/** Every pairing of `fgs` with `bgs` in every theme. */
function grid(fgs: (theme: Theme) => string[], bgs: (theme: Theme) => string[]): Array<[Theme, string, string]> {
  return THEMES.flatMap((theme) => fgs(theme).flatMap((fg) => bgs(theme).map((bg): [Theme, string, string] => [theme, fg, bg])))
}

const PAGE = ['canvas', 'surface', 'surface-2']
const TEXT = ['ink', 'muted', 'faint', 'brand-ink', 'accent-ink', 'success', 'danger', 'warning', 'accent-700']
const TINTS = ['brand-50', 'brand-100', 'accent-soft', 'success-soft', 'danger-soft', 'warning-soft']
const MASTERY = ['mastery-attempted', 'mastery-familiar', 'mastery-proficient', 'mastery-mastered']
// marks whose meaning is a hue: right, wrong, warning
const HUE_MARKS = ['success-mark', 'danger-mark', 'warning-mark']
// the player's fixed colours
const PLAYER = ['player-accent', 'player-on-accent', 'player-focus', 'player-keystep']
// the checked fill of native controls, switches and the picked answer (formControls.test.ts)
const fill = (theme: Theme) => (theme.dark ? 'brand-400' : 'brand-600')

describe('the three theme blocks', () => {
  it('declare graphite the same way for the Dark setting and for a dark device', () => {
    expect(Object.keys(DARK_SETTING).length).toBeGreaterThan(20)
    expect(DARK_DEVICE).toEqual(DARK_SETTING)
  })

  it('only override tokens that @theme declares', () => {
    expect(Object.keys(DARK_SETTING).filter((name) => !(name in LIGHT))).toEqual([])
  })

  it('give the grey theme its monochrome base: white text and a white brand on a mid grey', () => {
    expect(LIGHT.ink).toBe('#ffffff')
    expect(LIGHT['brand-600']).toBe('#ffffff')
    expect(LIGHT['brand-500']).toBe('#ffffff')
    // white text just clears AA on the page grey (the owner asked for the grey darkened only that far)
    expect(contrast('#ffffff', LIGHT.canvas)).toBeGreaterThanOrEqual(4.5)
    expect(contrast('#ffffff', LIGHT.canvas)).toBeLessThan(6)
  })

  it('put the page colour on a white pill (on-brand is the canvas, as on imdday)', () => {
    for (const theme of THEMES) expect(colour(theme, 'on-brand'), theme.name).toBe(colour(theme, 'canvas'))
  })
})

describe('text', () => {
  it('reads at 4.5:1 on the page and both panels, every role in every theme', () => {
    expect(below(4.5, grid(() => TEXT, () => PAGE))).toEqual([])
  })

  it('reads at 4.5:1 on the selected tints and the -soft fills', () => {
    expect(below(4.5, grid(() => ['ink', 'muted', 'faint', 'brand-ink'], () => TINTS))).toEqual([])
    // each semantic colour on its own fill (badges, feedback), and the accent ink on its tint
    const own: Array<[string, string]> = [
      ['success', 'success-soft'],
      ['danger', 'danger-soft'],
      ['warning', 'warning-soft'],
      ['accent-ink', 'accent-soft'],
    ]
    expect(below(4.5, THEMES.flatMap((theme) => own.map(([fg, bg]): [Theme, string, string] => [theme, fg, bg])))).toEqual([])
  })

  it('reads at 4.5:1 on the filled buttons and their hover', () => {
    // primary (brand-600, hover brand-700) and danger buttons take text-on-brand
    expect(below(4.5, grid(() => ['on-brand'], () => ['brand-600', 'brand-700', 'danger']))).toEqual([])
    // the accent button: text-ink on accent-400, hover accent-500 (grey); text-canvas on both (graphite)
    expect(below(4.5, grid((t) => [t.dark ? 'canvas' : 'ink'], () => ['accent-400', 'accent-500']))).toEqual([])
  })

  it('keeps accent-400 readable under black text as well as white (it is a fill under text, never a mark)', () => {
    expect(below(4.5, grid(() => ['#000000'], () => ['accent-400']))).toEqual([])
  })

  it('reads at 4.5:1 in on-mark on every hue mark (the danger button, icons in result dots)', () => {
    expect(below(4.5, grid(() => ['on-mark'], () => HUE_MARKS))).toEqual([])
  })

  it('inverts selected text, and the pair still reads', () => {
    const rule = /::selection \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(rule).toContain('background: var(--color-ink);')
    expect(rule).toContain('color: var(--color-canvas);')
    expect(below(4.5, grid(() => ['canvas'], () => ['ink']))).toEqual([])
  })
})

describe('borders and marks', () => {
  it('draws form-field borders at 3:1 against the page and both panels', () => {
    expect(below(3, grid(() => ['field'], () => PAGE))).toEqual([])
  })

  it('draws the checked fill, the white brand and the strong marks at 3:1 against the page and both panels', () => {
    expect(below(3, grid((t) => [fill(t), 'brand-500', 'brand-600', 'accent-500', 'accent-700', 'success', 'danger', 'warning', ...HUE_MARKS], () => PAGE))).toEqual([])
  })

  it('keeps right, wrong and warning marks apart by hue: from white, the grey marks and each other', () => {
    // a dot, bar or chart line has no label of its own to lean on, so its hue must show: CIE76 20 or
    // more (in grey the pale danger text tint is under 8 from white, too close to read as a colour)
    const far: string[] = []
    for (const theme of THEMES) {
      const greys = ['#ffffff', colour(theme, fill(theme)), colour(theme, 'accent-500')]
      for (const [i, name] of HUE_MARKS.entries()) {
        const mark = colour(theme, name)
        for (const other of [...greys, ...HUE_MARKS.slice(i + 1).map((n) => colour(theme, n))]) {
          const d = deltaE(mark, other)
          if (d < 20) far.push(`${theme.name}: ${name} ${mark} and ${other} are ${d.toFixed(1)} apart`)
        }
      }
    }
    expect(far).toEqual([])
  })

  it('draws every mastery level at 3:1 against the page and both panels', () => {
    expect(below(3, grid(() => MASTERY, () => PAGE))).toEqual([])
  })

  it('shows the focus outline (brand-500) at 3:1 on the page, the panels and a selected tint', () => {
    const rule = /:focus-visible \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(rule).toMatch(/outline: 2px solid var\(--color-brand-500\);/)
    expect(rule).toMatch(/outline-offset: 2px;/)
    expect(below(3, grid(() => ['brand-500'], () => [...PAGE, 'brand-50']))).toEqual([])
  })

  it('underlines the marked hero phrase in the text colour instead of a band behind it', () => {
    const rule = /@utility marker \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(rule).toContain('text-decoration-line: underline;')
    expect(rule).toContain('text-decoration-color: var(--marker-color, currentColor);')
    expect(rule).not.toContain('background')
  })
})

describe('the video player (its chrome is black in both themes)', () => {
  const BLACK = '#000000'
  const WHITE = '#ffffff'

  it('keeps fixed colours that never follow the theme', () => {
    expect(Object.keys(LIGHT).filter((name) => name.startsWith('player-'))).toEqual(PLAYER)
    for (const dark of [DARK_SETTING, DARK_DEVICE]) expect(Object.keys(dark).filter((name) => name.startsWith('player-'))).toEqual([])
    for (const theme of THEMES) for (const name of PLAYER) expect(colour(theme, name), `${theme.name}: ${name}`).toBe(LIGHT[name])
  })

  it('tells the played part of the seek bar (and its thumb) from the buffered part and the track', () => {
    // SeekBar.tsx: the track is white/25 and the buffered part white/40 over it, on the black bar
    const track = over(WHITE, 0.25, BLACK)
    const buffered = over(WHITE, 0.4, track)
    expect(buffered).toBe('#8c8c8c')
    for (const behind of [buffered, track]) expect(contrast(colour(THEMES[0], 'player-accent'), behind), behind).toBeGreaterThanOrEqual(3)
  })

  it('draws the big play button icon (and any label) at 4.5:1 on its fill', () => {
    expect(contrast(LIGHT['player-on-accent'], LIGHT['player-accent'])).toBeGreaterThanOrEqual(4.5)
  })

  it('shows focus at 3:1 on the black chrome, on a white board and beside a player-accent fill', () => {
    for (const behind of [BLACK, WHITE, LIGHT['player-accent']]) expect(contrast(LIGHT['player-focus'], behind), behind).toBeGreaterThanOrEqual(3)
  })

  it('labels the key-step callout at 4.5:1 on its card (CalloutOverlay: #0c0f1d at 88%), over a black or a white frame', () => {
    for (const frame of [BLACK, WHITE]) {
      expect(contrast(LIGHT['player-keystep'], over('#0c0f1d', 0.88, frame)), frame).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('how components use the white brand and accent-400', () => {
  const sources = import.meta.glob<string>(['./**/*.tsx', './**/*.ts', '!./**/*.test.*', '!./**/*.d.ts'], { query: '?raw', import: 'default', eager: true })
  /** Every string literal in every source file, as its class list (variants like hover: kept) and where it is. */
  const literals = Object.entries(sources).flatMap(([file, text]) =>
    [...text.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map((m) => ({
      where: `${file}:${text.slice(0, m.index).split('\n').length}`,
      classes: (m[1] ?? m[2] ?? m[3]).split(/\s+/).filter(Boolean),
    })),
  )
  // the colours that are white in every theme (brand-500/600, ink, brand-ink, player-accent, ...)
  const white = new Set(['white', ...Object.keys(LIGHT).filter((name) => THEMES.every((theme) => colour(theme, name) === '#ffffff'))])

  it('found the sources to check', () => {
    expect(Object.keys(sources)).toEqual(expect.arrayContaining(['./components/ui/TangentPlot.tsx', './components/video/SeekBar.tsx', './components/ui/buttonClasses.ts']))
    for (const name of ['brand-500', 'brand-600', 'ink', 'brand-ink', 'player-accent']) expect(white.has(name), name).toBe(true)
  })

  it('never puts white text or icons on a fill that is white in every theme', () => {
    const clash = literals.filter(({ classes }) => {
      const fills = classes.flatMap((c) => /^bg-([a-z][\w-]*)$/.exec(c)?.[1] ?? [])
      const texts = classes.flatMap((c) => /^text-([a-z][\w-]*)$/.exec(c)?.[1] ?? [])
      return fills.some((f) => white.has(f)) && texts.some((t) => white.has(t))
    })
    expect(clash.map(({ where, classes }) => `${where}: ${classes.filter((c) => /^(bg|text)-/.test(c)).join(' ')}`)).toEqual([])
  })

  it('keeps accent-400 a fill under text: never a dot, line or text colour of its own', () => {
    // in grey it is 1.1 to 1.4:1 on the page and both panels; page marks take brand-600 or accent-500,
    // the video player its player-* colours. The logo draws it on its own white tile, where it is 4.5:1.
    const ALLOWED = new Set(['./components/ui/Logo.tsx'])
    const onFill = /^text-(ink|canvas|black|white|on-brand|accent-ink)$/
    const misuse = literals.filter(({ where, classes }) => {
      if (ALLOWED.has(where.replace(/:\d+$/, ''))) return false
      const utilities = classes.map((c) => c.split(':').pop()?.replace(/\/\d+$/, '') ?? '')
      if (utilities.some((u) => /^(fill|stroke|text)-accent-400$/.test(u))) return true
      return utilities.includes('bg-accent-400') && !classes.some((c) => onFill.test(c))
    })
    expect(misuse.map(({ where, classes }) => `${where}: ${classes.filter((c) => c.includes('accent-400')).join(' ')}`)).toEqual([])
  })
})

describe('course accent palettes (data-accent)', () => {
  const names = [...css.matchAll(/^\[data-accent='(\w+)'\] \{/gm)].map((m) => m[1])
  /** --accent-* hex values for one accent in one theme block. */
  function palette(selector: string): Record<string, string> {
    const start = css.indexOf(`${selector} {`)
    if (start < 0) return {}
    const body = css.slice(start, css.indexOf('}', start))
    return Object.fromEntries([...body.matchAll(/--accent-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
  }

  it('keep their ink at 4.5:1 on the page, both panels and their soft fill, and their solid at 3:1', () => {
    expect(names).toEqual(['teal', 'amber', 'rose', 'sky', 'violet', 'lime'])
    const low: string[] = []
    for (const name of names) {
      const grey = palette(`[data-accent='${name}']`)
      const dark = { ...grey, ...palette(`:root[data-theme='dark'] [data-accent='${name}']`) }
      const device = { ...grey, ...palette(`  :root:not([data-theme='light']) [data-accent='${name}']`) }
      expect(device, `${name}: the two dark copies`).toEqual(dark)
      for (const [theme, p] of [[THEMES[0], grey], [THEMES[1], dark]] as const) {
        expect(Object.keys(p).sort(), `${theme.name} ${name}`).toEqual(['ink', 'soft', 'solid'])
        for (const bg of [...PAGE.map((n) => colour(theme, n)), p.soft]) {
          const ratio = contrast(p.ink, bg)
          if (ratio < 4.5) low.push(`${theme.name} ${name}: ink ${p.ink} on ${bg} is ${ratio.toFixed(2)}:1`)
        }
        for (const bg of PAGE.map((n) => colour(theme, n))) {
          const ratio = contrast(p.solid, bg)
          if (ratio < 3) low.push(`${theme.name} ${name}: solid ${p.solid} on ${bg} is ${ratio.toFixed(2)}:1`)
        }
      }
    }
    expect(low).toEqual([])
  })

  it('default to the brand tokens, which the text tests above already cover', () => {
    const base = /^\[data-accent\] \{([^}]*)\}/m.exec(css)?.[1] ?? ''
    expect(base).toContain('--accent-solid: var(--color-brand-600);')
    expect(base).toContain('--accent-soft: var(--color-brand-50);')
    expect(base).toContain('--accent-ink: var(--color-brand-ink);')
  })
})

describe('type and spacing tokens', () => {
  const theme = css.slice(css.indexOf('@theme {'), css.indexOf('@layer base'))
  const token = (name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(theme)?.[1]

  it('set every family in Inter Tight, with JetBrains Mono for code', () => {
    expect(token('font-sans')).toMatch(/^'Inter Tight',/)
    expect(token('font-display')).toMatch(/^'Inter Tight',/)
    expect(token('font-mono')).toMatch(/^'JetBrains Mono',/)
    expect(css).not.toMatch(/Figtree|Bricolage/)
  })

  it('give the fluid scale its sizes, line heights and a 16 px floor for reading', () => {
    const scale = {
      body: ['clamp(1rem, 0.86rem + 0.45vw, 1.25rem)', '1.35'],
      label: ['clamp(1rem, 0.25rem + 2.4vw, 2.75rem)', '1'],
      medium: ['clamp(1.5rem, 1.1rem + 1.6vw, 2.65rem)', '1.05'],
      large: ['clamp(2rem, 1.1rem + 4.2vw, 5rem)', '1'],
      huge: ['clamp(2.4rem, 0.45rem + 7.4vw, 7.25rem)', '0.9'],
    }
    for (const [name, [size, leading]] of Object.entries(scale)) {
      expect(token(`text-${name}`), name).toBe(size)
      expect(token(`text-${name}--line-height`), name).toBe(leading)
      // the smallest size, at any width, is at least 1rem
      expect(Number(/^clamp\(([\d.]+)rem,/.exec(size)?.[1]), name).toBeGreaterThanOrEqual(1)
    }
    // display sizes are medium weight, slightly tight
    for (const name of ['medium', 'large', 'huge']) {
      expect(token(`text-${name}--font-weight`), name).toBe('500')
      expect(token(`text-${name}--letter-spacing`), name).toBe('-0.01em')
    }
  })

  it('lay out rows with the side padding, the left column and the row padding', () => {
    expect(token('spacing-pad')).toBe('var(--pad)')
    expect(token('spacing-left-col')).toBe('var(--left-col)')
    expect(token('spacing-row-pad')).toBe('var(--row-pad)')
    // at least 16 px of side padding at 320 px, imdday's at 1440, capped at 9rem
    expect(css).toContain('--pad: max(clamp(1rem, -2.1rem + 12.2vw, 9rem), env(safe-area-inset-left), env(safe-area-inset-right));')
    expect(css).toContain('--left-col: 4.5rem;')
    expect(css).toMatch(/@media \(min-width: 768px\) \{\s*:root \{\s*--left-col: calc\(1\.2rem \+ 14\.1vw\);/)
    expect(css).toContain('--row-pad: calc(10.8px + 2.56vw);')
    expect(/@utility grid-row-cols \{([^}]*)\}/.exec(css)?.[1]).toContain('grid-template-columns: var(--left-col) minmax(0, 1fr) min-content;')
  })

  it('gives headings the display weight and running text the body size', () => {
    const headings = /h1,\s*h2,\s*h3,\s*h4 \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(headings).toContain('font-weight: 500;')
    expect(headings).toContain('letter-spacing: -0.01em;')
    expect(headings).toContain('overflow-wrap: break-word;')
    const body = /\n {2}body \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(body).toContain('font-size: var(--text-body);')
    expect(body).toContain('background: var(--color-canvas);')
  })
})

describe('the pages around the tokens', () => {
  const metas = (html: string) =>
    Object.fromEntries([...html.matchAll(/<meta name="theme-color" content="(#[0-9a-f]{6})" media="\(prefers-color-scheme: (light|dark)\)" \/>/g)].map((m) => [m[2], m[1]]))

  it('colour the browser chrome with the canvas of each theme, on the site and the dashboard', () => {
    for (const [name, html] of [['index.html', indexHtml], ['admin.html', adminHtml]]) {
      expect(metas(html), name).toEqual({ light: LIGHT.canvas, dark: DARK_SETTING.canvas })
    }
    const app = JSON.parse(manifest) as { background_color: string; theme_color: string }
    expect(app.background_color).toBe(LIGHT.canvas)
    expect(app.theme_color).toBe(LIGHT.canvas)
  })

  it('load Inter Tight and JetBrains Mono from Google Fonts, and nothing else', () => {
    for (const [name, html] of [['index.html', indexHtml], ['admin.html', adminHtml]]) {
      const hrefs = [...html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/g)].map((m) => m[1])
      expect(hrefs, name).toHaveLength(1)
      const families = [...hrefs[0].matchAll(/family=([^:&]+)/g)].map((m) => m[1])
      expect(families, name).toEqual(['Inter+Tight', 'JetBrains+Mono'])
      // 400 and 500 for the design, 600 while components still ask for semibold; italics for <em>
      expect(hrefs[0], name).toContain('family=Inter+Tight:ital,wght@0,400..600;1,400..600')
      expect(html, name).toContain('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />')
    }
  })
})
