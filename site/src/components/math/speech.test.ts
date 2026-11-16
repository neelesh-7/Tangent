import { describe, expect, it } from 'vitest'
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
