/**
 * The video seek bar: on a touch screen (pointer: coarse) its hit area is 44 px tall like every
 * other player control, grown upward from the 24 px band it takes with a mouse, while its place in
 * the control bar and the track's position stay the same, so the button row below keeps its taps and
 * the poster's length pill and Resume offer stay clear of the track.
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

  it('is 24 px tall with a mouse and 44 px on a touch screen', () => {
    expect(px(wrapper, 'h')).toBe(24)
    expect(px(wrapper, 'pointer-coarse:h')).toBe(44)
  })

  it('grows upward by exactly the extra height, so its place in the control bar stays 24 px', () => {
    const extra = (px(wrapper, 'pointer-coarse:h') ?? 0) - (px(wrapper, 'h') ?? 0)
    const margin = wrapper.find((c) => c.startsWith('pointer-coarse:-mt-'))
    expect(margin).toBeDefined()
    expect(Number(margin!.slice('pointer-coarse:-mt-'.length)) * 4).toBe(extra)
    // nothing else moves the bar with a mouse: no margin or padding outside the touch variant
    expect(wrapper.filter((c) => /^-?(m|p)[trblxy]?-/.test(c))).toEqual([])
  })

  it('keeps the track where it is with a mouse (bottom 24 px band) and the range input over all of it', () => {
    expect(wrapper).toEqual(expect.arrayContaining(['flex', 'items-center', 'relative', 'touch-none']))
    // touch: the 4 px track sits 10 px above the bottom, the middle of the bottom 24 px, as with a mouse
    expect(wrapper).toEqual(expect.arrayContaining(['pointer-coarse:items-end', 'pointer-coarse:pb-2.5']))
    const thumb = classesOf(/<span aria-hidden="true"/).find((c) => c.includes('bg-player-accent') && c.includes('rounded-full'))
    expect(thumb).toEqual(expect.arrayContaining(['top-1/2', 'pointer-coarse:top-[calc(100%-0.75rem)]']))
    const [input] = classesOf(/<input/)
    expect(input).toEqual(expect.arrayContaining(['tg-range', 'absolute', 'inset-0', 'h-full', 'w-full']))
    expect(markup).toMatch(/<input[^>]*aria-label="Seek"/)
    expect(markup).not.toMatch(/<input[^>]*disabled/)
  })

  it('draws the focus ring around the 24 px band of the track at either pointer', () => {
    const ring = classesOf(/<span aria-hidden="true"/).find((c) => c.includes('outline-player-focus'))
    expect(ring).toBeDefined()
    expect(ring).toEqual(expect.arrayContaining(['inset-y-0', 'pointer-coarse:top-5']))
    expect((px(wrapper, 'pointer-coarse:h') ?? 0) - (px(ring!, 'pointer-coarse:top') ?? 0)).toBe(px(wrapper, 'h'))
  })

  it('still marks the chapter starts inside the video', () => {
    const marks = classesOf(/<span aria-hidden="true"/).filter((c) => c.includes('w-[3px]'))
    expect(marks).toHaveLength(2)
    expect(markup).toContain('left:25%')
    expect(markup).toContain('left:62.5%')
  })
})
