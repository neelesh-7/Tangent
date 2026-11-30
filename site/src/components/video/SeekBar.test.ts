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
