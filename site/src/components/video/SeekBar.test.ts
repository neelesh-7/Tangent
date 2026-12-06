/**
 * The video seek bar: its hit area is 44 px tall like every other player control, with a mouse and
 * on a touch screen alike (owner: 44 px targets with a mouse too). It grows upward from the 24 px
 * band the bar takes in the control bar, while that place and the track's position stay the same, so
 * the button row below keeps its clicks and taps.
 * (Rendered to static markup: the tests run without a DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SeekBar } from './SeekBar'
import seekSrc from './SeekBar.tsx?raw'
import { previewShift } from './seekPreview'

const markup = renderToStaticMarkup(
  createElement(SeekBar, {
    video: null,
    duration: 120,
    chapters: [
      { t: 0, title: 'Intro' },
      { t: 30, title: 'Example 1' },
      { t: 75, title: 'Example 2' },
    ],
    onSeek: () => {},
  }),
)

/** Class lists of the elements whose opening tag matches `tag` (e.g. `<div data-seekbar`). */
const classesOf = (tag: RegExp): string[][] =>
  [...markup.matchAll(new RegExp(`${tag.source}[^>]*?class="([^"]*)"`, 'g'))].map((m) => m[1].split(/\s+/))

/** Tailwind spacing class value in px (0.25rem steps, 16 px rem): h-6 = 24, -mt-5 = -20, inset-y-2.5 = 10. */
const px = (classes: string[], prefix: string): number | undefined => {
  const hit = classes.find((c) => new RegExp(`^-?${prefix.replace(/[:]/g, '\\:')}-[\\d.]+$`).test(c))
  if (!hit) return undefined
  const n = Number(hit.slice(hit.lastIndexOf('-') + 1)) * 4
  return hit.startsWith('-') || hit.includes(':-') ? -n : n
}

describe('SeekBar hit area', () => {
  const [wrapper] = classesOf(/<div data-seekbar=""/)

  /** the band the bar takes in the control bar, and that the track, thumb and focus ring are drawn in */
  const BAND = 24

  it('is 44 px tall at any pointer, with no touch-only size', () => {
    expect(px(wrapper, 'h')).toBe(44)
    expect(wrapper.filter((c) => c.startsWith('pointer-coarse:') || c.startsWith('pointer-fine:'))).toEqual([])
  })

  it('grows upward by exactly the extra height, so its place in the control bar stays 24 px', () => {
    const extra = (px(wrapper, 'h') ?? 0) - BAND
    expect(px(wrapper, 'mt')).toBe(-extra)
    // the extra height is kept empty at the top: the content box is the 24 px band at the bottom
    expect(px(wrapper, 'pt')).toBe(extra)
    // nothing else moves or pads the bar
    expect(wrapper.filter((c) => /^-?(m|p)[trblxy]?-/.test(c)).sort()).toEqual(['-mt-5', 'pt-5'])
  })

  it('keeps the track in the middle of the bottom 24 px band and the range input over the whole target', () => {
    // items-center inside the content box (the band): the track's middle 12 px above the bottom, at any height
    expect(wrapper).toEqual(expect.arrayContaining(['flex', 'items-center', 'relative', 'touch-none']))
    const thumb = classesOf(/<span aria-hidden="true"/).find((c) => c.includes('bg-player-accent') && c.includes('rounded-full'))
    // the thumb's centre 12 px (0.75rem) above the bottom too, on the track
    expect(thumb).toEqual(expect.arrayContaining(['top-[calc(100%-0.75rem)]', '-translate-y-1/2']))
    expect(thumb!.filter((c) => c.startsWith('pointer-coarse:'))).toEqual([])
    const [input] = classesOf(/<input/)
    expect(input).toEqual(expect.arrayContaining(['tg-range', 'absolute', 'inset-0', 'h-full', 'w-full']))
    expect(markup).toMatch(/<input[^>]*aria-label="Seek"/)
    expect(markup).not.toMatch(/<input[^>]*disabled/)
  })

  it('draws the focus ring around the 24 px band of the track at either pointer', () => {
    const ring = classesOf(/<span aria-hidden="true"/).find((c) => c.includes('outline-player-focus'))
    expect(ring).toBeDefined()
    expect(ring).toEqual(expect.arrayContaining(['top-5', 'bottom-0']))
    expect((px(wrapper, 'h') ?? 0) - (px(ring!, 'top') ?? 0)).toBe(BAND)
  })

  it('still marks the chapter starts inside the video', () => {
    const marks = classesOf(/<span aria-hidden="true"/).filter((c) => c.includes('w-[3px]'))
    expect(marks).toHaveLength(2)
    expect(markup).toContain('left:25%')
    expect(markup).toContain('left:62.5%')
  })
})

