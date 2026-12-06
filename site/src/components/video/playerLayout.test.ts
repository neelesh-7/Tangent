/**
 * The player's layers keep clear of each other at every player width, with a mouse and on a touch
 * screen (owner): the end screen's cards, a correction or key-step card, the poster block and the big
 * Play shown while paused stay off the seek bar's 44 px target and the button row, and the button
 * row's controls never run into each other (the "1×" speed button once covered the time between 640
 * and 820 px), and every caption of every lesson fits between the player's top and the control bar.
 * Read from the sources (the tests run without a DOM); the widths below were measured in Chrome.
 */
import { describe, expect, it } from 'vitest'
import endCardSrc from './EndCard.tsx?raw'
import playerSrc from './Html5Player.tsx?raw'
import overlaySrc from './CalloutOverlay.tsx?raw'
import { overlapsVertically } from './callouts'
import { cueDisplayText } from './captions'
import seekSrc from './SeekBar.tsx?raw'
import settingsSrc from './SettingsMenu.tsx?raw'
import volumeSrc from './VolumeControl.tsx?raw'

const REM = 16
/** Tailwind's spacing step */
const STEP = 4
/** Tailwind's container sizes, in rem */
const CONTAINER: Record<string, number> = { '3xs': 16, '2xs': 18, xs: 20, sm: 24, md: 28, lg: 32, xl: 36, '2xl': 42, '3xl': 48, '4xl': 56, '5xl': 64 }

const words = (s: string) => s.split(/\s+/).filter(Boolean)
/** the class list of the first JSX element whose attributes match `marker` */
const classesAt = (src: string, marker: RegExp): string[] => {
  const at = src.search(marker)
  expect(at, String(marker)).toBeGreaterThanOrEqual(0)
  const m = /className="([^"]*)"/.exec(src.slice(at))
  expect(m, `className after ${marker}`).not.toBeNull()
  return words(m![1])
}
/** px of a spacing class like `pb-1`, `-mt-5`, `h-11`, `bottom-[5.75rem]` */
const px = (cls: string | undefined): number => {
  expect(cls).toBeDefined()
  // without its variants (sm:, after:), a leading minus is the sign
  const bare = cls!.slice(cls!.lastIndexOf(':') + 1)
  const arb = /\[([\d.]+)rem\]$/.exec(bare)
  const n = arb ? Number(arb[1]) * REM : Number(/([\d.]+)$/.exec(bare)?.[1]) * STEP
  return bare.startsWith('-') ? -n : n
}
const find = (classes: string[], re: RegExp) => classes.find((c) => re.test(c))
/** the smallest player width (px) at which a `@size:` / `@min-[Nrem]:` container variant applies */
const containerMin = (variant: string): number => {
  const arb = /^@min-\[([\d.]+)rem\]$/.exec(variant)
  if (arb) return Number(arb[1]) * REM
  const size = /^@([\w]+)$/.exec(variant)?.[1]
  expect(size && CONTAINER[size], variant).toBeTruthy()
  return CONTAINER[size!] * REM
}

// ---- where the seek bar's target begins ----------------------------------------------------------

const bar = words(/'(absolute inset-x-0 bottom-0 z-10 [^']*)'/.exec(playerSrc)?.[1] ?? '')
const seek = classesAt(seekSrc, /data-seekbar=""/)
const ROW = 44 // ctrlBtn: size-11
const seekHeight = px(find(seek, /^h-/))
const seekPull = px(find(seek, /^-mt-/))
/**
 * px from the player's bottom to the top of the seek target, below sm and from sm: the control bar's
 * bottom padding, the button row, then the seek bar (its 24 px band in the flow, its target reaching
 * the rest of its 44 px above that band)
 */
const SEEK_TOP = {
  base: px(find(bar, /^pb-/)) + ROW + seekHeight,
  sm: px(find(bar, /^sm:pb-/)) + ROW + seekHeight,
}

describe('the seek target', () => {
  it('is 44 px tall and starts 92 px above the bottom below sm, 96 from sm', () => {
    expect(playerSrc).toMatch(/const ctrlBtn =\s*'grid size-11 /)
    expect(seekHeight).toBe(44)
    expect(seekPull).toBe(-20)
    expect(SEEK_TOP).toEqual({ base: 92, sm: 96 })
  })
})

// ---- the caption's box -----------------------------------------------------------------------------

/** the lower stack (cards above the caption), and where it ends with the controls up and hidden */
const stackClasses = words(/'(absolute top-0 flex flex-col justify-end [^']*)'/.exec(overlaySrc)?.[1] ?? '')
const shownClasses = words(/controlsShown \? '([^']*)'/.exec(overlaySrc)?.[1] ?? '')
const hiddenClasses = words(/: '(bottom-4 [^']*)'/.exec(overlaySrc)?.[1] ?? '')
/** the caption's own box, the <p> inside the stack's caption row */
const captionClasses = classesAt(overlaySrc, /ref=\{setCaptionEl\}/)

/** px from the player's top to the stack's bottom on a 16:9 player `w` px wide: the caption's room */
const stackRoom = (w: number, controlsUp: boolean, sm: boolean) =>
  w * (9 / 16) - px(find(controlsUp ? shownClasses : hiddenClasses, sm ? /^sm:bottom-/ : /^bottom-/))

/**
 * Whether a class variant holds on a player `w` px wide (in a window from sm, or under it), and its
 * place in the CSS Tailwind writes, where a later rule wins: `sm:` first, then the container's `@max-`
 * sizes (the smallest last), then its `@min` sizes (the largest last); a class takes the place of its
 * last-placed variant (checked against the CSS Tailwind writes for the caption's classes).
 */
const variantAt = (v: string, w: number, sm: boolean): { holds: boolean; order: number } => {
  if (v === 'sm') return { holds: sm, order: 1 }
  const max = /^@max-(?:\[([\d.]+)rem\]|(\w+))$/.exec(v)
  if (max) {
    const rem = max[1] ? Number(max[1]) : CONTAINER[max[2]]
    expect(rem, v).toBeTruthy()
    return { holds: w < rem * REM, order: 10_000 - rem * REM }
  }
  const at = containerMin(v)
  return { holds: w >= at, order: 20_000 + at }
}
/** the variants' places, last first: is `a` written after `b`? */
const writtenAfter = (a: number[], b: number[]) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? -1) !== (b[i] ?? -1)) return (a[i] ?? -1) > (b[i] ?? -1)
  }
  return true
}
/** the value `read` finds in the classes that hold on a player `w` px wide; the one written last wins */
function resolve<T>(classes: string[], w: number, sm: boolean, read: (utility: string) => T | undefined): T | undefined {
  let best: { value: T; order: number[] } | undefined
  for (const cls of classes) {
    const variants = cls.split(':')
    const value = read(variants.pop()!)
    if (value === undefined) continue
    const at = variants.map((v) => variantAt(v, w, sm))
    if (!at.every((v) => v.holds)) continue
    const order = at.map((v) => v.order).sort((a, b) => b - a)
    if (!best || writtenAfter(order, best.order)) best = { value, order }
  }
  return best?.value
}

const FONT_PX: Record<string, number> = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, '2xl': 24, '3xl': 30 }
const LEADING: Record<string, number> = { none: 1, tight: 1.25, snug: 1.375, normal: 1.5, relaxed: 1.625 }
const fontPx = (u: string) => {
  const named = /^text-(xs|sm|base|lg|xl|2xl|3xl)$/.exec(u)
  const arb = /^text-\[([\d.]+)rem\]$/.exec(u)
  return named ? FONT_PX[named[1]] : arb ? Number(arb[1]) * REM : undefined
}
const leadingOf = (u: string) => LEADING[/^leading-(\w+)$/.exec(u)?.[1] ?? '']
const padXOf = (u: string) => (/^px-[\d.]+$/.test(u) ? px(u) : undefined)
const padYOf = (u: string) => (/^py-[\d.]+$/.test(u) ? px(u) : undefined)
const maxWidthOf = (u: string) => (u === 'max-w-full' ? 1 : /^max-w-\[(\d+)%\]$/.test(u) ? Number(/\d+/.exec(u)![0]) / 100 : undefined)
const keepsLinesOf = (u: string) => (u === 'whitespace-pre-line' ? true : u === 'whitespace-normal' ? false : undefined)

