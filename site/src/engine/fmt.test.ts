import { describe, expect, it } from 'vitest'
import {
  allDistinct,
  choiceShuffle,
  combineLikeTerms,
  decimal,
  dedupeBy,
  exponent,
  frac,
  Fraction,
  gcd,
  generateUntil,
  intExcept,
  isDistinct,
  joinTerms,
  lcm,
  linear,
  linearExpr,
  naturalPoly,
  naturalTerm,
  nearlyEqual,
  num,
  numParen,
  paren,
  parenIfNeeded,
  pickDistractors,
  point,
  poly,
  polyDerivative,
  polyEval,
  polyEvalExact,
  powExact,
  sameFunction,
  sample,
  signed,
  substitute,
  term,
  termsDerivative,
  toNumber,
  vector,
} from './fmt'
import { createRng } from './rng'

describe('gcd / lcm', () => {
  it.each([
    [12, 18, 6],
    [-12, 18, 6],
    [12, -18, 6],
    [0, 5, 5],
    [5, 0, 5],
    [0, 0, 0],
    [7, 13, 1],
    [1, 1, 1],
  ])('gcd(%i, %i) = %i', (a, b, g) => expect(gcd(a, b)).toBe(g))

  it.each([
    [4, 6, 12],
    [-4, 6, 12],
    [0, 3, 0],
    [7, 1, 7],
    [5, 5, 5],
  ])('lcm(%i, %i) = %i', (a, b, l) => expect(lcm(a, b)).toBe(l))
})

describe('Fraction', () => {
  it('reduces and normalises the sign', () => {
    const f = new Fraction(6, -8)
    expect([f.num, f.den]).toEqual([-3, 4])
    expect([new Fraction(-6, -8).num, new Fraction(-6, -8).den]).toEqual([3, 4])
    expect(new Fraction(0, -5).num).toBe(0)
    expect(Object.is(new Fraction(0, -5).num, -0)).toBe(false)
    expect(new Fraction(0, -5).den).toBe(1)
    expect(new Fraction(4, 2).isInteger()).toBe(true)
  })

  it('rejects bad input', () => {
    expect(() => new Fraction(1, 0)).toThrow(RangeError)
    expect(() => new Fraction(1.5, 2)).toThrow(RangeError)
    expect(() => new Fraction(1, 2).pow(0.5)).toThrow(RangeError)
    expect(() => new Fraction(0).inv()).toThrow(RangeError)
    expect(() => Fraction.of(Math.PI)).toThrow(RangeError)
  })

  it('does arithmetic exactly', () => {
    const half = frac(1, 2)
    const third = frac(1, 3)
    expect(half.add(third).toString()).toBe('5/6')
    expect(half.sub(third).toString()).toBe('1/6')
    expect(third.sub(half).toString()).toBe('-1/6')
    expect(half.mul(third).toString()).toBe('1/6')
    expect(half.div(third).toString()).toBe('3/2')
    expect(half.add(1).toString()).toBe('3/2')
    expect(half.mul(-4).toString()).toBe('-2')
    expect(frac(2, 3).pow(-2).toString()).toBe('9/4')
    expect(frac(-2, 3).pow(3).toString()).toBe('-8/27')
    expect(frac(5, 7).pow(0).toString()).toBe('1')
    expect(frac(-3, 4).abs().toString()).toBe('3/4')
    expect(frac(-3, 4).neg().toString()).toBe('3/4')
    expect(frac(-3, 4).inv().toString()).toBe('-4/3')
    // 0.1 + 0.2 done exactly
    expect(Fraction.of(0.1).add(0.2).equals(frac(3, 10))).toBe(true)
  })

  it('compares and converts', () => {
    expect(frac(1, 2).compare(frac(1, 3))).toBe(1)
    expect(frac(1, 3).compare(0.5)).toBe(-1)
    expect(frac(2, 4).compare(0.5)).toBe(0)
    expect(frac(3, 4).equals(0.75)).toBe(true)
    expect(frac(3, 4).equals(Number.NaN)).toBe(false)
    expect(frac(-3, 4).sign()).toBe(-1)
    expect(frac(0).sign()).toBe(0)
    expect(frac(3, 4).toNumber()).toBe(0.75)
    expect(Fraction.of(0.75).toString()).toBe('3/4')
    expect(Fraction.of(1 / 3).toString()).toBe('1/3')
    expect(Fraction.of(-2.5).toString()).toBe('-5/2')
    expect(Fraction.approx(Math.PI)).toBeNull()
    expect(Fraction.approx(Number.NaN)).toBeNull()
  })

  it('formats LaTeX', () => {
    expect(frac(3, 4).toLatex()).toBe('\\frac{3}{4}')
    expect(frac(-3, 4).toLatex()).toBe('-\\frac{3}{4}')
    expect(frac(3, -4).toLatex()).toBe('-\\frac{3}{4}')
    expect(frac(8, 4).toLatex()).toBe('2')
    expect(frac(0, 4).toLatex()).toBe('0')
    expect(frac(1, 2).toLatex({ dfrac: true })).toBe('\\dfrac{1}{2}')
  })

  it('toNumber accepts both kinds', () => {
    expect(toNumber(frac(1, 4))).toBe(0.25)
    expect(toNumber(3)).toBe(3)
  })
})

