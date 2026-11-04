import { describe, expect, it } from 'vitest'
import {
  cleanLatex,
  compileExpression,
  isAnswerLabel,
  parseNumber,
  parseNumberList,
  splitTopLevel,
  splitTupleLatex,
  stripAnswerPrefix,
  unwrapBrackets,
} from './parse'

const num = (latex: string): number => {
  const r = parseNumber(latex)
  if (!r.ok) throw new Error(`parseNumber(${latex}) failed: ${r.reason} ${r.detail ?? ''}`)
  return r.value
}

const at = (latex: string, x: number, vars: string[] = ['x']): number => {
  const r = compileExpression(latex, vars)
  if (!r.ok) throw new Error(`compileExpression(${latex}) failed: ${r.reason} ${r.detail ?? ''}`)
  return r.value.evaluate({ x })
}

describe('parseNumber', () => {
  it.each([
    ['3', 3],
    ['-2', -2],
    ['0.75', 0.75],
    ['.5', 0.5],
    ['\\frac{3}{4}', 0.75],
    ['\\dfrac{3}{4}', 0.75],
    ['-\\frac{3}{4}', -0.75],
    ['\\frac{-3}{4}', -0.75],
    ['3/4', 0.75],
    ['\\sqrt{2}', Math.SQRT2],
    ['sqrt(2)', Math.SQRT2],
    ['\\sqrt[3]{8}', 2],
    ['\\sqrt[3]{-8}', -2],
    ['\\pi', Math.PI],
    ['2\\pi', 2 * Math.PI],
    ['\\frac{\\pi}{4}', Math.PI / 4],
    ['e', Math.E],
    ['e^{2}', Math.E ** 2],
    ['\\frac{\\sqrt{3}}{2}', Math.sqrt(3) / 2],
    ['\\sin\\left(\\frac{\\pi}{6}\\right)', 0.5],
    ['2^{-1}', 0.5],
    ['3\\cdot 4', 12],
    ['3\\times 4', 12],
    ['2(3)', 6],
    ['x=3', 3],
    ['m = -\\frac{1}{2}', -0.5],
    ["f'(2)=12", 12],
    ['\\placeholder{}5', 5],
    ['5\\,\\text{m/s}', 5],
    ['12\\ \\mathrm{cm}^{2}', 12],
    ['\u22125', -5],
    ['2,5', 2.5],
    ['0,125', 0.125],
    ['2{,}500', 2.5],
    ['1,000,000', 1_000_000],
    ['\\ln e', 1],
    ['\\log 100', 2],
    ['\\left(-3\\right)', -3],
  ])('reads %s', (latex, expected) => {
    expect(num(latex)).toBeCloseTo(expected, 12)
  })

  it('flags an ambiguous comma', () => {
    const r = parseNumber('2,500')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('ambiguous')
  })

  it.each([
    ['', 'blank'],
    ['   ', 'blank'],
    ['\\placeholder{}', 'blank'],
    ['x', 'not-a-number'],
    ['3x', 'not-a-number'],
    ['2, 3', 'not-a-number'],
    ['\\frac{1}{0}', 'not-a-number'],
    ['\\sqrt{-1}', 'not-a-number'],
    ['\\frac{1}', 'syntax'],
    [')))', 'syntax'],
  ] as const)('rejects %j as %s', (latex, reason) => {
    const r = parseNumber(latex)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe(reason)
  })

  it('never throws on garbage', () => {
    const junk = ['\\', '{', '}', '\\frac', '^', '_', '\\left(', '1.2.3', '3+', '\\sqrt{}', '$$', '\\text{', 'NaN', 'Infinity', '\u0000', 'a'.repeat(2000), '('.repeat(300)]
    for (const s of junk) expect(() => parseNumber(s)).not.toThrow()
    for (const s of junk) expect(parseNumber(s).ok).toBe(false)
  })

  it('refuses calculus operators that would compute the answer for the student', () => {
    for (const s of ['\\frac{d}{dx}x^{2}', '\\int_0^1 x\\,dx', '\\lim_{x\\to 2} x^2', '\\sum_{k=1}^{3} k']) {
      expect(parseNumber(s).ok).toBe(false)
    }
  })
})