/** the caption's box on a player `w` px wide, in a window from sm or under it, from these classes */
const captionBoxOf = (classes: string[], w: number, sm: boolean) => {
  const size = resolve(classes, w, sm, fontPx)
  const leading = resolve(classes, w, sm, leadingOf)
  const padX = resolve(classes, w, sm, padXOf) ?? 0
  const padY = resolve(classes, w, sm, padYOf) ?? 0
  const maxWidth = resolve(classes, w, sm, maxWidthOf) ?? 1
  // the stack's own side padding
  const side = resolve(stackClasses, w, sm, padXOf) ?? 0
  expect(size, `the caption's font size at ${w} px`).toBeDefined()
  expect(leading, `the caption's leading at ${w} px`).toBeDefined()
  return {
    size: size!,
    leading: leading!,
    padY,
    /** a cue keeps its own line breaks (whitespace-pre-line); otherwise its words flow as one paragraph */
    keepsLines: resolve(classes, w, sm, keepsLinesOf) ?? false,
    /** px for the text: the caption's widest, inside its padding, in the stack's padding */
    textWidth: maxWidth * (w - 2 * side) - 2 * padX,
    /** px tall with `lines` lines */
    height: (lines: number) => lines * size! * leading! + 2 * padY,
  }
}
const captionBox = (w: number, sm: boolean) => captionBoxOf(captionClasses, w, sm)

/**
 * Inter Tight's advance widths at weight 500 (the captions' font-medium), per 1000 em, for the
 * printable ASCII characters from the space on, rounded up (read from the font file the site loads
 * from Google Fonts). Any other character counts a whole em. Summed over a cue they match Chrome
 * within 1%: with the caption's classes of Dec 5 (14 px, the cue's own lines kept) they give the
 * four-line cues the checks measured at a 288 px player in Chrome, first-principles 47 against 46,
 * power-rule 39 against 39, chain-rule 32 against 32. The tests below take every width 10% wider.
 */
const INTER_TIGHT_500 = [
  223, 271, 453, 595, 602, 787, 609, 269, 324, 324, 480, 624, 274, 420, 260, 326, 604, 371, 572, 603, 612, 576, 589, 528,
  588, 589, 260, 272, 624, 624, 624, 484, 926, 658, 612, 694, 680, 561, 544, 707, 700, 228, 509, 623, 522, 859, 706, 727,
  597, 727, 603, 602, 609, 696, 658, 941, 624, 643, 597, 324, 326, 324, 433, 418, 403, 529, 574, 528, 574, 543, 328, 575,
  561, 207, 207, 515, 207, 843, 557, 561, 574, 574, 343, 494, 330, 553, 525, 783, 510, 525, 510, 396, 301, 396, 624,
]
const ADVANCE = new Map(INTER_TIGHT_500.map((w, i) => [String.fromCharCode(32 + i), w / 1000]))
/** em wide, set in Inter Tight 500 */
const emWide = (s: string) => [...s].reduce((sum, c) => sum + (ADVANCE.get(c) ?? 1), 0)
const SPACE = emWide(' ')
/** the margin on every width */
const WIDER = 1.1

/** every cue of every caption file, as the player draws it (cueDisplayText), line by line */
const CAPTION_FILES = import.meta.glob('/media/captions/*.vtt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const CUES = Object.entries(CAPTION_FILES).flatMap(([file, src]) =>
  src
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n/)
    .flatMap((block) => {
      const lines = block.split('\n')
      const at = lines.findIndex((l) => l.includes('-->'))
      if (at < 0) return []
      const own = cueDisplayText(lines.slice(at + 1).join('\n'))
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
      return own.length ? [{ file, at: lines[at].split(' ')[0], lines: own }] : []
    }),
)
const wordsEm = (s: string) => words(s).map(emWide)

/**
 * Lines the words take when wrapped at spaces into `width` em, each line as full as it goes. A browser
 * breaks there too (and at hyphens, which only ever saves a line); text-balance evens the lines out
 * without adding one.
 */
const wrappedLines = (ws: number[], width: number) => {
  let lines = 1
  let line = ws[0]
  for (let i = 1; i < ws.length; i++) {
    if (line + SPACE + ws[i] <= width) line += SPACE + ws[i]
    else {
      lines++
      line = ws[i]
    }
  }
  return lines
}
/**
 * The least width (em) from `lo` at which `linesAt` gives at most `n` lines (fewer lines as the width
 * grows), or Infinity when even `hi` takes more
 */
const leastWidth = (linesAt: (width: number) => number, n: number, lo: number, hi: number) => {
  if (linesAt(hi) > n) return Infinity
  if (linesAt(lo) <= n) return lo
  for (let k = 0; k < 50; k++) {
    const mid = (lo + hi) / 2
    if (linesAt(mid) <= n) hi = mid
    else lo = mid
  }
  return hi
}
const MOST_LINES = 6
/**
 * NEEDS[keepsLines][n - 1]: the least width (em) at which every cue takes at most n lines, its words
 * flowed as one paragraph, or its own lines kept (each wrapping on its own)
 */
const NEEDS = (() => {
  const flowed = new Array<number>(MOST_LINES).fill(0)
  const kept = new Array<number>(MOST_LINES).fill(0)
  for (const cue of CUES) {
    const all = cue.lines.flatMap(wordsEm)
    const own = cue.lines.map(wordsEm)
    const lo = Math.max(...all)
    const hi = all.reduce((a, b) => a + b, 0) + SPACE * all.length
    for (let n = 1; n <= MOST_LINES; n++) {
      flowed[n - 1] = Math.max(flowed[n - 1], leastWidth((width) => wrappedLines(all, width), n, lo, hi))
      kept[n - 1] = Math.max(kept[n - 1], leastWidth((width) => own.reduce((sum, ws) => sum + wrappedLines(ws, width), 0), n, lo, hi))
    }
  }
  return { flowed, kept }
})()
/** the most lines a cue takes in `width` em (Infinity past MOST_LINES) */
const mostLinesIn = (width: number, keepsLines: boolean) => {
  const needs = keepsLines ? NEEDS.kept : NEEDS.flowed
  const n = needs.findIndex((need) => need <= width)
  return n < 0 ? Infinity : n + 1
}

