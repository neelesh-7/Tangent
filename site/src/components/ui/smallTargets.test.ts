/**
 * 44 px targets with a mouse too (owner). The small kit buttons ("sm" and "icon-sm") are drawn 36 px
 * for a mouse and keep that look, with an invisible ::before that makes their target 44 px; the
 * player's speed menu (SelectMenu) gives every row 44 px at any pointer and, on the dark player
 * chrome, a keyboard focus ring that shows (the tint alone was 1.6:1).
 * (Class lists and source only: the tests run without a DOM.)
 */
import { describe, expect, it } from 'vitest'
import { buttonClasses, SMALL_TARGET, type ButtonSize, type ButtonVariant } from './buttonClasses'
import selectMenuSrc from './SelectMenu.tsx?raw'

const classesOf = (s: string) => s.split(/\s+/).filter(Boolean)
const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'danger', 'danger-outline', 'accent']
const SMALL: ButtonSize[] = ['sm', 'icon-sm']

describe('the small kit buttons', () => {
  it('reach 44 px each way from a 36 px button: an absolute ::before inset by min(0, half the size less 22 px)', () => {
    const hit = classesOf(SMALL_TARGET)
    expect(hit).toEqual(
      expect.arrayContaining([
        'before:absolute',
        'before:inset-x-[min(0px,calc(50%_-_1.375rem))]',
        'before:inset-y-[min(0px,calc(50%_-_1.375rem))]',
        "before:content-['']",
      ]),
    )
    // 1.375rem is half of 44 px; nothing on the box paints (no fill, border, ring or shadow)
    expect(hit.filter((c) => /^before:(bg|border|ring|shadow|outline)-/.test(c))).toEqual([])
    // a 36 px side: 18 - 22 = -4 px past each edge, 44 in all; 44 px or more: 0, the button itself
    const inset = (side: number) => Math.min(0, side / 2 - 22)
    expect(36 - 2 * inset(36)).toBe(44)
    expect(inset(44)).toBe(0)
    expect(inset(120)).toBe(0)
  })

  it('carry it in every variant, wrapping or not, and keep their 36 px look with a mouse', () => {
    for (const variant of VARIANTS) {
      for (const size of SMALL) {
        for (const wrap of [false, true]) {
          const cls = classesOf(buttonClasses({ variant, size, wrap }))
          expect(cls, `${variant} ${size}${wrap ? ' wrapped' : ''}`).toEqual(expect.arrayContaining([...classesOf(SMALL_TARGET), 'relative']))
          const drawn = size === 'icon-sm' ? ['size-9', 'pointer-coarse:size-11'] : wrap ? ['min-h-9', 'pointer-coarse:min-h-11'] : ['h-9', 'pointer-coarse:h-11']
          expect(cls, `${variant} ${size}`).toEqual(expect.arrayContaining(drawn))
        }
      }
    }
  })

  it('leave the 44 px sizes alone (no box to add)', () => {
    for (const variant of VARIANTS) {
      for (const size of ['md', 'lg', 'icon'] as const) {
        expect(buttonClasses({ variant, size }), `${variant} ${size}`).not.toContain('before:')
      }
    }
  })
})

describe('the speed menu (SelectMenu)', () => {
  const item = /role="menuitemradio"[\s\S]*?className=\{cx\(([\s\S]*?)\)\}/.exec(selectMenuSrc)?.[1] ?? ''
  const dark = /dark\s*\?\s*'([^']*)'/.exec(item)?.[1] ?? ''

  it('gives every row 44 px at any pointer', () => {
    expect(item).toContain('min-h-11')
    expect(item).not.toMatch(/\bmin-h-10\b/)
    expect(item).not.toContain('pointer-coarse:min-h-11')
  })

  it('shows keyboard focus on the dark player menu with a 2 px white inset ring, and keeps the hover tint as it was', () => {
    expect(classesOf(dark)).toEqual(
      expect.arrayContaining(['hover:bg-white/10', 'focus-visible:bg-white/15', 'focus-visible:ring-2', 'focus-visible:ring-inset', 'focus-visible:ring-white']),
    )
    expect(classesOf(dark).filter((c) => c.startsWith('hover:'))).toEqual(['hover:bg-white/10'])
    // white against the focus tint over the black/85 panel, at its lightest (a white frame behind it)
    const lum = (v: number) => {
      const c = v / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }
    const panel = 0.15 * 255
    const tint = 0.15 * 255 + 0.85 * panel
    const ratio = (a: number, b: number) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
    expect(ratio(255, tint)).toBeGreaterThanOrEqual(3)
    expect(ratio(255, panel)).toBeGreaterThanOrEqual(3)
  })
})