describe('num / decimal / signed', () => {
  it.each<[number | Fraction, string]>([
    [3, '3'],
    [-3, '-3'],
    [0, '0'],
    [-0, '0'],
    [0.1 + 0.2, '0.3'],
    [2.5, '2.5'],
    [-0.125, '-0.125'],
    [1 / 3, '\\frac{1}{3}'],
    [-2 / 3, '-\\frac{2}{3}'],
    [5.0000000001, '5'],
    [frac(-6, 8), '-\\frac{3}{4}'],
    [frac(6, 3), '2'],
    [Math.PI, '3.1416'],
    [100, '100'],
    [1e6, '1000000'],
    [Infinity, '\\infty'],
  ])('num(%s) = %s', (value, expected) => expect(num(value)).toBe(expected))

  it('supports styles', () => {
    expect(num(2.5, { style: 'fraction' })).toBe('\\frac{5}{2}')
    expect(num(frac(1, 3), { style: 'decimal', places: 3 })).toBe('0.333')
    expect(num(1 / 3, { style: 'decimal', places: 2 })).toBe('0.33')
    expect(() => num(Number.NaN)).toThrow(RangeError)
  })

  it('decimal never shows float noise or strips integer zeros', () => {
    expect(decimal(0.1 + 0.2)).toBe('0.3')
    expect(decimal(100)).toBe('100')
    expect(decimal(100, 0)).toBe('100')
    expect(decimal(-0.0000001)).toBe('0')
    expect(decimal(2.5, 2)).toBe('2.5')
    expect(decimal(1e22)).toBe('1\\times 10^{22}')
  })

  it('numParen brackets negatives for substitution', () => {
    expect(numParen(-2)).toBe('(-2)')
    expect(numParen(2)).toBe('2')
    expect(numParen(frac(-1, 2))).toBe('(-\\frac{1}{2})')
  })

  it('signed joins with the right operator', () => {
    expect(signed(3)).toBe(' + 3')
    expect(signed(-3)).toBe(' - 3')
    expect(signed(0)).toBe(' + 0')
    expect(signed(frac(-1, 2))).toBe(' - \\frac{1}{2}')
    expect(signed('-2x')).toBe(' - 2x')
    expect(signed('+2x')).toBe(' + 2x')
    expect(`x^{2}${signed(-5)}`).toBe('x^{2} - 5')
  })

  it('joinTerms never produces "+ -" and drops zeros', () => {
    expect(joinTerms(['3x^{2}', '-2x', '0', '1'])).toBe('3x^{2} - 2x + 1')
    expect(joinTerms(['-x', '-1'])).toBe('-x - 1')
    expect(joinTerms(['0', '0'])).toBe('0')
    expect(joinTerms([])).toBe('0')
    expect(joinTerms(['', '5'])).toBe('5')
    expect(joinTerms(['0', '-5'])).toBe('-5')
  })
})