describe('the end screen', () => {
  const end = playerSrc.slice(playerSrc.indexOf('{ended ? ('), playerSrc.indexOf('{/* error */}'))
  const scrim = classesAt(end, /<div className="absolute inset-0/)
  const box = words(/<div className="(absolute inset-x-0 top-0 [^"]*)"/.exec(end)?.[1] ?? '')

  it('covers the whole picture with its scrim', () => {
    expect(scrim).toEqual(expect.arrayContaining(['absolute', 'inset-0', 'bg-black/75']))
  })

  it('keeps its cards in a box that ends where the seek target begins, scrolling inside it if it must', () => {
    expect(box).toEqual(expect.arrayContaining(['absolute', 'inset-x-0', 'top-0', 'overflow-y-auto']))
    expect(px(find(box, /^bottom-/))).toBeGreaterThanOrEqual(SEEK_TOP.base)
    expect(px(find(box, /^sm:bottom-/))).toBeGreaterThanOrEqual(SEEK_TOP.sm)
    // no bottom padding outside the box's own few px: the cards' 4 px focus rings stay inside it
    expect(px(find(box, /^pb-/))).toBeGreaterThanOrEqual(4)
    expect(px(find(box, /^pt-/))).toBeGreaterThanOrEqual(4)
  })

  it('fits the end card in that box without scrolling at the phone widths (a 16:9 player)', () => {
    const top = px(find(box, /^pt-/))
    const pad = px(find(box, /^pb-/)) + top
    const room = (w: number) => w * (9 / 16) - SEEK_TOP.base - pad
    // The card's heights (measured in Chrome): the heading 20 (17.5 below 336 px, text-sm); a tile 44
    // with its facts on one line, 57.5 on two (53.5 from 320 to 335 px, py-1). Two lines is the worst
    // case below 448 px: the facts wrap rather than being cut off.
    const title = classesAt(endCardSrc, /<p className="font-display/)
    const row = classesAt(endCardSrc, /<div className="mt-/)
    const tile = words(/'(group flex min-h-11 [^']*)'/.exec(endCardSrc)?.[1] ?? '')
    const tileTitle = classesAt(endCardSrc, /<span className="block text-sm font-bold/)
    const facts = words(/const base = '([^']*)'/.exec(endCardSrc)?.[1] ?? '')
    const gap = { base: px(find(row, /^mt-/)), narrow: px(find(row, /^@xs:@max-\[21rem\]:mt-/)), tiny: px(find(row, /^@max-xs:mt-/)) }
    // below 320 the gap is 6: a focused tile's 4 px ring then clears the heading's descenders
    expect(gap).toEqual({ base: 8, narrow: 4, tiny: 6 })
    // the heading shows at every width: never left to screen readers alone (the owner's 320 px phone)
    expect(title.filter((c) => c.includes('sr-only'))).toEqual([])
    expect(title).toEqual(expect.arrayContaining(['text-base', '@max-[21rem]:text-sm', '@max-xs:leading-none', '@max-xs:-mt-1']))
    expect(tile).toEqual(expect.arrayContaining(['min-h-11', 'py-1.5', '@max-xs:py-px', '@xs:@max-[21rem]:py-1']))
    expect(tileTitle).toEqual(expect.arrayContaining(['text-sm', 'leading-tight', '@max-xs:leading-none']))
    expect(facts).toEqual(expect.arrayContaining(['text-[0.7rem]', 'leading-tight', '@max-xs:leading-[1.2]']))
    // no detail is truncated: facts wrap whole, a next lesson's title takes two lines
    expect(endCardSrc).not.toMatch(/\btruncate\b/)
    expect(endCardSrc).toContain('<span aria-hidden="true" className="-ml-[0.8em] flex flex-wrap">')
    expect(endCardSrc).toContain('className="relative whitespace-nowrap pl-[0.8em]"')
    // below 320 (the 288 px player of a 320 px phone): a tile holds its title (14 px, set solid), two
    // lines of facts (0.7 rem at 1.2) and 1 px above and below within its 44 px
    const compactTile = 14 * 1 + 2 * (0.7 * REM * 1.2) + 2 * 1
    expect(compactTile).toBeLessThanOrEqual(44)
    // the heading (14 px, set solid) rides up into the box's top padding, never past it, so it stays on
    // the picture; the tiles stay inside the box's content, so their focus rings keep inside its padding
    const pull = -px(find(title, /^@max-xs:-mt-/))
    expect(pull).toBeLessThanOrEqual(top - 2)
    expect(room(288)).toBeGreaterThanOrEqual(14 - pull + gap.tiny + 44)
    // 320 to 335: the smaller heading and tighter two-line tiles
    expect(room(20 * REM)).toBeGreaterThanOrEqual(17.5 + gap.narrow + 53.5)
    // from 336: heading and two-line tiles
    expect(room(21 * REM)).toBeGreaterThanOrEqual(20 + gap.base + 57.5)
  })
})

describe('a correction or key-step card', () => {
  const stack = /'absolute top-0 flex flex-col justify-end [^']*'/.exec(overlaySrc)?.[0] ?? ''
  const shown = words(/controlsShown \? '([^']*)'/.exec(overlaySrc)?.[1] ?? '')

  it('sits clear of the seek target while the controls are up', () => {
    expect(stack, 'the lower-third stack').not.toBe('')
    expect(px(find(shown, /^bottom-/))).toBeGreaterThan(SEEK_TOP.base)
    expect(px(find(shown, /^sm:bottom-/))).toBeGreaterThan(SEEK_TOP.sm)
  })

  it('never runs off the top of a small player: the stack ends there and the text scrolls', () => {
    expect(overlaySrc).toMatch(/'pointer-events-auto flex min-h-0 w-fit /)
    expect(overlaySrc).toMatch(/tabIndex=\{scrolls \? 0 : undefined\}/)
    expect(overlaySrc).toContain("scrolls ? 'overflow-x-hidden overflow-y-auto overscroll-contain' : 'overflow-hidden'")
    expect(overlaySrc).toContain('el.scrollHeight > el.clientHeight + 6')
  })

  it('gives its dismiss button a 44 px target that reaches only 2 px above it', () => {
    const btn = /'pointer-events-auto relative grid size-8 [^']*'/.exec(overlaySrc)?.[0] ?? ''
    const c = words(btn.slice(1, -1))
    expect(32 - px(find(c, /^after:-top-/)) - px(find(c, /^after:-bottom-/))).toBe(44)
    expect(-px(find(c, /^after:-top-/))).toBe(2)
  })

  it('keeps that 44 px target 44 px wide inside the card’s clipped edge and the player’s', () => {
    const btn = /'pointer-events-auto relative grid size-8 [^']*'/.exec(overlaySrc)?.[0] ?? ''
    const c = words(btn.slice(1, -1))
    const left = -px(find(c, /^after:-left-/))
    const right = -px(find(c, /^after:-right-/))
    expect(32 + left + right).toBe(44)
    // the card (overflow-hidden) clips anything past its edge: the reach to the right fits in the
    // padding beside the button, at every card width, and in the title strip's 1.2cqw at a 288 px player
    expect(overlaySrc).toMatch(/'pointer-events-auto flex min-h-0 w-fit [^']*overflow-hidden/)
    const column = classesAt(overlaySrc, /<div className="min-h-11 p-0\.5/)
    const pad = column.filter((c) => /^(@\w+:)?p-/.test(c))
    expect(pad.length).toBeGreaterThanOrEqual(3)
    for (const p of pad) expect(right, p).toBeLessThanOrEqual(px(p))
    expect(overlaySrc).toContain('pr-[1.2cqw]')
    expect(right).toBeLessThanOrEqual(288 * 0.012)
  })

  it('stands at least 44 px tall on its own, a one-line card included, so the target’s 10 px below fit', () => {
    const column = classesAt(overlaySrc, /<div className="min-h-11 p-0\.5/)
    expect(px(find(column, /^min-h-/))).toBe(44)
  })

  it('keeps its 44 px with a caption: where both can’t fit the caption gives way, not the card', () => {
    // the rule, as written
    expect(overlaySrc).toContain('const CARD_MIN_PX = 44')
    expect(overlaySrc).toContain('size.room < size.caption + cards * (CARD_MIN_PX + size.gap)')
    expect(overlaySrc).toContain("captionYields && 'invisible absolute inset-x-0 bottom-0 px-[inherit]'")
    // the stack's room on a 16:9 player: up to the player's top, down to its bottom inset
    const gap = px(find(words(stack.slice(1, -1)), /^gap-/))
    const room = (w: number, up: boolean, sm = false) => stackRoom(w, up, sm)
    // a caption's height (the caption's box, above): at a 288 px player 13 px at leading-snug with py-1,
    // 43.75 px for two lines; at 343 px 14 px with py-1.5, 31.25 px for one line, 50.5 for two
    const caption = (w: number, lines: number, sm = false) => captionBox(w, sm).height(lines)
    expect([caption(288, 2), caption(343, 1), caption(343, 2)]).toEqual([43.75, 31.25, 50.5])
    const yields = (w: number, up: boolean, lines: number, sm = false) => room(w, up, sm) < caption(w, lines, sm) + 1 * (44 + gap)
    // the verifier's case: paused on a 320 px phone (288 px player) and at 375 (343), a two-line caption
    // used to leave the card 7.5 and 38.4 px; now the caption gives way and the card keeps its height
    expect(room(288, true) - caption(288, 2) - gap).toBeLessThan(44)
    expect(yields(288, true, 2)).toBe(true)
    expect(yields(343, true, 2)).toBe(true)
    // ... and comes back when the controls hide, or with a one-line caption at 343
    expect(yields(288, false, 2)).toBe(false)
    expect(yields(343, true, 1)).toBe(false)
    // a 768 px window's 648 px player has room for both with the controls up, three lines and all
    expect(yields(648, true, 3, true)).toBe(false)
  })
})

