/**
 * "\ln 7(…)" is (ln 7)(…) to the course (the teacher writes ln a (aᵍ)(g′)) but ln(7(…)) to the parser.
 * lnNumberReadings gives the course's reading, for the checker to try once the answer as typed is wrong.
 */
import { describe, expect, it } from 'vitest'
import { lnNumberReadings } from './lnReadings'

describe('lnNumberReadings', () => {
  it('puts the number after \\ln in brackets when a bracket follows it', () => {
    expect(lnNumberReadings('3\\ln 7(7^{3x+2})')).toEqual(['3\\ln(7)(7^{3x+2})'])
    expect(lnNumberReadings('3\\ln7(7^{3x+2})')).toEqual(['3\\ln(7)(7^{3x+2})'])
    expect(lnNumberReadings('\\ln 4 (4^{x})(2x)')).toEqual(['\\ln(4)(4^{x})(2x)'])
    expect(lnNumberReadings('\\frac{2x+1}{\\ln 2[x^{2}+x+1]}')).toEqual(['\\frac{2x+1}{\\ln(2)[x^{2}+x+1]}'])
    expect(lnNumberReadings('2.5\\ln 1.5(x)')).toEqual(['2.5\\ln(1.5)(x)'])
  })

  it('with several, rereads them all first, then one at a time', () => {
    expect(lnNumberReadings('\\ln 2(x)+\\ln 3(x)')).toEqual(['\\ln(2)(x)+\\ln(3)(x)', '\\ln(2)(x)+\\ln 3(x)', '\\ln 2(x)+\\ln(3)(x)'])
  })

  it('leaves everything else alone', () => {
    // a \cdot, a power or a letter after the number: nothing to reread
    expect(lnNumberReadings('3\\ln 7\\cdot 7^{3x+2}')).toEqual([])
    expect(lnNumberReadings('\\ln 7^{x}')).toEqual([])
    expect(lnNumberReadings('\\ln 7x')).toEqual([])
    // already in brackets, or a letter inside the log
    expect(lnNumberReadings('3\\ln(7)(7^{3x+2})')).toEqual([])
    expect(lnNumberReadings('\\ln x(x+1)')).toEqual([])
    // another command that starts with ln
    expect(lnNumberReadings('\\lnot 7(x)')).toEqual([])
    expect(lnNumberReadings('')).toEqual([])
  })
})