describe('compileExpression', () => {
  it('handles MathLive and typed forms', () => {
    const x = 1.7
    const cases: [string, number][] = [
      ['3x^{2}+2x', 3 * x ** 2 + 2 * x],
      ['3x^2+2x', 3 * x ** 2 + 2 * x],
      ['2x^2+1', 2 * x ** 2 + 1],
      ['3(x+1)', 3 * (x + 1)],
      ['x\\sin x', x * Math.sin(x)],
      ['\\sin^2 x', Math.sin(x) ** 2],
      ['\\sin^{2}\\left(x\\right)', Math.sin(x) ** 2],
      ['\\cos x', Math.cos(x)],
      ['\\tan x', Math.tan(x)],
      ['\\sec x', 1 / Math.cos(x)],
      ['\\csc x', 1 / Math.sin(x)],
      ['\\cot x', 1 / Math.tan(x)],
      ['\\ln x', Math.log(x)],
      ['\\log x', Math.log10(x)],
      ['e^{x}', Math.exp(x)],
      ['\\exp(x)', Math.exp(x)],
      ['\\exponentialE^{x}', Math.exp(x)],
      ['2e^{3x}', 2 * Math.exp(3 * x)],
      ['xe^{x}', x * Math.exp(x)],
      ['\\pi x', Math.PI * x],
      ['\\sqrt{x}', Math.sqrt(x)],
      ['\\sqrt[3]{x}', Math.cbrt(x)],
      ['x^{\\frac{1}{2}}', Math.sqrt(x)],
      ['x^{-2}', x ** -2],
      ['\\frac{1}{x^2}', x ** -2],
      ['\\dfrac{1}{x^{2}}', x ** -2],
      ['\\left(x+1\\right)^{2}', (x + 1) ** 2],
      ['\\mleft(x+1\\mright)^{2}', (x + 1) ** 2],
      ['2\\cdot x', 2 * x],
      ['2\\times x', 2 * x],
      ['sqrt(x)', Math.sqrt(x)],
      ['sin(x)', Math.sin(x)],
      ['(x+1)/(x-1)', (x + 1) / (x - 1)],
      ['x^(1/2)', Math.sqrt(x)],
      ['|x-3|', Math.abs(x - 3)],
      ['\\left|x-3\\right|', Math.abs(x - 3)],
      ['x\u00B2+1', x ** 2 + 1],
      ['\u221Ax', Math.sqrt(x)],
      ['\u221A(x+1)', Math.sqrt(x + 1)],
      ['3x\u22122', 3 * x - 2],
      ['\\operatorname{sec}x', 1 / Math.cos(x)],
      ['\\mathrm{e}^{x}', Math.exp(x)],
    ]
    for (const [latex, expected] of cases) expect(at(latex, x), latex).toBeCloseTo(expected, 10)
  })

  it('strips answer prefixes', () => {
    const x = 0.9
    for (const latex of ['y=2x+1', 'y = 2x + 1', "f'(x)=2x+1", 'f^{\\prime}(x)=2x+1', 'f^{\\prime}\\left(x\\right)=2x+1', '\\frac{dy}{dx}=2x+1', '\\dfrac{\\mathrm{d}y}{\\mathrm{d}x}=2x+1', "y'=2x+1", 'dy/dx = 2x+1', '\\frac{d}{dx}\\left(x^2+x\\right)=2x+1', 'f(x)=2x+1']) {
      expect(at(latex, x), latex).toBeCloseTo(2 * x + 1, 12)
    }
  })

  it('takes the last expression of a chain', () => {
    expect(at('y=2(x+1)=2x+2', 3)).toBeCloseTo(8)
  })

  it('solves an implicit linear equation for the dependent variable', () => {
    const r = compileExpression('y-3=2(x-1)', ['x'], { dependentVar: 'y' })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.value.evaluate({ x: 4 })).toBeCloseTo(9)
    const noDep = compileExpression('y-3=2(x-1)', ['x'])
    expect(noDep.ok).toBe(false)
  })

  it('returns NaN outside the domain instead of throwing or giving complex values', () => {
    const r = compileExpression('\\sqrt{x}+\\ln x', ['x'])
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(Number.isNaN(r.value.evaluate({ x: -1 }))).toBe(true)
      expect(r.value.evaluate({ x: 1 })).toBeCloseTo(1)
    }
  })

  it('rejects stray variables, unknown functions and banned operators', () => {
    expect(compileExpression('3t^2', ['x'])).toMatchObject({ ok: false, reason: 'unknown-symbol' })
    expect(compileExpression('g(x)', ['x'])).toMatchObject({ ok: false })
    expect(compileExpression('\\frac{d}{dx}x^{3}', ['x'])).toMatchObject({ ok: false, reason: 'unsupported' })
    expect(compileExpression('\\int x\\,dx', ['x'])).toMatchObject({ ok: false })
    expect(compileExpression('', ['x'])).toMatchObject({ ok: false, reason: 'blank' })
    expect(compileExpression('3x+', ['x'])).toMatchObject({ ok: false, reason: 'syntax' })
  })

  it('does not leak declarations between parses', () => {
    expect(compileExpression('g(x)', ['x']).ok).toBe(false)
    expect(at('g\\cdot(x+1)', 1, ['x', 'g'])).toBeNaN()
    expect(at('x(x+1)', 2)).toBeCloseTo(6)
  })

  it('compiles once and evaluates fast (< 30 ms per check)', () => {
    compileExpression('x^{2}', ['x']) // warm-up
    const start = performance.now()
    for (let i = 0; i < 20; i++) {
      const r = compileExpression(`${i + 2}x^{3}-\\frac{${i + 1}}{x}+\\sqrt{x}`, ['x'])
      if (r.ok) for (let k = 0; k < 10; k++) r.value.evaluate({ x: 0.5 + k })
    }
    expect((performance.now() - start) / 20).toBeLessThan(30)
  })
})

