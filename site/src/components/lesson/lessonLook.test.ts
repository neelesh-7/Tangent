/**
 * The lesson page's own look keeps its promises (docs/REDESIGN.md sections 3 and 6): the notes'
 * fill-in words show in both themes (the mark at 3:1, their text at 4.5:1), no focus outline in the
 * lesson, the video player, Report a mistake or the print pages is switched off without a visible
 * replacement, and the player's chrome takes its fixed player-* colours for focus and callouts.
 */
import { describe, expect, it } from 'vitest'
// vitest returns the stylesheet's real text only because vite.config.ts lists it under test.css.include
import css from '../../index.css?raw'
import overlay from '../video/CalloutOverlay.tsx?raw'

/**
 * A file as it is on disk, for a stylesheet vitest would hand over empty (vite.config.ts lists only
 * index.css under test.css.include). Node's fs through process.getBuiltinModule, since the app's
 * tsconfig has no Node types.
 */
function readText(url: URL): string {
  const node = (globalThis as unknown as { process: { getBuiltinModule(id: 'node:fs'): { readFileSync(path: URL, encoding: 'utf8'): string } } }).process
  return node.getBuiltinModule('node:fs').readFileSync(url, 'utf8')
}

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
/** `fg` at `alpha` over `bg`, as one hex. */
function over(fg: string, alpha: number, bg: string): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16)
  return `#${[1, 3, 5].map((i) => Math.round(channel(fg, i) * alpha + channel(bg, i) * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`
}
/** The `--color-*: #hex` values declared inside the first block that opens with `opener`. */
function block(opener: string): Record<string, string> {
  const start = css.indexOf(opener)
  if (start < 0) throw new Error(`index.css has no "${opener}" block`)
  const body = css.slice(start, css.indexOf('\n  }', start))
  return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
}

const LIGHT = block('@theme {')
const THEMES = [
  { name: 'grey', colours: LIGHT },
  { name: 'graphite', colours: { ...LIGHT, ...block(":root[data-theme='dark'] {") } },
  { name: 'graphite (device setting)', colours: { ...LIGHT, ...block(":root:not([data-theme='light']) {") } },
]

describe('fill-in words in the lesson notes (notes.css .tg-fill)', () => {
  const notesCss = readText(new URL('./notes.css', import.meta.url))
  const rule = /\.tg-fill \{([^}]*)\}/.exec(notesCss)?.[1] ?? ''

  it('mark the word with an underline in its own colour on a black wash', () => {
    expect(rule, 'the .tg-fill rule').not.toBe('')
    expect(rule).toMatch(/text-decoration-line: underline;/)
    expect(rule).toMatch(/text-decoration-color: currentColor;/)
    expect(rule).toMatch(/text-decoration-thickness: max\(2px, [\d.]+em\);/)
    expect(rule).toMatch(/background-color: rgb\(0 0 0 \/ [\d.]+\);/)
  })

  it('keep the underline at 3:1 and the text at 4.5:1 on every panel the notes use, in every theme', () => {
    const alpha = Number(/background-color: rgb\(0 0 0 \/ ([\d.]+)\);/.exec(rule)?.[1])
    expect(alpha).toBeGreaterThan(0)
    // the page, the panels, the Remember box (accent-soft) and a picked choice (brand-50)
    const behind = ['canvas', 'surface', 'surface-2', 'accent-soft', 'brand-50']
    const low: string[] = []
    for (const theme of THEMES) {
      for (const name of behind) {
        const bg = theme.colours[name]
        const washed = over('#000000', alpha, bg)
        for (const text of ['ink', 'muted']) {
          const fg = theme.colours[text]
          // the underline is the text colour: against the wash and the panel next to it
          if (contrast(fg, washed) < 4.5) low.push(`${theme.name}: ${text} on ${name} under the wash is ${contrast(fg, washed).toFixed(2)}:1`)
          if (contrast(fg, bg) < 3) low.push(`${theme.name}: the ${text} underline on ${name} is ${contrast(fg, bg).toFixed(2)}:1`)
        }
      }
    }
    expect(low).toEqual([])
  })
})

