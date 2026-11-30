/**
 * The analytics filter bar's targets with a mouse (owner: 44 px targets with a mouse too, the admin
 * included): the date range and source pills are drawn 36 px tall and take the kit's invisible 44 px
 * box (SMALL_TARGET), with their wrapped rows 8 px apart so the boxes never overlap; the selects and
 * date fields are 44 px tall at any pointer (a native field can't take an invisible box).
 * (Source only: the tests run without a DOM.)
 */
import { describe, expect, it } from 'vitest'
import { SMALL_TARGET } from '../../components/ui/buttonClasses'
import source from './Filters.tsx?raw'

const literal = (name: string) => (new RegExp(`const ${name} =\\s*'([^']*)'`).exec(source)?.[1] ?? '').split(/\s+/).filter(Boolean)
const count = (needle: string) => source.split(needle).length - 1

describe('the analytics filter bar', () => {
  it('draws the pills 36 px tall for a mouse, relative, 44 px on touch screens', () => {
    expect(literal('choiceClass')).toEqual(expect.arrayContaining(['relative', 'min-h-9', 'min-w-9', 'pointer-coarse:min-h-11', 'pointer-coarse:min-w-11']))
  })

  it('gives both groups of pills the kit’s 44 px box', () => {
    expect(SMALL_TARGET).toContain('before:inset-y-[min(0px,calc(50%_-_1.375rem))]')
    expect(source).toContain("import { SMALL_TARGET } from '../../components/ui/buttonClasses'")
    expect(count('cx(choiceClass, SMALL_TARGET, ')).toBe(2)
    expect(count('cx(choiceClass, ')).toBe(2)
  })

  it('sets wrapped rows of pills 8 px apart with a mouse: each box reaches 4 px past the pill', () => {
    // 36 px drawn, 44 px box: (44 - 36) / 2 = 4 px above and below, so two rows need 8 px (gap-y-2)
    expect(literal('choiceGroupClass')).toEqual(expect.arrayContaining(['flex', 'flex-wrap', 'gap-x-1', 'gap-y-2', 'pointer-coarse:gap-y-1']))
    expect(count('className={choiceGroupClass}')).toBe(2)
    expect(source).not.toContain('className="flex flex-wrap gap-1"')
  })

  it('makes the selects and date fields 44 px tall at any pointer', () => {
    const select = literal('selectClass')
    expect(select).toContain('min-h-11')
    expect(select.filter((c) => /^(pointer-coarse:)?min-h-(9|10)$/.test(c) || c.startsWith('pointer-coarse:min-h'))).toEqual([])
  })
})
