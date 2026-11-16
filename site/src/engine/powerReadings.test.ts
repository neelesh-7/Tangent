import { describe, expect, it } from 'vitest'
import { powerReadings } from './powerReadings'

describe('powerReadings: a power the answer box ended after its first digit', () => {
  it('pulls what follows a one-digit power of a number into the power, one atom at a time', () => {
    expect(powerReadings('3^2x')).toEqual(['3^{2x}'])
    expect(powerReadings('3^2x\\ln(3)\\cdot 2')).toEqual(['3^{2x}\\ln(3)\\cdot 2', '3^{2x\\ln(3)}\\cdot 2', '3^{2x\\ln(3)\\cdot 2}'])
    expect(powerReadings('10^3x')).toEqual(['10^{3x}'])
  })

  it('does the same for e, alone or after a variable or a number', () => {
    expect(powerReadings('e^8x')).toEqual(['e^{8x}'])
    expect(powerReadings('8e^8x')).toEqual(['8e^{8x}'])
    expect(powerReadings('5xe^5x')).toEqual(['5xe^{5x}'])
    expect(powerReadings('8e^{8}x')).toEqual(['8e^{8x}'])
  })

  it('keeps a whole polynomial power within reach, and never ends a power on an operator', () => {
    expect(powerReadings('3^2x^2-7\\ln(3)')).toContain('3^{2x^2-7}\\ln(3)')
    expect(powerReadings('e^2x+1')).toEqual(['e^{2x}+1', 'e^{2x+1}'])
  })

  it('starts after a run of digits, which the parser already reads as the power', () => {
    expect(powerReadings('3^12x')).toEqual(['3^{12x}'])
    expect(powerReadings('x^10')).toEqual([])
    expect(powerReadings('2^10')).toEqual([])
  })

  it('treats a function and its argument as one piece, and stays inside its bracket or fraction', () => {
    expect(powerReadings('e^2\\ln(x)')).toEqual(['e^{2\\ln(x)}'])
    expect(powerReadings('\\frac{1}{e^2x}')).toEqual(['\\frac{1}{e^{2x}}'])
    expect(powerReadings('(e^2x+1)')).toEqual(['(e^{2x}+1)', '(e^{2x+1})'])
    expect(powerReadings('3^2(x)')).toEqual(['3^{2(x)}'])
  })

  it('ends a power that swallowed what came after it earlier, the latest end first', () => {
    // after a bracket or a letter the box stays in the power until the student presses →
    expect(powerReadings('e^{(x^2-3x)(2x-3)}')).toEqual(['e^{(x^2-3x)}(2x-3)'])
    expect(powerReadings('e^{x^{2}-3x(2x-3)}')).toEqual(['e^{x^{2}-3x}(2x-3)', 'e^{x^{2}-3}x(2x-3)', 'e^{x^{2}}-3x(2x-3)'])
    expect(powerReadings('e^{(3x)+1}')).toEqual(['e^{(3x)}+1'])
    expect(powerReadings('2xe^{x^2\\cdot 2x}')).toContain('2xe^{x^2}\\cdot 2x')
    // the box ends a power that starts with a digit by itself, so a long one was typed on purpose
    expect(powerReadings('3^{2x}')).toEqual([])
    expect(powerReadings('e^{-10x}')).toEqual(['e^{-10}x'])
  })

  it('never ends a power inside a number', () => {
    expect(powerReadings('e^0.5x')).toEqual(['e^{0.5x}'])
    expect(powerReadings('e^2x\\cdot 12')).toEqual(['e^{2x}\\cdot 12', 'e^{2x\\cdot 12}'])
    expect(powerReadings('6^3x + 11')).toEqual(['6^{3x} + 11', '6^{3x + 11}'])
    expect(powerReadings('e^{x+12}')).toEqual(['e^{x}+12'])
  })

  it('leaves powers of x, functions and operators alone', () => {
    for (const latex of ['x^2y', 'x^2+1', 'x^2-1', '\\sec^2x', '\\sin^2x', 'y^2x', 'x^{2}y', 'x^{2y+1}', '(x+1)^{2x}', '3^2', 'e^2', '3^2+x', '3^2\\cdot x', 'e^{(8x)}', 'e^{x}', '2^x', '\\operatorname{one}^2x']) {
      expect(powerReadings(latex), latex).toEqual([])
    }
  })

  it('gives at most 48 readings and never throws on odd input', () => {
    expect(powerReadings('3^2x'.repeat(20)).length).toBeLessThanOrEqual(48)
    for (const junk of ['^', '^2', '3^', '3^{', '3^{2', '3^2{', '3^2\\', '3^2\\frac{', 'e^2(x', 'e^2\\sqrt[3', '']) {
      expect(() => powerReadings(junk), junk).not.toThrow()
    }
  })
})