describe('a caption', () => {
  /**
   * every player width to check from 288 px (a 320 px phone's player): below sm up to 639, and from sm up
   * to 1920, where a short window holds the player small too (LessonPage keeps it within the window's
   * height from md: 288 px wide in a window 274 px tall)
   */
  const widths = (sm: boolean) => Array.from({ length: (sm ? 1920 : 639) - 288 + 1 }, (_, i) => 288 + i)
  /** the most lines a cue takes on a player `w` px wide, every advance width taken `wider` times */
  const linesOn = (box: ReturnType<typeof captionBox>, wider = WIDER) => mostLinesIn(box.textWidth / (box.size * wider), box.keepsLines)

  it('is measured over every cue of every lesson', () => {
    const files = new Set(CUES.map((c) => c.file))
    expect(files.size).toBeGreaterThanOrEqual(15)
    expect(files).toContain('/media/captions/first-principles.vtt')
    expect(CUES.length).toBeGreaterThan(1400)
    // a cue is at most two lines as written (render.py balances a long one over two)
    expect(Math.max(...CUES.map((c) => c.lines.length))).toBe(2)
  })

  it('fits between the player’s top and the control bar at every player width from 288 px, every cue', () => {
    // The stack ends at the player's top, which clips: a caption taller than the room lost its first
    // line there with the controls up on a 320 px phone (a quarter to a third of the cues in the lessons
    // the checks measured).
    const over: string[] = []
    for (const sm of [false, true]) {
      for (const w of widths(sm)) {
        const box = captionBox(w, sm)
        const height = box.height(linesOn(box))
        const room = stackRoom(w, true, sm)
        if (!(height <= room)) over.push(`${sm ? 'from sm' : 'below sm'} ${w} px: ${height.toFixed(1)} px in ${room.toFixed(1)}`)
      }
    }
    expect(over).toEqual([])
    // the tightest: a 320 px phone's 288 px player, the longest cues 3 lines of 13 px in its 66 px
    const phone = captionBox(288, false)
    expect({ size: phone.size, lines: linesOn(phone), height: phone.height(linesOn(phone)), room: stackRoom(288, true, false) }).toEqual({
      size: 13,
      lines: 3,
      height: 61.625,
      room: 66,
    })
    // and with the controls hidden there is more room still
    for (const sm of [false, true]) for (const w of widths(sm)) expect(stackRoom(w, false, sm)).toBeGreaterThan(stackRoom(w, true, sm))
  })

  it('keeps a cue’s own two lines on a player from 576 px, where each fits on one line', () => {
    const widest = Math.max(...CUES.flatMap((c) => c.lines.map(emWide)))
    const kept: number[] = []
    const wrapped: string[] = []
    for (const sm of [false, true]) {
      for (const w of widths(sm)) {
        const box = captionBox(w, sm)
        if (!box.keepsLines) continue
        kept.push(w)
        // 5% to spare: a line set wider than the box would wrap on its own, leaving a word alone
        if (widest * box.size * 1.05 > box.textWidth) wrapped.push(`${sm ? 'from sm' : 'below sm'} ${w} px`)
      }
    }
    expect(Math.min(...kept)).toBe(576)
    expect(wrapped).toEqual([])
    // under 576 px the words flow as one paragraph, its lines evened out
    expect(captionBox(575, true).keepsLines).toBe(false)
    expect(captionClasses).toEqual(expect.arrayContaining(['text-balance', '@xl:whitespace-pre-line']))
    expect(captionClasses).not.toContain('whitespace-pre-line')
  })

  it('reads at 13 px or more at every width', () => {
    for (const sm of [false, true]) for (const w of widths(sm)) expect(captionBox(w, sm).size).toBeGreaterThanOrEqual(13)
    expect({ phone: captionBox(320, false).size, side: captionBox(383, true).size, sm: captionBox(384, true).size, big: captionBox(1024, true).size }).toEqual({
      phone: 14,
      side: 14,
      sm: 18,
      big: 24,
    })
  })

  it('ran off the top of a 288 px player with the classes it had before (the cue’s own lines, 14 px)', () => {
    const before = words('max-w-[90%] whitespace-pre-line rounded-md bg-black/80 px-3 py-1.5 text-center text-sm leading-snug font-medium text-white sm:text-lg @5xl:text-2xl')
    const box = captionBoxOf(before, 288, false)
    // even at the font's own widths, the longest cues took 4 lines, 89 px in 66
    const lines = mostLinesIn(box.textWidth / box.size, box.keepsLines)
    expect(lines).toBe(4)
    expect(box.height(lines)).toBe(89)
    expect(box.height(lines)).toBeGreaterThan(stackRoom(288, true, false))
  })
})