describe('term / poly', () => {
  it.each<[number | Fraction, string, number | Fraction, string]>([
    [3, 'x', 2, '3x^{2}'],
    [1, 'x', 2, 'x^{2}'],
    [-1, 'x', 2, '-x^{2}'],
    [-1, 'x', 1, '-x'],
    [1, 'x', 1, 'x'],
    [5, 'x', 1, '5x'],
    [5, 'x', 0, '5'],
    [1, 'x', 0, '1'],
    [-1, 'x', 0, '-1'],
    [0, 'x', 5, '0'],
    [frac(3, 4), 'x', 2, '\\frac{3}{4}x^{2}'],
    [frac(-3, 4), 'x', 1, '-\\frac{3}{4}x'],
    [2, 'x', frac(1, 2), '2x^{\\frac{1}{2}}'],
    [2, 'x', -2, '2x^{-2}'],
    [2, 'x', frac(-1, 2), '2x^{-\\frac{1}{2}}'],
    [3, 't', 2, '3t^{2}'],
    [3, 'x+1', 2, '3\\left(x+1\\right)^{2}'],
    [1, 'x+1', 1, 'x+1'],
    [-1, 'x+1', 1, '-\\left(x+1\\right)'],
    [3, '2x', 1, '3\\left(2x\\right)'],
    [2, '\\theta', 2, '2\\theta^{2}'],
    [2.5, 'x', 1, '\\frac{5}{2}x'],
  ])('term(%s, %s, %s) = %s', (c, v, p, expected) => expect(term(c, v, p)).toBe(expected))

  it('exponent', () => {
    expect(exponent(1)).toBe('')
    expect(exponent(2)).toBe('^{2}')
    expect(exponent(frac(-1, 2))).toBe('^{-\\frac{1}{2}}')
  })

  it('poly formats coefficient lists high → low', () => {
    expect(poly([3, 0, 0, -2, 1])).toBe('3x^{4} - 2x + 1')
    expect(poly([-1, 0, 1])).toBe('-x^{2} + 1')
    expect(poly([1, -1])).toBe('x - 1')
    expect(poly([0, 0])).toBe('0')
    expect(poly([])).toBe('0')
    expect(poly([7])).toBe('7')
    expect(poly([0, 0, 5])).toBe('5')
    expect(poly([frac(1, 2), 0, frac(-1, 3)])).toBe('\\frac{1}{2}x^{2} - \\frac{1}{3}')
    expect(poly([2, 3], 't')).toBe('2t + 3')
  })

  it('poly formats term lists in the given order', () => {
    expect(poly([{ coef: 4, pow: 3 }, { coef: -2, pow: -2 }])).toBe('4x^{3} - 2x^{-2}')
    expect(poly([{ coef: 0, pow: 3 }, { coef: -1, pow: 0 }])).toBe('-1')
    expect(poly([{ coef: frac(1, 2), pow: frac(1, 2) }])).toBe('\\frac{1}{2}x^{\\frac{1}{2}}')
  })

  it('evaluates and differentiates', () => {
    expect(polyEval([1, 0, -4], 3)).toBe(5)
    expect(polyEval([], 3)).toBe(0)
    expect(polyEval([{ coef: 2, pow: -1 }, { coef: 1, pow: frac(1, 2) }], 4)).toBeCloseTo(2.5)
    expect(polyDerivative([3, 0, -2, 1])).toEqual([9, 0, -2])
    expect(polyDerivative([5])).toEqual([0])
    expect(polyDerivative([])).toEqual([0])
    const d = termsDerivative([{ coef: 2, pow: -1 }, { coef: 7, pow: 0 }, { coef: 6, pow: frac(1, 2) }])
    expect(d.map((t) => [Fraction.of(t.coef).toString(), Fraction.of(t.pow).toString()])).toEqual([
      ['-2', '-2'],
      ['3', '-1/2'],
    ])
  })

  it('evaluates exactly', () => {
    expect(polyEvalExact([1, 0, -4], frac(1, 2)).toString()).toBe('-15/4')
    expect(polyEvalExact([{ coef: 6, pow: frac(1, 2) }], 9).toString()).toBe('18')
    expect(polyEvalExact([{ coef: 8, pow: -1 }, { coef: 1, pow: 2 }], -2).toString()).toBe('0')
    expect(() => polyEvalExact([{ coef: 1, pow: frac(1, 2) }], 2)).toThrow(RangeError)
    expect(powExact(frac(8, 27), frac(-2, 3))?.toString()).toBe('9/4')
    expect(powExact(-8, frac(1, 3))?.toString()).toBe('-2')
    expect(powExact(-4, frac(1, 2))).toBeNull()
    expect(powExact(0, -1)).toBeNull()
    expect(powExact(2, frac(1, 2))).toBeNull()
  })

  it('combines like terms', () => {
    const c = combineLikeTerms([{ coef: 3, pow: 0 }, { coef: 2, pow: 1 }, { coef: -12, pow: 0 }, { coef: -2, pow: 1 }])
    expect(poly(c)).toBe('-9')
  })

  it('writes terms the textbook way', () => {
    expect(naturalTerm(4, 'x', -2)).toBe('\\frac{4}{x^{2}}')
    expect(naturalTerm(-3, 'x', -1)).toBe('-\\frac{3}{x}')
    expect(naturalTerm(6, 'x', frac(1, 2))).toBe('6\\sqrt{x}')
    expect(naturalTerm(1, 'x', frac(1, 2))).toBe('\\sqrt{x}')
    expect(naturalTerm(-1, 'x', frac(1, 3))).toBe('-\\sqrt[3]{x}')
    expect(naturalTerm(3, 'x', frac(2, 3))).toBe('3\\sqrt[3]{x^{2}}')
    expect(naturalTerm(1, 'x', frac(-1, 2))).toBe('\\frac{1}{\\sqrt{x}}')
    expect(naturalTerm(frac(3, 4), 'x', -2)).toBe('\\frac{3}{4x^{2}}')
    expect(naturalTerm(5, 'x', 2)).toBe('5x^{2}')
    expect(naturalTerm(5, 'x', frac(3, 4))).toBe('5x^{\\frac{3}{4}}')
    expect(naturalTerm(0, 'x', -1)).toBe('0')
    expect(naturalPoly([{ coef: 4, pow: 3 }, { coef: -2, pow: -2 }, { coef: 6, pow: frac(1, 2) }, { coef: -5, pow: 0 }])).toBe(
      '4x^{3} - \\frac{2}{x^{2}} + 6\\sqrt{x} - 5',
    )
  })

  it('shows substitution steps', () => {
    expect(substitute([{ coef: 3, pow: 2 }, { coef: -4, pow: 1 }, { coef: 1, pow: 0 }], 2)).toBe('3(2)^{2} - 4(2) + 1')
    expect(substitute([{ coef: 1, pow: 2 }, { coef: -1, pow: 1 }], -3)).toBe('(-3)^{2} - (-3)')
    expect(substitute([{ coef: 8, pow: -1 }], -2)).toBe('\\frac{8}{-2}')
    expect(substitute([{ coef: -8, pow: -2 }], 2)).toBe('-\\frac{8}{(2)^{2}}')
    expect(substitute([{ coef: 3, pow: frac(-1, 2) }], 4)).toBe('\\frac{3}{\\sqrt{4}}')
    expect(substitute([{ coef: 6, pow: frac(1, 2) }], 9)).toBe('6\\sqrt{9}')
  })
})