describe('SeekBar time preview', () => {
  // it shows only while the pointer is over the bar, so it is read from the source
  const line = /<span className="(block max-w-48 truncate [^"]*)"/.exec(seekSrc)?.[1].split(/\s+/) ?? []
  const tooltip = /className="(pointer-events-none absolute bottom-full [^"]*)"/.exec(seekSrc)?.[1].split(/\s+/) ?? []

  it('keeps a raised power whole inside the chapter line’s clip (checks of Dec 6)', () => {
    // truncate clips at the line box. The chapter is 0.7 rem (11.2 px) in a text-xs tooltip, whose line
    // is 4/3 of the size: on that 14.93 px line a power's <sup> (75%, raised 0.5 em) put the top of the
    // "²" in "e^(3x² + 7x)" within 0.2 px of the clip, and at some window sizes it was cut flat
    expect(line).toEqual(expect.arrayContaining(['truncate', 'text-[0.7rem]']))
    expect(tooltip).toContain('text-xs')
    const inherited = 0.7 * 16 * (4 / 3)
    const leading = line.filter((c) => /^leading-/.test(c))
    expect(leading).toEqual(['leading-5'])
    // a 20 px line, as the readout beside the time has; it grows evenly above and below the text, so the
    // power has 2.5 px more room above it
    const lineBox = 5 * 4
    expect((lineBox - inherited) / 2).toBeGreaterThanOrEqual(2.5)
    // still one line, cut short with an ellipsis
    expect(line).toEqual(expect.arrayContaining(['block', 'max-w-48']))
  })

  it('stays whole inside the track’s ends, so the player’s edge never cuts it off (checks of Dec 6)', () => {
    // its left is the pointer's place on the track, and its translate keeps it inside the track
    expect(tooltip).not.toContain('-translate-x-1/2')
    expect(seekSrc).toContain('style={{ left: hover.x, translate: previewShift(hover.x, hover.w) }}')
    expect(seekSrc).not.toMatch(/hover\.w - 44/)
    /** the shift the browser works out for a preview `tw` px wide: clamp(MIN, VAL, MAX) is max(MIN, min(VAL, MAX)), a percentage of the preview's own width */
    const shiftOf = (x: number, w: number, tw: number) => {
      const css = previewShift(x, w)
      const m = /^clamp\((-?[\d.]+)px, -50%, calc\((-?[\d.]+)px - 100%\)\)$/.exec(css)
      expect(m, css).not.toBeNull()
      return Math.max(Number(m![1]), Math.min(-tw / 2, Number(m![2]) - tw))
    }
    // tracks: on a 320 px phone's 288 px player and a 390 px phone's 358 (14 px in from each edge below
    // sm), and on players of 688 and 1280 px (18 px in from sm); previews from a time alone ("0:10",
    // about 50 px) to a long chapter line (212 px)
    const out: string[] = []
    for (const w of [288 - 28, 358 - 28, 688 - 36, 1280 - 36]) {
      for (const tw of [50, 120, 186, 212]) {
        for (let x = 0; x <= w; x += 0.5) {
          const left = x + shiftOf(x, w, tw)
          if (left < -1e-9 || left + tw > w + 1e-9) out.push(`track ${w}, preview ${tw}, at ${x}: ${left.toFixed(1)} to ${(left + tw).toFixed(1)}`)
          // centred over the pointer wherever it has the room
          if (x >= tw / 2 && x <= w - tw / 2 && Math.abs(left - (x - tw / 2)) > 1e-9) out.push(`track ${w}, preview ${tw}, at ${x}: not centred`)
        }
      }
    }
    expect(out).toEqual([])
    // the old clamp, its centre 44 px from either end: a 186 px preview at the right end of the bar ran 49 px
    // past the track's end, 31 px past the player's edge from sm (product-rule at 6:27 in a 1280 px window)
    const oldRight = (x: number, w: number, tw: number) => Math.min(Math.max(x, 44), Math.max(44, w - 44)) + tw / 2
    expect(oldRight(1244, 1244, 186) - (1244 + 18)).toBe(31)
    expect(1244 + shiftOf(1244, 1244, 186) + 186).toBe(1244)
  })
})
