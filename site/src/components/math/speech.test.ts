import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MathText } from './MathText'
import { mathTextToSpeech, texToSpeech } from './speech'

describe('texToSpeech', () => {
  it('reads powers, fractions and signs', () => {
    expect(texToSpeech('27x^{2} + 12x').trim()).toBe('27x squared plus 12x')
    expect(texToSpeech('\\frac{3}{4}x^{5}').trim()).toBe('3 over 4 x to the power 5')
    expect(texToSpeech('-2').trim()).toBe('minus 2')
  })
  it('reads limits the way they are said in class', () => {
    expect(texToSpeech('\\lim\\limits_{h \\to 0} \\dfrac{(x+h)^2 - x^2}{h}').trim()).toBe(
      'the limit as h approaches 0 of (x plus h) squared minus x squared over h',
    )
    expect(texToSpeech('\\lim_{x\\to 2} f(x)').trim()).toBe('the limit as x approaches 2 of f of (x)')
    expect(texToSpeech('\\lim f').trim()).toBe('the limit of f')
    expect(texToSpeech('\\ln x').trim()).toBe('natural log x')
  })
  it("reads f'(x)", () => {
    expect(texToSpeech("f'(x) = 6x").trim()).toBe('f prime of (x) equals 6x')
  })
  it('reads "of" only after a function name, never after an operator, a power or a variable', () => {
    expect(texToSpeech('a\\cdot\\left(b + c\\right)').trim()).toBe('a times (b plus c)')
    expect(texToSpeech('a + (b)').trim()).toBe('a plus (b)')
    expect(texToSpeech('y = (x+1)^2').trim()).toBe('y equals (x plus 1) squared')
    expect(texToSpeech('e^{3x}(6x+7)').trim()).toBe('e to the power 3x (6x plus 7)')
    expect(texToSpeech('x\\left(e^{2x}\\cdot 2\\right)').trim()).toBe('x (e to the power 2x times 2)')
    expect(texToSpeech('\\ln\\left(5x^{3}\\right)').trim()).toBe('natural log of (5x cubed)')
    expect(texToSpeech('\\sin^2(x)').trim()).toBe('sine squared of (x)')
    expect(texToSpeech('h(x) = g(x)').trim()).toBe('h of (x) equals g of (x)')
    expect(texToSpeech("f''(x)").trim()).toBe('f prime prime of (x)')
    expect(texToSpeech("3f'(x)").trim()).toBe('3f prime of (x)')
    expect(texToSpeech("y''(1)").trim()).toBe('y prime prime of (1)')
    expect(texToSpeech('\\frac{d(y^2)}{dx}').trim()).toBe('d of (y squared) over dx')
    expect(texToSpeech('\\log_{3}(x)').trim()).toBe('log sub 3 of (x)')
    expect(texToSpeech('2h(x+h)').trim()).toBe('2h (x plus h)')
  })
  it('reads f^{(3)}(x) as a derivative, not a power', () => {
    expect(texToSpeech('f^{(3)}(x)').trim()).toBe('f third derivative of (x)')
    expect(texToSpeech('f^{3}(x)').trim()).toBe('f cubed of (x)')
    expect(texToSpeech('y^{(12)}').trim()).toBe('y order 12 derivative')
  })
})

describe('mathTextToSpeech', () => {
  it('mixes text and math', () => {
    expect(mathTextToSpeech('The slope is $\\sqrt{2}$.')).toBe('The slope is square root of 2.')
  })
})

describe('spoken maths has no stray spaces (the choices’ aria-labels)', () => {
  it('reads a bracket without a space inside it', () => {
    // The Number e, quick check
    expect(texToSpeech('e^{-10x}\\cdot(-10)').trim()).toBe('e to the power minus 10x times (minus 10)')
    // The Natural Logarithm, quick check
    expect(texToSpeech("(\\ln x)' = \\frac{1}{x}").trim()).toBe('(natural log x) prime equals 1 over x')
    // practice, the natural log's Leibniz fractions
    expect(texToSpeech('\\frac{dy}{dx} = \\frac{d(3x)}{d(\\ln 3x)}').trim()).toBe('dy over dx equals d of (3x) over d of (natural log 3x)')
    expect(texToSpeech('\\frac{d(\\ln 8x)}{d(8x)}').trim()).toBe('d of (natural log 8x) over d of (8x)')
  })

  it('keeps a colon or a semicolon in the text against the maths before it', () => {
    // First Principles, quick check choice C
    expect(mathTextToSpeech('Cancel every $h$: $\\lim_{h \\to 0}\\left(8x + 4 + 1\\right)$.')).toBe(
      'Cancel every h: the limit as h approaches 0 of (8x plus 4 plus 1).',
    )
    expect(mathTextToSpeech('Take $x = 2$; then $y = 3$.')).toBe('Take x equals 2; then y equals 3.')
  })

  it('keeps the text’s own brackets around maths tight too', () => {
    expect(mathTextToSpeech('the area ($\\pi r^2$) grows')).toBe('the area (pi r squared) grows')
    expect(mathTextToSpeech('Right: $e^{-10x}$ again, times $-10$.')).toBe('Right: e to the power minus 10x again, times minus 10.')
  })

  it('never leaves a space after an opening bracket or before a closing one, nor before punctuation', () => {
    const labels = [
      texToSpeech('-(-x)'),
      texToSpeech('\\left(\\frac{1}{2}\\right)^{2}'),
      mathTextToSpeech('so ($f(x) = -3$), and $g$; then $h$: done.'),
    ]
    for (const label of labels) {
      expect(label, label).not.toMatch(/\( | \)| [.,;:?!]|\s{2}/)
    }
  })
})

describe('the words for an answer box’s prefix (AnswerInput’s label)', () => {
  it('says the sign and the primes, and reads a Leibniz fraction with its powers', () => {
    expect(texToSpeech('\\frac{dy}{dx} =').trim()).toBe('dy over dx equals')
    expect(texToSpeech('\\frac{d^{2}y}{dx^{2}} =').trim()).toBe('d squared y over dx squared equals')
    expect(texToSpeech('\\frac{d^{3}y}{dx^{3}} =').trim()).toBe('d cubed y over dx cubed equals')
    expect(texToSpeech("y' =").trim()).toBe('y prime equals')
    expect(texToSpeech("y'' =").trim()).toBe('y prime prime equals')
    expect(texToSpeech("f''(x) =").trim()).toBe('f prime prime of (x) equals')
  })
})

describe('MathText spoken: maths in a name the browser builds from the text', () => {
  const html = (source: string, spoken = true) => renderToStaticMarkup(createElement(MathText, { source, spoken }))

  it('hides the shown text and its KaTeX from screen readers and gives them the words', () => {
    const out = html('Didn’t cancel the $x$')
    expect(out).toMatch(/^<span class="tg-mathtext" aria-hidden="true">Didn’t cancel the <span class="tg-tex">/)
    expect(out).toMatch(/<span class="sr-only">Didn’t cancel the x<\/span>$/)
  })

  it('leaves text without maths, and text that is not asked to be spoken, as it is', () => {
    expect(html('The 2s are in the wrong places')).toBe('<span class="tg-mathtext">The 2s are in the wrong places</span>')
    expect(html('Didn’t cancel the $x$', false)).not.toContain('sr-only')
    expect(html('Didn’t cancel the $x$', false)).not.toContain('aria-hidden="true">Didn')
  })
})
