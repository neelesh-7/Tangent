/**
 * The answer box and the on-screen keyboard on a phone.
 *  - speed/practice-cards-shift-when-mathlive-arrives: the placeholder shown until MathLive loads was
 *    48 px and the field 58 px, so a practice card moved 10 to 20 px. Both now take one height per size.
 *  - learner-phone/math-keyboard-keys-under-44: MathLive draws its keys 42 px tall on a phone and its
 *    Math and abc tabs 42 by 34; they are 44 px now (the width of ten keys across is the exception).
 *  - sweep-practice/keyboard-has-no-h: the Math layer had no h, which First Principles' typed answers
 *    use (f(x + h), the difference quotient), so a phone student switched to abc for each one.
 * Rendered to static markup (no DOM); the CSS and MathLive's own stylesheet are read as text.
 */
import type { VirtualKeyboardKeycap } from 'mathlive'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { skills } from '../../content/index'
import { generateWith } from '../../engine/generate'
import mathCss from './math-input.css?raw'
import { CALCULUS_KEYBOARD } from './keyboard'
import { MathInput, type MathInputSize } from './MathInput'

// MathLive's stylesheet lives in its script; src is type-checked with vite/client's types only, so
// fs loads untyped (as in homePage.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const mathlive = fs.readFileSync(new URL('../../../node_modules/mathlive/mathlive.mjs', import.meta.url), 'utf8')

const REM = 16
const px = (value: string) => (value.endsWith('rem') ? parseFloat(value) * REM : parseFloat(value))
/** The declarations of the first rule with exactly this selector. */
const rule = (selector: string, css = mathCss) => {
  const at = css.indexOf(`${selector} {`)
  return at < 0 ? '' : css.slice(at + selector.length + 2, css.indexOf('}', at))
}
const decl = (body: string, name: string) => new RegExp(`(?:^|[;\\s])${name}:\\s*([^;]+);`).exec(body)?.[1].trim() ?? ''

const placeholder = (size?: MathInputSize) =>
  renderToStaticMarkup(createElement(MathInput, { value: '', onChange: () => {}, ariaLabel: 'Answer', size }))

describe('the answer box keeps its height when MathLive arrives', () => {
  it('draws the placeholder as a stand-in of the field’s size (no height of its own)', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const div = /<div [^>]*aria-busy="true"[^>]*>/.exec(placeholder(size))?.[0] ?? ''
      expect(div, size).toMatch(/class="tg-math-standin /)
      expect(div, size).toContain(`data-size="${size}"`)
      expect(div, size).not.toMatch(/\bmin-h-/)
    }
    // MathInput's default size
    expect(placeholder()).toContain('data-size="md"')
  })

  it('gives the field and its stand-ins one height per size', () => {
    expect(decl(rule('math-field.tg-math-field,\n.tg-math-standin'), 'min-height')).toBe('3.75rem')
    expect(decl(rule(":is(math-field.tg-math-field, .tg-math-standin)[data-size='sm']"), 'min-height')).toBe('3rem')
    // no other rule sizes the field alone (the lg box was 3.25rem or 3.5rem, the placeholder 48 px)
    const own = [...mathCss.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, sel, body]) => /min-height/.test(body) && /math-field\.tg-math-field(?!::part)/.test(sel) && !sel.includes('.tg-math-standin'))
    expect(own.map(([, sel]) => sel.trim())).toEqual([])
  })

  it('sets that height above what MathLive’s insides make it (the 44 px keyboard toggle and what is around it)', () => {
    const field = rule('math-field.tg-math-field')
    const [top, , bottom] = decl(field, 'padding').split(/\s+/).map(px)
    const border = px(decl(field, 'border').split(/\s+/)[0] as string)
    const toggle = px(decl(rule('math-field.tg-math-field::part(virtual-keyboard-toggle)'), 'min-height'))
    // MathLive 0.111's .ML__container: 4 px of padding around the toggle and the maths
    const container = /\.ML__container \{[^}]*?padding: (\d+)px;/.exec(mathlive)?.[1]
    expect(container).toBe('4')
    const tallest = toggle + 2 * Number(container) + (top ?? 0) + (bottom ?? 0) + 2 * border
    expect(tallest).toBe(59)
    expect(px('3.75rem')).toBeGreaterThanOrEqual(tallest)
    // compact slots have no toggle: MathLive's own minimum (39 px) and the rest
    expect(rule("math-field.tg-math-field[data-size='sm']::part(virtual-keyboard-toggle)")).toMatch(/display: none/)
    const least = Number(/\.ML__container \{[^}]*?min-height: (\d+)px;/.exec(mathlive)?.[1])
    expect(least + (top ?? 0) + (bottom ?? 0) + 2 * border).toBeLessThanOrEqual(px('3rem'))
  })
})