describe('helpers', () => {
  it('cleanLatex removes MathLive noise', () => {
    expect(cleanLatex('\\left(x+1\\right)\\,\\text{cm}')).toBe('(x+1)')
    expect(cleanLatex('\\placeholder{}')).toBe('')
    expect(cleanLatex('2\\text{ or }3')).toBe('2,3')
    expect(cleanLatex('\\dfrac{1}{2}')).toBe('\\frac{1}{2}')
  })

  it('splitTopLevel ignores nested separators', () => {
    expect(splitTopLevel('\\frac{1,2}{3}, (4, 5), 6', [','])).toEqual(['\\frac{1,2}{3}', ' (4, 5)', ' 6'])
  })

  it('recognises answer labels', () => {
    for (const s of ['y', "y'", 'f(x)', "f'(x)", "f''(x)", 'f^{\\prime}(x)', 'f^{\\prime\\prime}(x)', 'm', 'm_{\\tan}', '\\frac{dy}{dx}', '\\frac{d^{2}y}{dx^{2}}', 'dy/dx', "h'(t)", '']) {
      expect(isAnswerLabel(s), s).toBe(true)
    }
    expect(isAnswerLabel('slope')).toBe(true)
    expect(parseNumber('slope = 4')).toEqual({ ok: true, value: 4 })
    for (const s of ['2x', 'y-3', 'x+1', '3']) expect(isAnswerLabel(s), s).toBe(false)
    expect(stripAnswerPrefix('y-3=2(x-1)')).toEqual({ kind: 'equation', lhs: 'y-3', rhs: '2(x-1)' })
  })

  it('unwrapBrackets only removes a matching outer pair', () => {
    expect(unwrapBrackets('(2, 3)')).toBe('2, 3')
    expect(unwrapBrackets('(1)+(2)')).toBe('(1)+(2)')
    expect(unwrapBrackets('\\{1, 2\\}')).toBe('1, 2')
  })

  it('parseNumberList reads sets in many notations', () => {
    expect(parseNumberList('2, -3')).toEqual({ ok: true, value: [2, -3] })
    expect(parseNumberList('x = 2, x = -3')).toEqual({ ok: true, value: [2, -3] })
    expect(parseNumberList('x = 2; -3')).toEqual({ ok: true, value: [2, -3] })
    expect(parseNumberList('x=\\pm 2')).toEqual({ ok: true, value: [2, -2] })
    expect(parseNumberList('\\left\\{1, \\frac{1}{2}\\right\\}')).toEqual({ ok: true, value: [1, 0.5] })
    expect(parseNumberList('2 \\text{ or } 3')).toEqual({ ok: true, value: [2, 3] })
    expect(parseNumberList('')).toMatchObject({ ok: false, reason: 'blank' })
    expect(parseNumberList('2, x')).toMatchObject({ ok: false })
  })

  it('splitTupleLatex reads points and vectors', () => {
    expect(splitTupleLatex('(2, -3)')).toEqual(['2', '-3'])
    expect(splitTupleLatex('P(2, -3)')).toEqual(['2', '-3'])
    expect(splitTupleLatex('\\left[1, -2, \\frac{1}{2}\\right]')).toEqual(['1', '-2', '\\frac{1}{2}'])
  })
})