describe('focus outlines in the lesson, the player, Report a mistake and the print pages', () => {
  const sources = import.meta.glob<string>(
    [
      './*.tsx',
      '!./LessonResources.tsx',
      '../video/*.tsx',
      '../feedback/*.tsx',
      '../print/*.tsx',
      '../course/ComingSoonLesson.tsx',
      '../course/LessonBreadcrumb.tsx',
      '../course/LessonCards.tsx',
      '../../pages/LessonPage.tsx',
      '../../pages/NotesPrintPage.tsx',
      '../../pages/UnitPrintPage.tsx',
      '../../pages/WorksheetPage.tsx',
    ],
    { query: '?raw', import: 'default', eager: true },
  )
  /** Every string literal in the files above, as its class list, and where it is. */
  const literals = Object.entries(sources).flatMap(([file, text]) =>
    [...text.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map((m) => ({
      where: `${file}:${text.slice(0, m.index).split('\n').length}`,
      classes: (m[1] ?? m[2] ?? m[3]).split(/\s+/).filter(Boolean),
    })),
  )

  it('found the files to check', () => {
    expect(Object.keys(sources)).toEqual(
      expect.arrayContaining(['./NotesDoc.tsx', './Transcript.tsx', '../video/Html5Player.tsx', '../feedback/ReportButton.tsx', '../print/PrintToolbar.tsx']),
    )
  })

  it('never turn the outline off without a focus indicator that still draws', () => {
    // Tailwind v4: outline-none sets --tw-outline-style to none, and focus-visible:outline-2 then draws
    // in that style, so the pair shows nothing. A ring, an outline on ::after (the custom property is
    // not inherited) or an explicit outline style is a real replacement.
    const replacement = /^focus-visible:(ring-|after:outline-|outline-(solid|dashed|dotted|double)$)/
    const bad = literals.filter(
      ({ classes }) => classes.some((c) => c === 'outline-none' || c === 'focus:outline-none') && !classes.some((c) => replacement.test(c)),
    )
    expect(bad.map(({ where, classes }) => `${where}: ${classes.filter((c) => c.includes('outline') || c.includes('ring')).join(' ')}`)).toEqual([])
  })

  it('draw the video player’s focus in its fixed colours (player-focus, white, a black halo), never the page’s accent', () => {
    const player = literals.filter(({ where }) => where.startsWith('../video/'))
    const off = player.filter(({ classes }) =>
      classes.some((c) => /^(focus-visible:|peer-focus-visible:|group-has-\[:focus-visible\]\/seek:)?(outline|ring)-(accent|brand)-\d+$/.test(c)),
    )
    expect(off.map(({ where, classes }) => `${where}: ${classes.join(' ')}`)).toEqual([])
    // the player's focus colour holds on black, on a white board and on the white tiles
    for (const behind of ['#000000', '#ffffff', LIGHT['player-accent']]) expect(contrast(LIGHT['player-focus'], behind)).toBeGreaterThanOrEqual(3)
  })

  it('ring the end screen’s controls in white, which holds on its scrim over any frame (player-focus does not)', () => {
    const player = sources['../video/Html5Player.tsx']
    const end = player.slice(player.indexOf('{ended ? ('), player.indexOf('{/* error */}'))
    const alpha = Number(/\bbg-black\/(\d+)\b/.exec(end)?.[1]) / 100
    expect(alpha, 'the end screen’s bg-black/NN scrim').toBeGreaterThan(0)
    // the scrim over the brightest and the darkest frame
    const scrims = [over('#000000', alpha, '#ffffff'), '#000000']
    for (const behind of scrims) expect(contrast('#ffffff', behind), `white on ${behind}`).toBeGreaterThanOrEqual(3)
    expect(contrast(LIGHT['player-focus'], scrims[0]), 'player-focus on the scrim over a white board').toBeLessThan(3)
    // every outline colour drawn on the end screen: its own Replay and the end card (EndCard.tsx)
    const onScrim = literals.filter(({ where }) => where.startsWith('../video/EndCard.tsx:')).concat(
      [...end.matchAll(/className="([^"]*)"/g)].map((m) => ({ where: '../video/Html5Player.tsx (end screen)', classes: m[1].split(/\s+/) })),
    )
    const colours = onScrim.flatMap(({ where, classes }) =>
      classes.filter((c) => /^focus-visible:outline-(?!\d|offset|none|solid|dashed|dotted|double|hidden)/.test(c)).map((c) => `${where.split(':')[0]}: ${c}`),
    )
    expect(colours.length, 'outlines on the end screen').toBeGreaterThanOrEqual(3)
    expect(colours.filter((c) => !c.endsWith('focus-visible:outline-white'))).toEqual([])
  })

  it('ring the big Play buttons in white inside a black halo, so one edge reads on any frame', () => {
    const bigPlay = literals.filter(({ where, classes }) => where.startsWith('../video/Html5Player.tsx:') && classes.includes('size-14') && classes.includes('bg-player-accent'))
    expect(bigPlay.length, 'the poster’s and the paused Play buttons').toBe(2)
    for (const { where, classes } of bigPlay) {
      expect(classes, where).toContain('focus-visible:outline-white')
      const offset = Number(/^focus-visible:outline-offset-(\d+)$/.exec(classes.find((c) => c.startsWith('focus-visible:outline-offset-')) ?? '')?.[1])
      const width = Number(/^focus-visible:outline-(\d+)$/.exec(classes.find((c) => /^focus-visible:outline-\d+$/.test(c)) ?? '')?.[1])
      const halo = Number(/^focus-visible:shadow-\[0_0_0_(\d+)px_#000\]$/.exec(classes.find((c) => c.startsWith('focus-visible:shadow-')) ?? '')?.[1])
      // the halo reaches past the outline, so the white ring has black on both sides
      expect(halo, `${where}: the black halo (px) past the outline's offset ${offset} plus width ${width}`).toBeGreaterThan(offset + width)
    }
  })
})

describe('the print pages’ sticky toolbar (print/PrintToolbar.tsx)', () => {
  const toolbar = readText(new URL('../print/PrintToolbar.tsx', import.meta.url))
  const bar = (/<div data-print-hide className="([^"]*)"/.exec(toolbar)?.[1] ?? '').split(/\s+/)

  it('keeps its white text at 4.5:1 or more when the white sheet scrolls under it, in every theme', () => {
    expect(bar, 'the sticky bar').toContain('sticky')
    const fill = bar.map((c) => /^bg-([a-z-]+?)(?:\/(\d+))?$/.exec(c)).find(Boolean)
    expect(fill, 'the bar takes a bg-* fill').toBeTruthy()
    const [, token, percent] = fill as RegExpExecArray
    const alpha = percent === undefined ? 1 : Number(percent) / 100
    const low: string[] = []
    for (const theme of THEMES) {
      const colour = theme.colours[token]
      expect(colour, `bg-${token} in ${theme.name}`).toBeDefined()
      // behind the bar: the page itself, or the white paper sheet once the page scrolls
      for (const [name, behind] of [['the page', theme.colours.canvas], ['the white sheet', '#ffffff']]) {
        const seen = over(colour, alpha, behind)
        const ratio = contrast(theme.colours.ink, seen)
        if (ratio < 4.5) low.push(`${theme.name}: ink on bg-${token}${percent ? `/${percent}` : ''} over ${name} (${seen}) is ${ratio.toFixed(2)}:1`)
      }
    }
    expect(low).toEqual([])
  })
})

describe('answer and reason choices in the lesson and Report a mistake', () => {
  const sources = import.meta.glob<string>(['./*.tsx', '!./LessonResources.tsx', '../feedback/*.tsx'], { query: '?raw', import: 'default', eager: true })
  /** Each <label> that wraps a radio or checkbox, as the class names written between its tag and the input. */
  const chips = Object.entries(sources).flatMap(([file, text]) =>
    [...text.matchAll(/<label\b/g)].flatMap((m) => {
      const end = text.indexOf('</label>', m.index)
      const inside = text.slice(m.index, end)
      const input = inside.search(/<input\b/)
      if (input < 0 || !/type="(radio|checkbox)"/.test(inside.slice(input))) return []
      const head = inside.slice(0, input)
      return [{ where: `${file}:${text.slice(0, m.index).split('\n').length}`, classes: [...head.matchAll(/'([^'\n]*)'|"([^"\n]*)"/g)].flatMap((s) => (s[1] ?? s[2]).split(/\s+/)) }]
    }),
  )

  it('found the choices to check', () => {
    expect(chips.map((c) => c.where.split(':')[0])).toEqual(expect.arrayContaining(['./NotesDoc.tsx', '../feedback/ReportButton.tsx']))
  })

  it('draw an unchosen choice’s edge in border-field, never the decorative line colours', () => {
    const bad = chips.filter(({ classes }) => !classes.includes('border-field') || classes.some((c) => /^(hover:)?border-line(-strong)?$/.test(c)))
    expect(bad.map(({ where, classes }) => `${where}: ${classes.filter((c) => c.startsWith('border-') || c.startsWith('hover:border-')).join(' ')}`)).toEqual([])
  })

  it('keep border-field at 3:1 on the panels and the page, in every theme', () => {
    for (const theme of THEMES) {
      for (const behind of ['surface', 'canvas']) expect(contrast(theme.colours.field, theme.colours[behind]), `${theme.name}: field on ${behind}`).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('the lesson video’s callouts', () => {
  it('draw the key step in player-keystep', () => {
    expect(overlay).toMatch(/'key-step': \{ bar: 'bg-player-keystep', label: 'text-player-keystep' \}/)
  })

  it('draw the title strip’s bar in a colour that shows on the strip (3:1 or more)', () => {
    const strip = overlay.slice(overlay.indexOf('function TitleStrip'))
    const fill = /className="([^"]*)"/.exec(strip.slice(strip.indexOf('className=')))?.[1] ?? ''
    const bar = /<span aria-hidden="true" className="([^"]*)"/.exec(strip)?.[1] ?? ''
    const token = (classes: string, prefix: string) => /^([a-z-]+?)(?:\/\d+)?$/.exec(classes.split(' ').find((c) => c.startsWith(prefix))?.slice(prefix.length) ?? '')?.[1] ?? ''
    const stripColour = LIGHT[token(fill, 'bg-')]
    const barColour = LIGHT[token(bar, 'bg-')]
    expect(stripColour, 'the strip takes a player-* fill').toBeDefined()
    expect(barColour, 'the bar takes a player-* fill').toBeDefined()
    expect(contrast(barColour, stripColour)).toBeGreaterThanOrEqual(3)
  })
})

describe('the transcript (lesson/Transcript.tsx)', () => {
  const transcript = readText(new URL('./Transcript.tsx', import.meta.url))

  it('keeps every line’s seek button at least 44 px tall, one-line rows too', () => {
    // the row's class list: the one with the active line's left edge
    const row = [...transcript.matchAll(/'([^'\n]*)'/g)].map((m) => m[1].split(/\s+/)).find((c) => c.includes('border-l-[3px]'))
    expect(row, 'the row button’s classes').toBeDefined()
    expect(row).toContain('min-h-11')
  })
})

describe('the print pages on paper (print/print.css)', () => {
  const printCss = readText(new URL('../print/print.css', import.meta.url))
  const sheetCss = readText(new URL('../problem/worksheet.css', import.meta.url))
  /** The body of the first `selector {` rule after `@media print {` in a stylesheet. */
  const printRule = (text: string, selector: string) => {
    const media = text.slice(text.indexOf('@media print {'))
    const start = media.indexOf(`${selector} {`)
    return start < 0 ? '' : media.slice(start, media.indexOf('}', start))
  }
  const tokens = (rule: string) => Object.fromEntries([...rule.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))

  it('prints the page white around a frame with no sheet in it (the not-found and coming-soon panels)', () => {
    const media = printCss.slice(printCss.indexOf('@media print {'))
    expect(media).toMatch(/html:has\(\.tg-print-frame\),\s*html:has\(\.tg-print-frame\) body \{\s*background: white !important;/)
  })

  it('prints the frame’s own text and tints in the sheet’s paper ink', () => {
    const frame = tokens(printRule(printCss, '.tg-print-frame'))
    const sheet = tokens(printRule(sheetCss, '.tg-sheet'))
    expect(Object.keys(sheet).length, 'worksheet.css’s print colours').toBeGreaterThan(5)
    const differ = Object.entries(sheet).filter(([name, value]) => frame[name] !== value).map(([name, value]) => `${name}: frame ${frame[name]}, sheet ${value}`)
    expect(differ).toEqual([])
  })
})
