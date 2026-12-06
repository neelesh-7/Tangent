/**
 * The maths beside an answer box ("f'(x) =") is hidden from screen readers, so the box's own label
 * says it in words, the way the choices are read: "equals" and "prime", never a raw sign or caret.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ProblemPart } from '../../engine/types'
import { AnswerInput } from './AnswerInput'

const part = (prefixLatex: string): ProblemPart => ({
  id: 'b',
  prompt: 'Differentiate.',
  answer: { kind: 'expression', latex: '2x', vars: ['x'], prefixLatex },
  misconceptions: [],
  steps: [],
})

/** The answer box's aria-label (before MathLive loads, the stand-in carries it with "(loading)"). */
function label(prefixLatex: string): string {
  const html = renderToStaticMarkup(createElement(AnswerInput, { part: part(prefixLatex), response: null, onChange: () => {}, context: 'part (b)' }))
  const m = /aria-label="([^"]*) \(loading\)"/.exec(html.replace(/&#x27;/g, "'"))
  return m?.[1] ?? html
}

describe('answer box label', () => {
  it('says the prefix in words', () => {
    expect(label('\\frac{dy}{dx} =')).toBe('Answer for dy over dx equals, part (b)')
    expect(label('\\frac{d^{2}y}{dx^{2}} =')).toBe('Answer for d squared y over dx squared equals, part (b)')
    expect(label("y' =")).toBe('Answer for y prime equals, part (b)')
    expect(label("f''(x) =")).toBe('Answer for f prime prime of (x) equals, part (b)')
    expect(label('f(x+h) =')).toBe('Answer for f of (x plus h) equals, part (b)')
  })

  it('says the prefix of a box for several values too', () => {
    const set: ProblemPart = { ...part('x ='), answer: { kind: 'set', values: [2, -3], latex: ['2', '-3'], prefixLatex: 'x =' } }
    const html = renderToStaticMarkup(createElement(AnswerInput, { part: set, response: null, onChange: () => {}, context: 'part (b)' }))
    expect(html).toContain('aria-label="Answer for x equals, part (b). Separate values with commas. (loading)"')
  })

  it('never leaves a sign, a caret, a prime mark or a backslash in it', () => {
    for (const prefix of ["y' =", "f'(x) =", '\\frac{dy}{dx} =', '\\frac{d^{3}y}{dx^{3}} =', "y''' =", 'r =']) {
      expect(label(prefix), prefix).not.toMatch(/[=^'\\{}]/)
    }
  })
})
