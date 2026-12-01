/**
 * The player's layers keep clear of each other at every player width, with a mouse and on a touch
 * screen (owner): the end screen's cards, a correction or key-step card and the poster's Resume pills
 * stay off the seek bar's 44 px target and the button row, and the button row's controls never run
 * into each other (the "1×" speed button once covered the time between 640 and 820 px).
 * Read from the sources (the tests run without a DOM); the widths below were measured in Chrome.
 */
import { describe, expect, it } from 'vitest'
import endCardSrc from './EndCard.tsx?raw'
import playerSrc from './Html5Player.tsx?raw'
import overlaySrc from './CalloutOverlay.tsx?raw'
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
    const hidden = words(/: '(bottom-4 [^']*)'/.exec(overlaySrc)?.[1] ?? '')
    const gap = px(find(words(stack.slice(1, -1)), /^gap-/))
    const room = (w: number, up: boolean, sm = false) =>
      w * (9 / 16) - px(find(up ? shown : hidden, sm ? /^sm:bottom-/ : /^bottom-/))
    // a caption is text-sm (text-lg from sm) at leading-snug with py-1.5: 31.25 px for one line, 50.5 for two
    const caption = (lines: number, font = 14) => lines * font * 1.375 + 2 * 6
    const yields = (w: number, up: boolean, lines: number, sm = false) => room(w, up, sm) < caption(lines, sm ? 18 : 14) + 1 * (44 + gap)
    // the verifier's case: paused on a 320 px phone (288 px player) and at 375 (343), a two-line caption
    // used to leave the card 7.5 and 38.4 px; now the caption gives way and the card keeps its height
    expect(room(288, true) - caption(2) - gap).toBeLessThan(44)
    expect(yields(288, true, 2)).toBe(true)
    expect(yields(343, true, 2)).toBe(true)
    // ... and comes back when the controls hide, or with a one-line caption at 343
    expect(yields(288, false, 2)).toBe(false)
    expect(yields(343, true, 1)).toBe(false)
    // a 768 px window's 648 px player has room for both with the controls up, three lines and all
    expect(yields(648, true, 3, true)).toBe(false)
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

  it('sit high enough below sm, at any pointer, that the length pill clears the track', () => {
    const column = classesAt(playerSrc, /\{showPoster \? \(/)
    expect(column).toEqual(expect.arrayContaining(['pb-16', 'gap-1.5', 'sm:pb-14']))
    expect(column.filter((c) => c.includes('pointer-coarse:'))).toEqual([])
  })
})

describe('the poster’s length pill', () => {
  const at = playerSrc.search(/data-poster-length=""/)
  const tag = at < 0 ? '' : playerSrc.slice(at, playerSrc.indexOf('>', at))
  const wrapper = classesAt(playerSrc, /data-poster-length=""/)
  const pill = classesAt(playerSrc.slice(Math.max(0, at)), /<p className=/)
  const column = classesAt(playerSrc, /\{showPoster \? \(/)
  const play = classesAt(playerSrc, /aria-label=\{`Play video/)
  const zOf = (c: string | undefined) => Number(/z-(\d+)$/.exec(c ?? '')?.[1])

  it('sits on the seek target, or within a finger of it, on phones up to about 400 px wide', () => {
    // the column below sm: the Play button, a gap, then the pill (12 px text on a 16 px line, 4 px
    // above and below), centred in the player above the column's bottom padding
    const PILL = 16 + 2 * px(find(pill, /^py-/))
    const height = px(find(play, /^size-/)) + px(find(column, /^gap-/)) + PILL
    /** the middle of the pill, px above the player's bottom, on a 16:9 player `w` px wide */
    const middle = (w: number) => (w * (9 / 16) + px(find(column, /^pb-/)) - height) / 2 + PILL / 2
    // a 320 px phone (288 px player): the middle of the pill is on the seek target (measured: 10 px in)
    expect(middle(288)).toBeLessThan(SEEK_TOP.base)
    // 375 and 393 (343 and 361 px players): a 32 px touch (16 px around its point) on the middle of the
    // pill reaches the seek target (measured 5.5 and 10.5 px away), and Chrome moves the tap onto it
    expect(middle(343) - SEEK_TOP.base).toBeLessThan(16)
    expect(middle(361) - SEEK_TOP.base).toBeLessThan(16)
    // the control bar is drawn above the poster: the column has no z-index of its own
    expect(zOf(find(bar, /^z-/))).toBe(10)
    expect(column.filter((c) => /^z-/.test(c))).toEqual([])
  })

  it('so on a touch screen a tap on it plays, as the Play button does, taken above the control bar', () => {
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

  it('takes a tap on any part of it above the control bar, which reaches over it on a phone (checks of Dec 1)', () => {
    // centred in the whole player: on a 288 px player (320 phone) the 56 px button spans 53-109 px from the
    // top and the seek target starts 70 px from the top; at 360 even its middle was on the seek input
    expect(px(find(button, /^size-/))).toBe(56)
    expect(column).toEqual(expect.arrayContaining(['absolute', 'inset-0', 'grid', 'place-items-center']))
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
