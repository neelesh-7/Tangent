/**
 * 44 px targets with a mouse too (owner), the admin included: buttonClass()'s "sm" (every small
 * button of the admin, and the progress pages') is drawn 36 px tall for a mouse and keeps that look,
 * with the kit's invisible ::before (SMALL_TARGET) making its target 44 px; on a touch screen the
 * button itself is 44 px. (Class lists and source only: the tests run without a DOM.)
 */
import { describe, expect, it } from 'vitest'
import { SMALL_TARGET } from '../ui/buttonClasses'
import { buttonClass, type ButtonTone } from './styles'

const classesOf = (s: string) => s.split(/\s+/).filter(Boolean)
const TONES: ButtonTone[] = ['primary', 'secondary', 'ghost', 'danger', 'danger-outline']
const POSITION = /^(static|fixed|absolute|sticky)$/

describe('buttonClass, small', () => {
  it('carries the kit’s 44 px target in every tone, on a relative button drawn 36 px tall for a mouse', () => {
    for (const tone of TONES) {
      const cls = classesOf(buttonClass(tone, 'sm'))
      expect(cls, tone).toEqual(expect.arrayContaining([...classesOf(SMALL_TARGET), 'relative', 'min-h-9', 'min-w-9', 'pointer-coarse:min-h-11', 'pointer-coarse:min-w-11']))
      // nothing else positions it, so the ::before is measured from the button itself
      expect(cls.filter((c) => POSITION.test(c)), tone).toEqual([])
    }
  })

  it('leaves the 44 px size alone (no box to add)', () => {
    for (const tone of TONES) {
      expect(buttonClass(tone, 'md'), tone).not.toContain('before:')
      expect(classesOf(buttonClass(tone, 'md')), tone).toEqual(expect.arrayContaining(['min-h-11', 'min-w-11']))
    }
  })

  it('is never given another position by a caller, so the target stays on the button', () => {
    const sources = import.meta.glob<string>(['../../admin/**/*.tsx', '../../pages/**/*.tsx', '../**/*.tsx'], { query: '?raw', import: 'default', eager: true })
    const extras: string[] = []
    for (const [file, src] of Object.entries(sources)) {
      for (const m of src.matchAll(/buttonClass\(\s*'[a-z-]+',\s*'sm',\s*'([^']*)'\s*\)/g)) extras.push(`${file}: ${m[1]}`)
    }
    // the admin passes a top margin to some ("mt-2", "mt-3"); none passes a position
    expect(extras.length).toBeGreaterThan(0)
    expect(extras.filter((e) => classesOf(e.split(': ')[1] ?? '').some((c) => POSITION.test(c)))).toEqual([])
  })
})