describe('the on-screen math keyboard’s touch targets', () => {
  it('draws every key at least 44 px tall wherever MathLive would draw it smaller', () => {
    // where MathLive's keys fall under 44 px: its phone breakpoints
    const small = [...mathlive.matchAll(/--_keycap-height: var\(--keycap-height, (\d+)px\)/g)].filter((m) => Number(m[1]) < 44)
    expect(small.length).toBeGreaterThan(0)
    for (const m of small) {
      const at = mathlive.lastIndexOf('@', m.index)
      const query = /^@(?:container \(max-width: (\d+)px\)|media \(max-height: (\d+)px\)) \{/.exec(mathlive.slice(at))
      expect(query, mathlive.slice(at, at + 40)).not.toBeNull()
      expect(Number(query?.[1] ?? query?.[2])).toBeLessThanOrEqual(768)
    }
    // and ours covers those breakpoints: every keyboard up to 768 px wide, every screen up to 768 px tall
    for (const query of ['@container (max-width: 768px)', '@media (max-height: 768px)']) {
      const body = mathCss.slice(mathCss.indexOf(`${query} {`))
      expect(decl(rule('.ML__keyboard .MLK__rows', body), '--keycap-height'), query).toBe('44px')
    }
  })

  it('makes the Math and abc tabs 44 px both ways, over MathLive’s own rule', () => {
    const tab = rule('.ML__keyboard .MLK__toolbar > .left > div')
    expect(decl(tab, 'min-width')).toBe('44px')
    expect(decl(tab, 'min-height')).toBe('44px')
    // MathLive's tab rule (.MLK__toolbar > div > div, 42 by 34) is less specific than ours
    expect(mathlive).toMatch(/\.MLK__toolbar > div > div \{[^}]*min-width: 42px;\s*min-height: 34px;/)
  })

  it('keeps ten keys across (and a half-width gap), as a phone keyboard does', () => {
    const rows = 'rows' in CALCULUS_KEYBOARD ? CALCULUS_KEYBOARD.rows : []
    expect(rows).toHaveLength(4)
    for (const row of rows) {
      expect(row).toHaveLength(11)
      expect(row.filter((k) => k === '[separator-5]')).toHaveLength(1)
    }
  })
})

describe('the on-screen log key', () => {
  const keys = ('rows' in CALCULUS_KEYBOARD ? CALCULUS_KEYBOARD.rows : []).flat().filter((k): k is Partial<VirtualKeyboardKeycap> => typeof k !== 'string')
  const log = keys.filter((k) => /^\\log/.test(k.latex ?? ''))

  it('opens a base slot, as typing "log" on a computer keyboard does (a phone has only this keyboard)', () => {
    expect(log).toHaveLength(1)
    const key = log[0]!
    // MathLive's own shortcut for typed "log"
    expect(mathlive).toContain('"log": "\\\\log_{#?}"')
    // the caret starts in the base; the right arrow then lands on the argument, not between the base and a bracket
    expect(key.insert).toBe('\\log_{#?}#?')
    expect(key.latex).toBe('\\log_{#?}')
  })

  it('still gives base 10 and a plain log on a long press, in brackets like the other functions', () => {
    const key = log[0]
    const variants = key && Array.isArray(key.variants) ? key.variants : []
    const inserts = variants.map((v) => (typeof v === 'string' ? v : v.insert))
    expect(inserts).toEqual(['\\log_{10}\\left(#0\\right)', '\\log\\left(#0\\right)'])
    const ln = keys.find((k) => k.latex === '\\ln')
    expect(ln?.insert).toBe('\\ln\\left(#0\\right)')
  })
})

describe('the on-screen keyboard’s variables', () => {
  const keys = ('rows' in CALCULUS_KEYBOARD ? CALCULUS_KEYBOARD.rows : []).flat().filter((k): k is Partial<VirtualKeyboardKeycap> => typeof k !== 'string')
  const own = new Set(keys.map((k) => k.latex))
  const longPress = new Set(keys.flatMap((k) => (Array.isArray(k.variants) ? k.variants.map((v) => (typeof v === 'string' ? v : v.latex)) : [])))

  it('gives every variable a typed answer uses a key of its own (h for First Principles was only on the abc layer)', () => {
    // the variables of every skill's typed answers, a few seeds per difficulty, with and without a target
    const used = new Map<string, string>()
    for (const skill of Object.values(skills))
      for (const difficulty of [1, 2, 3] as const)
        for (const target of [undefined, ...skill.misconceptionIds])
          for (let seed = 1; seed <= 3; seed++) {
            const p = generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
            for (const part of p.parts) if (part.answer.kind === 'expression') for (const v of part.answer.vars) if (!used.has(v)) used.set(v, skill.id)
          }
    expect([...used.keys()].sort()).toEqual(['h', 'x', 'y'])
    for (const [v, skill] of used) expect(own.has(v), `${v} (${skill}) has no key of its own`).toBe(true)
  }, 300_000)

  it('keeps t and the other letters as a long press on x', () => {
    expect(own.has('t')).toBe(false)
    for (const v of ['t', 'a', 'b', 'k', 'n', 'r', '\\theta']) expect(longPress.has(v), v).toBe(true)
  })
})
