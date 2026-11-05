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
})

describe('mathTextToSpeech', () => {
  it('mixes text and math', () => {
    expect(mathTextToSpeech('The slope is $\\sqrt{2}$.')).toBe('The slope is square root of 2.')
  })
})