describe('lines, points, vectors, brackets', () => {
  it.each<[number | Fraction, number | Fraction, string]>([
    [2, 1, '2x + 1'],
    [-1, 0, '-x'],
    [1, -1, 'x - 1'],
    [0, -4, '-4'],
    [0, 0, '0'],
    [1, 0, 'x'],
    [frac(1, 2), frac(-3, 4), '\\frac{1}{2}x - \\frac{3}{4}'],
  ])('linearExpr(%s, %s) = %s', (m, b, expected) => expect(linearExpr(m, b)).toBe(expected))

  it('linear writes the equation', () => {
    expect(linear(-1, 3)).toBe('y = -x + 3')
    expect(linear(0, 0)).toBe('y = 0')
    expect(linear(2, 1, { x: 't', y: 'v' })).toBe('v = 2t + 1')
  })

  it('point and vector', () => {
    expect(point(2, -3)).toBe('(2, -3)')
    expect(point(1, 2, 3)).toBe('(1, 2, 3)')
    expect(point(frac(1, 2), 4)).toBe('\\left(\\frac{1}{2}, 4\\right)')
    expect(point('a', 'f(a)')).toBe('(a, f(a))')
    expect(vector([2, -1, 3])).toBe('[2, -1, 3]')
    expect(vector([frac(1, 2), 0])).toBe('\\left[\\frac{1}{2}, 0\\right]')
  })

  it('paren helpers', () => {
    expect(paren('x + 1')).toBe('\\left(x + 1\\right)')
    expect(parenIfNeeded('-3')).toBe('\\left(-3\\right)')
    expect(parenIfNeeded('x + 1')).toBe('\\left(x + 1\\right)')
    expect(parenIfNeeded('2x')).toBe('2x')
    expect(parenIfNeeded('\\frac{1}{x+1}')).toBe('\\frac{1}{x+1}')
    expect(parenIfNeeded('\\left(x+1\\right)^{2}')).toBe('\\left(x+1\\right)^{2}')
  })
})

