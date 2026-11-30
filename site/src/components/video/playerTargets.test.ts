/**
 * The player's controls keep 44 px targets with a mouse too (owner): the volume slider is as tall as
 * the buttons beside it, with its track and focus ring drawn where they were, and the settings
 * menu's choices, drawn 36 px tall for a mouse, take clicks 4 px above and below them, their rows
 * 8 px apart when they wrap so no two targets overlap. (The seek bar: SeekBar.test.ts.)
 * (Static markup and source: the tests run without a DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import settingsSrc from './SettingsMenu.tsx?raw'
import { VolumeControl } from './VolumeControl'

const classesOf = (s: string) => s.split(/\s+/).filter(Boolean)

describe('the volume slider', () => {
  const html = renderToStaticMarkup(
    createElement(VolumeControl, { muted: false, volume: 0.5, onToggleMute: () => {}, onVolume: () => {}, buttonClassName: 'grid size-11' }),
  )
  const wrapper = classesOf(/<div class="([^"]*)"><div class="relative h-1/.exec(html)?.[1] ?? '')
  const ring = classesOf(/<span aria-hidden="true" class="([^"]*outline-player-focus[^"]*)"/.exec(html)?.[1] ?? '')

  it('is a 44 px target, the track centred in it as before', () => {
    // shown for a mouse only, from a 608 px player (the button row's widths: playerLayout.test.ts)
    expect(wrapper).toEqual(expect.arrayContaining(['relative', 'h-11', 'w-20', 'items-center', 'pointer-fine:@min-[38rem]:flex']))
    expect(wrapper).not.toContain('h-8')
    expect(html).toMatch(/<input[^>]*aria-label="Volume"[^>]*class="[^"]*\babsolute inset-0 h-full w-full\b/)
  })

  it('draws its focus ring 32 px tall, as before, inside the 44 px target', () => {
    expect(ring).toEqual(expect.arrayContaining(['inset-y-1.5', '-inset-x-1.5']))
    expect(44 - 2 * 6).toBe(32)
  })
})

describe('the settings menu choices', () => {
  const item = /role="menuitemradio"[\s\S]*?className=\{cx\(([\s\S]*?)\n\s*\)\}/.exec(settingsSrc)?.[1] ?? ''

  it('are drawn 36 px for a mouse, 44 on touch, and take clicks 4 px above and below with a mouse', () => {
    expect(item).toMatch(/'relative h-9 pointer-coarse:h-11 /)
    expect(item).toContain("before:absolute before:inset-x-0 before:inset-y-[min(0px,calc(50%_-_1.375rem))] before:content-['']")
  })

  it('keep wrapped rows 8 px apart with a mouse, so the 4 px reach of two rows never overlaps', () => {
    expect(settingsSrc).toContain('flex flex-wrap gap-x-1 gap-y-2 pointer-coarse:gap-y-1')
  })
})