describe('a caption and the title strip', () => {
  const strip = overlaySrc.slice(overlaySrc.indexOf('function TitleStrip'))
  const stripClasses = classesAt(strip, /data-title-strip=""/)
  const py = Number(/^py-\[([\d.]+)cqw\]$/.exec(find(stripClasses, /^py-\[/) ?? '')?.[1])
  /**
   * px tall on a player `w` px wide, its title on `lines` lines: the strip's items are centred, the
   * tallest its 32 px dismiss button or the title (clamp(0.85rem, 2.9cqw, 2.6rem) at leading-tight), with
   * 1.1cqw above and below
   */
  const stripHeight = (w: number, lines = 1) => 2 * (py / 100) * w + Math.max(lines * Math.min(Math.max(0.85 * REM, 0.029 * w), 2.6 * REM) * 1.25, 32)
  /** the first cue of first principles, under its title strip from 0 to 8.6 s */
  const first = CUES.find((c) => c.file.endsWith('/first-principles.vtt'))!
  /** px from the player's top to the caption's top, the first cue on a phone's player `w` px wide (the font's own widths) */
  const firstTop = (w: number, controlsUp: boolean) => {
    const box = captionBox(w, false)
    const lines = box.keepsLines
      ? first.lines.reduce((sum, line) => sum + wrappedLines(wordsEm(line), box.textWidth / box.size), 0)
      : wrappedLines(first.lines.flatMap(wordsEm), box.textWidth / box.size)
    return stackRoom(w, controlsUp, false) - box.height(lines)
  }

  it('found the strip’s sizes', () => {
    expect(py).toBe(1.1)
    expect(strip).toContain('text-[length:clamp(0.85rem,2.9cqw,2.6rem)] font-bold leading-tight')
    expect(first.at).toBe('00:00:00.190')
    expect(stripHeight(288)).toBeCloseTo(38.3, 1)
    expect(stripHeight(343)).toBeCloseTo(39.5, 1)
  })

  it('gives way while it would cover the strip: with the controls up on a phone (checks of Dec 6)', () => {
    // a 320 px phone (288 px player): the first cue's three lines started 4.4 px below the player's top
    // and covered 34 of the strip's 38 px, the title cut to "Deriva"; a 375 px phone (343): 12 of 39.5
    const covered = (w: number) => stripHeight(w) - firstTop(w, true)
    expect(covered(288)).toBeCloseTo(34, 0)
    expect(covered(343)).toBeCloseTo(12.4, 0)
    for (const w of [288, 343]) {
      const caption = { top: firstTop(w, true), bottom: stackRoom(w, true, false) }
      expect(overlapsVertically(caption, { top: 0, bottom: stripHeight(w) }), `${w} px`).toBe(true)
    }
    // a 414 px phone (382 px player): already clear
    expect(firstTop(382, true)).toBeGreaterThan(stripHeight(382))
    // so the caption gives way to the strip as it does to the paused Play, in place, unseen
    expect(overlaySrc).toContain('const captionOverStrip = useCaptionCovers(stackEl, captionEl, stripEl)')
    expect(overlaySrc).toContain('<TitleStrip key={title.key} ref={setStripEl}')
    expect(overlaySrc).toMatch(/function TitleStrip\(\{ callout, onDismiss, ref \}: [^\n]*\) \{\s*return \(\s*<div\s+ref=\{ref\}/)
    expect(overlaySrc).toContain("(captionUnderPlay || captionOverStrip) && 'invisible'")
  })

  it('is back once the controls hide: with them hidden no cue reaches the strip, at any player width from 288 px', () => {
    const over: string[] = []
    for (const sm of [false, true]) {
      for (let w = 288; w <= (sm ? 1920 : 639); w++) {
        const box = captionBox(w, sm)
        const lines = mostLinesIn(box.textWidth / (box.size * WIDER), box.keepsLines)
        const top = stackRoom(w, false, sm) - box.height(lines)
        // a two-line title strip, the tallest
        if (top < stripHeight(w, 2)) over.push(`${sm ? 'from sm' : 'below sm'} ${w} px: caption at ${top.toFixed(1)}, strip ${stripHeight(w, 2).toFixed(1)}`)
      }
    }
    expect(over).toEqual([])
    // the first cue at 288 px: 84 px down, the strip 38 px tall
    expect(firstTop(288, false)).toBeGreaterThan(80)
  })
})

describe('the error message', () => {
  const at = playerSrc.search(/\{error \? \(/)
  const errorSrc = playerSrc.slice(at, playerSrc.indexOf('{/* control bar */}'))
  const alert = classesAt(errorSrc, /role="alert"/)
  const icon = classesAt(errorSrc, /<AlertIcon/)
  const title = classesAt(errorSrc, /<p className="mt-3/)
  const line = classesAt(errorSrc, /<p className="mt-1/)
  const button = classesAt(errorSrc, /<button/)
  const zOf = (c: string | undefined) => Number(/z-(\d+)$/.exec(c ?? '')?.[1])
  const TITLE = 'We couldn’t load this video.'
  const LINE = 'Check your connection, then try again.'

  it('found the message', () => {
    expect(at).toBeGreaterThan(0)
    expect(errorSrc).toContain(`>${TITLE}</p>`)
    expect(errorSrc).toContain(`>${LINE}</p>`)
    expect(errorSrc).toContain('Try again')
  })

  it('is drawn over the control bar, so a tap on Try again reaches it on any player (checks of Dec 6)', () => {
    // under the bar, on a phone's player Try again sat on the seek bar (a tap seeked to 4:36) or under
    // the Captions and Settings buttons: 0 of 45 points on it at 320 and 390 px, 16 at 600
    expect(alert).toEqual(expect.arrayContaining(['absolute', 'inset-0', 'grid', 'place-items-center']))
    expect(zOf(find(alert, /^z-/))).toBeGreaterThan(zOf(find(bar, /^z-/)))
    // the callout overlay is z-20 too, but comes first, so the message is drawn over it (and it holds
    // nothing during an error)
    expect(playerSrc.indexOf('<CalloutOverlay')).toBeLessThan(at)
    expect(playerSrc).toContain('const overlayOn = started && !ended && !error')
    // nothing else that reaches over the bar shows during an error: the poster and the paused Play
    expect(playerSrc).toMatch(/const showPoster = !started && !error /)
    expect(playerSrc).toMatch(/const showBigPlay = [^\n]*&& !error\n/)
    // a 44 px target
    expect(px(find(button, /^h-/))).toBe(44)
  })

  it('leaves no control under it for Tab to reach, and takes the focus that was in the player', () => {
    // the bar under the 80% scrim: focus on its Play (a Play on a failed video raised the error) or on
    // Seek, Captions or Settings was all but invisible, and those controls can do nothing for the video
    const barTag = playerSrc.slice(playerSrc.indexOf('{/* control bar */}'), playerSrc.indexOf("'absolute inset-x-0 bottom-0 z-10"))
    expect(barTag).toMatch(/^\{\/\* control bar \*\/\}\s*<div\s+(?:\/\/[^\n]*\n\s*)*inert=\{error\}\s/)
    // focus in the player moves to Try again as the message comes, in a layout effect: before the
    // browser lays the inert bar out and drops the focus to the page
    expect(playerSrc).toMatch(
      /useLayoutEffect\(\(\) => \{\s*if \(!error\) return\s*const wasIn = focusWasInPlayer\.current\s*focusWasInPlayer\.current = false\s*const active = document\.activeElement\s*const dropped = wasIn && \(active === null \|\| active === document\.body\)\s*if \(dropped \|\| containerRef\.current\?\.contains\(active\)\) retryRef\.current\?\.focus\(\{ preventScroll: true \}\)\s*\}, \[error\]\)/,
    )
    expect(errorSrc).toMatch(/<button\s+ref=\{retryRef\}\s+type="button"/)
    // and Try again hands it back: the bar is no longer inert when its Play takes the focus (flushSync),
    // so focus is in the player again if the video fails once more, and moves back to Try again
    expect(errorSrc).toMatch(
      /onClick=\{\(\) => \{\s*(?:\/\/[^\n]*\n\s*)*flushSync\(\(\) => setError\(false\)\)\s*playPauseRef\.current\?\.focus\(\{ preventScroll: true \}\)\s*videoRef\.current\?\.load\(\)\s*\}\}/,
    )
    expect(playerSrc).toMatch(/^import \{ flushSync \} from 'react-dom'$/m)
  })

  it('takes the focus from a button it removes too, like the poster Play (checks of Dec 6)', () => {
    // the poster's Play, Resume and Start over, the paused Play and a card's close button all go in the
    // commit that shows the message, and the browser leaves their focus on the page before the layout
    // effect looks: so where focus was is noted as the video fails, before the message is set
    expect(playerSrc).toMatch(/const showPoster = !started && !error /)
    expect(playerSrc).toMatch(
      /const raiseError = useCallback\(\(\) => \{\s*focusWasInPlayer\.current = Boolean\(containerRef\.current\?\.contains\(document\.activeElement\)\)\s*setError\(true\)\s*\}, \[\]\)/,
    )
    // every failure goes through it: the error event, the check as the listeners go on, a refused Play
    expect(playerSrc.match(/setError\(true\)/g)).toHaveLength(1)
    expect(playerSrc.match(/raiseError\(\)/g)).toHaveLength(2)
    // and only focus the message took away is moved: focus the learner put elsewhere on the page stays
    expect(playerSrc).toContain('const dropped = wasIn && (active === null || active === document.body)')
  })

  it('fits on the player at every width from 288 px, Try again whole on it', () => {
    const compact = Number(/^@max-\[([\d.]+)rem\]:p-/.exec(find(alert, /^@max-\[[\d.]+rem\]:p-/) ?? '')?.[1]) * REM
    expect(compact).toBe(360)
    expect(icon).toEqual(expect.arrayContaining(['@max-[22.5rem]:hidden']))
    expect(title).toEqual(expect.arrayContaining(['mt-3', '@max-[22.5rem]:mt-0', '@max-[22.5rem]:text-base']))
    expect(line).toContain('text-sm')
    // The title takes the page's body size (16 to 20 px on a 1.35 line, index.css), 16 px on a 24 px line
    // under a 360 px player; the second line 14 px on a 20 px line; the icon 28 px and 12 px above the
    // title; Try again 44 px, 16 px below the line. Every width 10% wider than the font's own.
    const low: string[] = []
    for (let w = 288; w <= 1920; w++) {
      const small = w < compact
      const pad = px(find(alert, small ? /^@max-\[[\d.]+rem\]:p-/ : /^p-/))
      const textWidth = Math.min(w - 2 * pad, 24 * REM) // max-w-sm
      const titleSize = small ? 16 : 20
      const titleLine = small ? 24 : 20 * 1.35
      const titleLines = wrappedLines(wordsEm(TITLE), textWidth / (titleSize * WIDER))
      const lineLines = wrappedLines(wordsEm(LINE), textWidth / (14 * WIDER))
      const block =
        (small ? 0 : 28 + px(find(title, /^mt-/))) + titleLines * titleLine + px(find(line, /^mt-/)) + lineLines * 20 + px(find(button, /^mt-/)) + 44
      const room = w * (9 / 16) - 2 * pad
      if (block > room) low.push(`${w} px: ${block.toFixed(1)} px in ${room.toFixed(1)}`)
    }
    expect(low).toEqual([])
    // a 320 px phone's 288 px player, 162 px tall: with its icon and 24 px of padding the message took
    // 145.6 px of 114, its top at the padding and Try again 125.6 to 169.6 px down, past the bottom
    const before = 28 + 12 + 16 * 1.35 + 4 + 20 + 16 + 44
    expect(before).toBeCloseTo(145.6, 6)
    expect(24 + before).toBeCloseTo(169.6, 6)
    expect(288 * (9 / 16)).toBe(162)
  })
})

describe('the poster’s Resume and Start over pills', () => {
  const pill = words(/const posterPill =\s*"([^"]*)"/.exec(playerSrc)?.[1] ?? '')

  it('are 44 px targets with a mouse (drawn 36) and on a touch screen (drawn 44), no wider than drawn', () => {
    expect(pill).toEqual(expect.arrayContaining(['relative', 'h-9', 'pointer-coarse:h-11', 'before:absolute', 'before:inset-x-0']))
    // the ::before reaches min(0, 50% - 22 px) above and below: 4 px on a 36 px pill, none on a 44 px one
    expect(pill).toContain('before:inset-y-[min(0px,calc(50%_-_1.375rem))]')
    expect(1.375 * REM * 2).toBe(44)
    expect(playerSrc.match(/className=\{cx\(posterPill,/g)).toHaveLength(2)
  })

  it('sit in a pill with 4 px of padding, so the 4 px reach stays inside it and the two never share a point', () => {
    expect(playerSrc).toMatch(/<div className="pointer-events-auto flex animate-pop-in items-center gap-1 rounded-full bg-black\/80 p-1 /)
  })

  it('sit, at any pointer, in the picture above the seek target: the poster block’s bottom padding is its top', () => {
    const column = classesAt(playerSrc, /\{showPoster \? \(/)
    expect(px(find(column, /^pb-/))).toBe(SEEK_TOP.base)
    expect(px(find(column, /^sm:pb-/))).toBe(SEEK_TOP.sm)
    expect(column.filter((c) => c.includes('pointer-coarse:'))).toEqual([])
  })
})

describe('the poster’s length pill', () => {
  const at = playerSrc.search(/data-poster-length=""/)
  const tag = at < 0 ? '' : playerSrc.slice(at, playerSrc.indexOf('>', at))
  /** the wrapper's classes, and the ones it adds while the Resume pills show */
  const wrapperCx = /className=\{cx\(\s*"([^"]*)",\s*resumeOffer !== null && '([^']*)',?\s*\)\}/.exec(tag)
  const wrapper = words(wrapperCx?.[1] ?? '')
  const besideResume = words(wrapperCx?.[2] ?? '')
  const pill = classesAt(playerSrc.slice(Math.max(0, at)), /<p className=/)
  const column = classesAt(playerSrc, /\{showPoster \? \(/)
  const play = classesAt(playerSrc, /aria-label=\{`Play video/)
  const zOf = (c: string | undefined) => Number(/z-(\d+)$/.exec(c ?? '')?.[1])
  /** the player width (px) under which a `max-sm:@max-[Nrem]:` or `sm:@max-[Nrem]:` class applies */
  const under = (classes: string[], viewport: 'max-sm' | 'sm', utility: string): number => {
    const c = classes.find((k) => k.startsWith(`${viewport}:@max-[`) && k.endsWith(`]:${utility}`))
    expect(c, `${viewport}:@max-[…]:${utility}`).toBeDefined()
    return Number(/@max-\[([\d.]+)rem\]/.exec(c!)?.[1]) * REM
  }

  it('found the wrapper’s classes', () => {
    expect(wrapperCx, 'the wrapper’s cx(...)').not.toBeNull()
  })

  it('sits above the seek target at every player width, beside the Play on a small player (R582, owner: 44 px targets)', () => {
    // Below sm: the Play 56 px, a 6 px gap, the pill 24 (12 px text on a 16 px line, 4 px above and below).
    // From sm: the Play 80 (96 on a player from 1024 px), a 14 px gap, the pill 0.8 rem on text-xs's 4/3
    // line, which sm:text-[0.8rem] leaves as it is (25.1 px; 14 px text on a 20 px line, 28, from 1024).
    // The Resume pills: 44 px drawn on a touch screen in a pill with 4 px of padding, 52 (44 with a mouse).
    const PY = 2 * px(find(pill, /^py-/))
    const RESUME = 44 + 2 * 4
    const sizes = (w: number, sm: boolean) => {
      const big = sm && w >= CONTAINER['5xl'] * REM
      return sm
        ? { play: px(find(play, big ? /^@5xl:size-/ : /^sm:size-/)), gap: px(find(column, /^sm:gap-/)), pill: (big ? 20 : 0.8 * REM * (4 / 3)) + PY }
        : { play: px(find(play, /^size-/)), gap: px(find(column, /^gap-/)), pill: 16 + PY }
    }
    const compactUnder = { base: under(column, 'max-sm', 'flex-row'), sm: under(column, 'sm', 'flex-row') }
    expect(compactUnder).toEqual({ base: 360, sm: 432 })
    // beside the Resume pills there is no room (they take most of a phone's width): the pill gives way
    // on the same players
    expect({ base: under(besideResume, 'max-sm', 'hidden'), sm: under(besideResume, 'sm', 'hidden') }).toEqual(compactUnder)
    const rowGap = px(find(column, /^max-sm:@max-\[[\d.]+rem\]:gap-/))
    expect(rowGap).toBe(12)

    const low: string[] = []
    const check = (w: number, sm: boolean) => {
      const s = sizes(w, sm)
      const compact = w < (sm ? compactUnder.sm : compactUnder.base)
      /** the picture above the seek target, where the poster block is centred */
      const room = w * (9 / 16) - (sm ? SEEK_TOP.sm : SEEK_TOP.base)
      const blocks = compact ? { play: s.play, resume: RESUME } : { play: s.play + s.gap + s.pill, resume: RESUME + s.gap + s.pill }
      for (const [name, height] of Object.entries(blocks)) {
        // what is left above and below the block: at least the Play's 4 px ring, so the whole block
        // (and the pill's tap box, the pill's size) sits on the picture above the seek target
        const margin = (room - height) / 2
        if (margin < 4) low.push(`${sm ? 'from sm' : 'below sm'} ${w} px, ${name}: ${margin.toFixed(1)} px`)
      }
      // side by side the Play, the gap and the widest pill ("14:23 · 12 chapters", about 140 px at 12 px
      // and 155 at 0.8 rem) fit inside the poster's 12 px side padding
      if (compact && s.play + (sm ? s.gap : rowGap) + (sm ? 160 : 145) > w - 24) low.push(`${w} px: no room beside the Play`)
    }
    // below sm: a 320 px phone's 288 px player and up
    for (let w = 288; w < 640; w++) check(w, false)
    // from sm: a phone on its side gets a player only as tall as the window under the header (LessonPage,
    // from 768 px): 328 px wide in a 297 px tall window
    for (let w = 328; w <= 1920; w++) check(w, true)
    expect(low).toEqual([])
    // a 320 px phone (288 px player), measured with the pill under the Play: its top 22 px were on the
    // seek target. Now 70 px of picture holds the 56 px Play with the pill beside it, 7 px to spare
    expect(288 * (9 / 16) - SEEK_TOP.base).toBe(70)
  })

  it('so on a touch screen a tap on it plays, as the Play button does, taken above the control bar', () => {
    // the control bar is drawn above the poster: the column has no z-index of its own
    expect(zOf(find(bar, /^z-/))).toBe(10)
    expect(column.filter((c) => /^z-/.test(c))).toEqual([])
    expect(tag).toContain('onClick={startPlay}')
    expect(tag).toContain('aria-hidden="true"')
    // an invisible box the pill's size, above the control bar
    expect(wrapper).toEqual(
      expect.arrayContaining(['relative', 'pointer-coarse:pointer-events-auto', 'after:absolute', 'after:inset-0', 'after:z-20', "after:content-['']"]),
    )
    expect(zOf(find(wrapper, /^after:z-/))).toBeGreaterThan(zOf(find(bar, /^z-/)))
  })

  it('takes no clicks with a mouse, as before (they reach the picture or the seek bar under it)', () => {
    expect(column).toContain('pointer-events-none')
    expect(wrapper.filter((c) => c === 'pointer-events-auto' || c.startsWith('pointer-fine:'))).toEqual([])
  })

  it('is drawn where it was, under the control bar, so its menus, tooltips and the seek time draw over it', () => {
    expect(wrapper.filter((c) => /^z-/.test(c))).toEqual([])
    expect(pill.filter((c) => /^(z-|relative$|absolute$)/.test(c))).toEqual([])
    expect(pill).toEqual(expect.arrayContaining(['rounded-full', 'bg-black/60', 'backdrop-blur-sm']))
  })

  it('takes no taps while a menu is open (on a phone the menu covers the picture): the menu does', () => {
    expect(wrapper).toContain('group-has-[[role=menu]]/player:pointer-events-none')
    // the settings menu is a role="menu" only while it is open
    expect(settingsSrc).toMatch(/\{open \? \(\s*<div\s+id=\{`\$\{id\}-menu`\}\s+role="menu"/)
  })

  it('stays hidden from screen readers: the Play button’s name already gives the length', () => {
    expect(playerSrc).toContain('aria-label={`Play video (${spokenDuration(duration)}')
  })
})

describe('the big Play shown while paused', () => {
  const at = playerSrc.search(/\{showBigPlay \? \(/)
  const column = classesAt(playerSrc, /\{showBigPlay \? \(/)
  const button = classesAt(playerSrc.slice(at), /aria-label="Play"/)
  const zOf = (c: string | undefined) => Number(/z-(\d+)$/.exec(c ?? '')?.[1])
  /** the button's size at player width `w`, below sm or from sm (96 px on a player from 1024 px) */
  const playSize = (w: number, sm: boolean) =>
    px(find(button, !sm ? /^size-/ : w >= CONTAINER['5xl'] * REM ? /^@5xl:size-/ : /^sm:size-/))
  /** px from the player's top to the button's top: centred in the picture above the seek target */
  const playTop = (w: number, sm: boolean) => (w * (9 / 16) - (sm ? SEEK_TOP.sm : SEEK_TOP.base) - playSize(w, sm)) / 2
  /**
   * px from the player's bottom to the top of the control bar's box: the seek bar's band in the flow
   * starts 20 px (its pull) under the target's top, and the bar's top padding sits on that band
   */
  const BAR_TOP = {
    base: SEEK_TOP.base + seekPull + px(find(bar, /^pt-/)),
    sm: SEEK_TOP.sm + seekPull + px(find(bar, /^sm:pt-/)),
  }

  it('sits, its tap box too, in the picture above the seek target at every player width (owner: 44 px targets)', () => {
    // Centred in the whole player it reached the target on a phone: on a 288 px player (320 phone) the
    // 56 px button spanned 53 to 109 px from the top and the target 70 to 114, so a tap on the track
    // there played. Now its column's bottom padding is the target's top, as the poster block's is.
    expect(column).toEqual(expect.arrayContaining(['absolute', 'inset-0', 'grid', 'place-items-center']))
    expect(px(find(column, /^pb-/))).toBe(SEEK_TOP.base)
    expect(px(find(column, /^sm:pb-/))).toBe(SEEK_TOP.sm)
    // at any pointer, as the poster block
    expect(column.filter((c) => c.includes('pointer-coarse:') || c.includes('pointer-fine:'))).toEqual([])
    expect({ base: playSize(288, false), sm: playSize(640, true), big: playSize(1024, true) }).toEqual({ base: 56, sm: 80, big: 96 })
    // the tap box is the button's own box (inset-0), reaching no further
    expect(button.filter((c) => /after:-?(inset|top|bottom|left|right)-/.test(c))).toEqual(['pointer-coarse:after:inset-0'])
    const ring = Number(/^ring-(\d+)$/.exec(find(button, /^ring-\d+$/) ?? '')?.[1])
    const hover = Number(/^hover:scale-(\d+)$/.exec(find(button, /^hover:scale-\d+$/) ?? '')?.[1]) / 100
    expect({ ring, hover }).toEqual({ ring: 4, hover: 1.05 })

    const low: string[] = []
    const check = (w: number, sm: boolean) => {
      const size = playSize(w, sm)
      /** what is left above and below the button in the picture above the seek target */
      const margin = playTop(w, sm)
      // at least its 4 px ring, so the button and its tap box (the button's size) never reach the
      // target, and a mouse's hover scale never brings it there either
      if (margin < ring) low.push(`${sm ? 'from sm' : 'below sm'} ${w} px: ${margin.toFixed(1)} px`)
      if (margin - (size * (hover - 1)) / 2 <= 0) low.push(`${sm ? 'from sm' : 'below sm'} ${w} px, hovered: on the target`)
    }
    // below sm: a 320 px phone's 288 px player and up
    for (let w = 288; w < 640; w++) check(w, false)
    // from sm: a phone on its side gets a 328 px player (LessonPage), up to a wide screen
    for (let w = 328; w <= 1920; w++) check(w, true)
    expect(low).toEqual([])
    // a 320 px phone: 70 px of picture above the target holds the 56 px Play with 7 px above and below
    expect(playTop(288, false)).toBe(7)
  })

  it('needs its touch tap box from sm on a player under 384 px, where the control bar’s top padding reaches over it', () => {
    // the bar's box starts 4 px above the seek target below sm, 20 px from sm
    expect(BAR_TOP).toEqual({ base: 96, sm: 116 })
    const under = (w: number, sm: boolean) => playTop(w, sm) < (sm ? BAR_TOP.sm - SEEK_TOP.sm : BAR_TOP.base - SEEK_TOP.base)
    // below sm the button clears the bar's box at every width; from sm up to 383 px its lower part is
    // under the bar's top padding, where the ::after above the bar (z-20 over its z-10) takes the tap
    const covered: number[] = []
    for (let w = 288; w < 640; w++) if (under(w, false)) covered.push(w)
    expect(covered).toEqual([])
    for (let w = 328; w <= 1920; w++) if (under(w, true)) covered.push(w)
    expect(covered.length ? [covered[0], covered.at(-1)] : []).toEqual([328, 383])
  })

  it('steps aside while a callout covers it: a correction or key-step card, or the title strip', () => {
    // the overlay marks them; the button stays while it has keyboard focus (z-30 over the overlay's z-20)
    expect(overlaySrc).toMatch(/data-lower-third=""/)
    expect(overlaySrc).toMatch(/function TitleStrip[\s\S]*?data-title-strip=""/)
    expect(column).toEqual(
      expect.arrayContaining([
        'focus-within:z-30',
        'group-has-[[data-lower-third]]/player:not-focus-within:hidden',
        'group-has-[[data-title-strip]]/player:not-focus-within:hidden',
      ]),
    )
    expect(overlaySrc).toMatch(/<div className="pointer-events-none absolute inset-0 z-20 \[container-type:size\]"/)
    // why the strip: at a 288 px player it is at least 38 px tall (its tallest item is the 32 px dismiss
    // button, over a one-line title's 17 px line, with 1.1cqw above and below; a two-line title is taller)
    // and the button's top is 7 px from the player's top, so the two would overlap
    const strip = overlaySrc.slice(overlaySrc.indexOf('function TitleStrip'))
    const stripClasses = classesAt(strip, /data-title-strip=""/)
    const py = Number(/^py-\[([\d.]+)cqw\]$/.exec(find(stripClasses, /^py-\[/) ?? '')?.[1])
    expect(py).toBe(1.1)
    expect(overlaySrc).toMatch(/'pointer-events-auto relative grid size-8 /)
    expect(strip).toContain('text-[length:clamp(0.85rem,2.9cqw,2.6rem)] font-bold leading-tight')
    const line = Math.max(0.85 * REM, 0.029 * 288) * 1.25
    const stripHeight = 2 * (py / 100) * 288 + Math.max(line, 32)
    expect(stripHeight).toBeGreaterThan(38)
    expect(stripHeight).toBeGreaterThan(playTop(288, false))
  })

  it('is not covered by a caption: one that would cover it gives way while it shows', () => {
    // a one-line caption (25.9 px there) stands on the stack's bottom, 96 px above the player's bottom
    // with the controls up (always, while paused): at a 288 px player it would cover the button's lower 23 px
    const h = (288 * 9) / 16
    const caption = { top: stackRoom(288, true, false) - captionBox(288, false).height(1), bottom: stackRoom(288, true, false) }
    expect(caption.bottom).toBe(h - 96)
    const play = { top: playTop(288, false), bottom: playTop(288, false) + 56 }
    expect(overlapsVertically(caption, play)).toBe(true)
    expect(play.bottom - caption.top).toBeCloseTo(22.875, 3)
    // a hidden button (a card or the title strip is up) has an empty box: the caption stays
    expect(overlapsVertically(caption, { top: 0, bottom: 0 })).toBe(false)
    expect(overlapsVertically({ top: 0, bottom: 10 }, { top: 10, bottom: 20 })).toBe(false)
    // wired up: the player hands the overlay its paused Play, and the caption hides in place
    expect(playerSrc).toContain('pausedPlay={showBigPlay ? bigPlayEl : null}')
    expect(playerSrc).toMatch(/aria-label="Play"\s+ref=\{setBigPlayEl\}/)
    expect(overlaySrc).toContain('const captionUnderPlay = useCaptionCovers(stackEl, captionEl, pausedPlay)')
    expect(overlaySrc).toContain("(captionUnderPlay || captionOverStrip) && 'invisible'")
  })

  it('takes a tap on any part of it above the control bar on a touch screen (checks of Dec 1)', () => {
    expect(column.filter((c) => /^z-/.test(c))).toEqual([])
    // on a touch screen, an invisible box the button's size and shape, above the bar
    expect(button).toEqual(
      expect.arrayContaining([
        'relative',
        'pointer-coarse:after:absolute',
        'pointer-coarse:after:inset-0',
        'pointer-coarse:after:z-20',
        'pointer-coarse:after:rounded-full',
        "pointer-coarse:after:content-['']",
      ]),
    )
    expect(zOf(find(button, /^pointer-coarse:after:z-/))).toBeGreaterThan(zOf(find(bar, /^z-/)))
  })

  it('is drawn where it was, under the bar; while a menu is open only its box steps aside', () => {
    expect(button.filter((c) => /^z-/.test(c))).toEqual([])
    expect(button).toContain('group-has-[[role=menu]]/player:after:pointer-events-none')
    // the button itself still takes a click on its uncovered part, closing the menu and playing (verifier, Dec 1)
    expect(button).not.toContain('group-has-[[role=menu]]/player:pointer-events-none')
  })

  it('has no box with a mouse: the hover scale would sink it under the bar and flicker (verifier, Dec 1)', () => {
    expect(button).toContain('hover:scale-105')
    expect(button.filter((c) => /^after:/.test(c) && c !== 'after:pointer-events-none')).toEqual([])
  })
})

describe('the button row', () => {
  // Widths measured in Chrome (worst cases): every button 44; the volume slider 80 and 6 after it;
  // 6 before the time; the time "14:20 / 14:23" 109.2 px at 14 px (from sm), 99.8 at 12.8 px (below
  // sm), "14:20" alone 42; the "1.25×" speed button 54.4; 2 px between items.
  const BTN = 44
  const GAP = 2
  const at = (marker: RegExp) => classesAt(playerSrc, marker)
  const tierOf = (classes: string[], display: RegExp): number => {
    const c = find(classes, display)
    expect(c, String(display)).toBeDefined()
    const variant = c!.split(':').filter((v) => v.startsWith('@')).at(-1)!
    return containerMin(variant)
  }
  const skips = tierOf(at(/data-player-skips=""/), /:flex$/)
  const pip = tierOf(at(/data-player-pip=""/), /:contents$/)
  const keys = tierOf(at(/data-player-shortcuts=""/), /:contents$/)
  const mute = tierOf(classesAt(volumeSrc, /<div className="mr-1.5/), /:flex$/)
  const slider = tierOf(classesAt(volumeSrc, /<div className="relative hidden h-11/), /:flex$/)
  const time = at(/data-player-time=""/)
  const total = words(/<span className="([^"]*)"> \/ \{formatClock\(duration\)\}/.exec(playerSrc)?.[1] ?? '')

  it('shows the optional controls by the player’s width, mouse-only ones for a mouse alone', () => {
    expect({ mute, skips, slider, pip, keys }).toEqual({ mute: 448, skips: 528, slider: 608, pip: 672, keys: 768 })
    expect(find(classesAt(volumeSrc, /<div className="relative hidden h-11/), /:flex$/)).toMatch(/^pointer-fine:/)
    expect(find(at(/data-player-shortcuts=""/), /:contents$/)).toMatch(/^pointer-fine:/)
    expect(time).toEqual(expect.arrayContaining(['shrink-0', 'whitespace-nowrap']))
    expect(total).toContain('@max-xs:hidden')
    expect(playerSrc).toContain('<div className="ml-auto flex shrink-0 items-center gap-0.5">')
    // one speed control: the "1×" button from sm, the settings menu's speed below it (SettingsMenu.test.ts)
    expect(playerSrc).toMatch(/<SelectMenu\s+className="max-sm:hidden"/)
  })

  /** the row's width at player width `w` (worst case) and the room it has */
  const rowAt = (w: number, desktop: boolean, mouse: boolean) => {
    const items: number[] = [BTN] // play
    if (w >= skips) items.push(BTN * 2 + GAP)
    if (w >= mute) items.push(BTN + 6 + (mouse && w >= slider ? 80 : 0))
    const clock = w < CONTAINER.xs * REM ? 42 : desktop ? 109.2 : 99.8
    items.push(6 + clock)
    // speed, captions, settings (two qualities: always there), picture-in-picture, shortcuts, fullscreen
    const right = [desktop ? 54.4 : 0, BTN, BTN, w >= pip ? BTN : 0, mouse && w >= keys ? BTN : 0, BTN].filter(Boolean)
    items.push(right.reduce((a, b) => a + b, 0) + GAP * (right.length - 1))
    const need = items.reduce((a, b) => a + b, 0) + GAP * (items.length - 1)
    return { need, room: w - (desktop ? 24 : 16) }
  }

  it('fits at every player width, below sm (a 288 px player and up) and from sm (448 px and up)', () => {
    const tight: string[] = []
    for (const mouse of [true, false]) {
      for (let w = 288; w < 640; w++) {
        const { need, room } = rowAt(w, false, mouse)
        if (need > room) tight.push(`phone ${mouse ? 'mouse' : 'touch'} ${w}: ${need.toFixed(1)} > ${room}`)
      }
      for (let w = 448; w <= 1920; w++) {
        const { need, room } = rowAt(w, true, mouse)
        if (need > room) tight.push(`desktop ${mouse ? 'mouse' : 'touch'} ${w}: ${need.toFixed(1)} > ${room}`)
      }
    }
    expect(tight).toEqual([])
  })
})