describe('choices and distinctness', () => {
  it('choiceShuffle shuffles deterministically and assigns positional ids', () => {
    const input = [
      { label: '$6x$', correct: true },
      { label: '$3x$', misconceptionId: 'm1' },
      { label: '$6x^{2}$' },
      { label: '$x$' },
    ]
    const a = choiceShuffle(createRng(3), input)
    const b = choiceShuffle(createRng(3), input)
    expect(a).toEqual(b)
    expect(a.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(a.filter((c) => c.correct)).toHaveLength(1)
    expect(a.find((c) => c.label === '$3x$')?.misconceptionId).toBe('m1')
    expect(a.find((c) => c.label === '$x$')).not.toHaveProperty('misconceptionId')
    const positions = new Set(Array.from({ length: 40 }, (_, s) => choiceShuffle(createRng(s), input).findIndex((c) => c.correct)))
    expect(positions.size).toBe(4)
  })

  it('choiceShuffle rejects bad input', () => {
    expect(() => choiceShuffle(createRng(1), [{ label: 'a' }, { label: 'b' }])).toThrow()
    expect(() => choiceShuffle(createRng(1), [{ label: 'a', correct: true }, { label: 'b', correct: true }])).toThrow()
    expect(() => choiceShuffle(createRng(1), [{ label: 'a', correct: true }, { label: 'a' }])).toThrow()
  })

  it('numeric distinctness', () => {
    expect(nearlyEqual(0.1 + 0.2, 0.3)).toBe(true)
    expect(nearlyEqual(1, 1.001)).toBe(false)
    expect(nearlyEqual(Number.NaN, Number.NaN)).toBe(false)
    expect(isDistinct(3, [1, 2])).toBe(true)
    expect(isDistinct(3, [1, 3.0000000000001])).toBe(false)
    expect(allDistinct([1, 2, 3])).toBe(true)
    expect(allDistinct([1, 2, 2])).toBe(false)
    expect(dedupeBy([1, 2, 1.0000000000001], nearlyEqual)).toEqual([1, 2])
    expect(pickDistractors(6, [6, 3, 3, 12, 2], 2, nearlyEqual)).toEqual([3, 12])
  })

  it('sameFunction compares functions on a range', () => {
    expect(sameFunction((x) => 2 * x, (x) => x + x)).toBe(true)
    expect(sameFunction((x) => x ** 2, (x) => x * Math.abs(x), [-3, 3])).toBe(false)
    expect(sameFunction((x) => x ** 2, (x) => x * Math.abs(x), [0.5, 3])).toBe(true)
    expect(sameFunction((x) => Math.sqrt(x), (x) => x, [-3, -1])).toBe(false)
    expect(sameFunction(() => Number.NaN, () => Number.NaN)).toBe(false)
  })

  it('generateUntil retries, then falls back or throws', () => {
    const rng = createRng(1)
    const n = generateUntil(() => rng.int(-5, 5), (v) => v > 3)
    expect(n).toBeGreaterThan(3)
    expect(generateUntil(() => 1, () => false, { attempts: 3, fallback: () => 42 })).toBe(42)
    expect(() => generateUntil(() => 1, () => false, { attempts: 3 })).toThrow()
  })

  it('intExcept and sample', () => {
    const rng = createRng(2)
    for (let i = 0; i < 100; i++) expect([0, 1]).not.toContain(intExcept(rng, -2, 2, [0, 1]))
    expect(() => intExcept(rng, 0, 0, [0])).toThrow()
    const s = sample(rng, [1, 2, 3, 4, 5], 3)
    expect(new Set(s).size).toBe(3)
    expect(() => sample(rng, [1], 2)).toThrow(RangeError)
  })
})
