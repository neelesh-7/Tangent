import { describe, expect, it } from 'vitest'
import { compileExpression, formatTick, niceTicks, sampleFunction } from './plot'

describe('compileExpression', () => {
  it('evaluates the FigureSpec expression subset', () => {
    expect(compileExpression('x**2 - 3*x')?.(2)).toBe(-2)
    expect(compileExpression('Math.sin(x) + Math.PI')?.(0)).toBeCloseTo(Math.PI)
    expect(compileExpression('-x**2')?.(3)).toBe(-9)
    expect(compileExpression('2**-1')?.(0)).toBe(0.5)
    expect(compileExpression('x < 0 ? -x : x**2')?.(-2)).toBe(2)
    expect(compileExpression('x < 0 ? -x : x**2')?.(3)).toBe(9)
    expect(compileExpression('sqrt(x) + e')?.(4)).toBeCloseTo(2 + Math.E)
    expect(compileExpression('x^3')?.(2)).toBe(8)
    expect(compileExpression('Math.max(x, 1, 2)')?.(5)).toBe(5)
    expect(compileExpression('1.5e2 * .5')?.(0)).toBe(75)
  })

  it('rejects anything that is not math', () => {
    expect(compileExpression('alert(1)')).toBeNull()
    expect(compileExpression('x.constructor')).toBeNull()
    expect(compileExpression('Math.constructor("return 1")()')).toBeNull()
    expect(compileExpression('window')).toBeNull()
    expect(compileExpression('x = 2')).toBeNull()
    expect(compileExpression('"abc"')).toBeNull()
    expect(compileExpression('(x')).toBeNull()
    expect(compileExpression('')).toBeNull()
  })
})

describe('niceTicks', () => {
  it('produces round steps', () => {
    expect(niceTicks(-5, 5, 10).ticks).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5])
    expect(niceTicks(0, 1, 5)).toEqual({ ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], step: 0.2 })
    expect(niceTicks(-20, 40, 6).step).toBe(10)
  })

  it('formats ticks with a true minus sign', () => {
    expect(formatTick(-3)).toBe('−3')
    expect(formatTick(0.30000000000000004)).toBe('0.3')
  })
})

describe('sampleFunction', () => {
  it('breaks the curve at a vertical asymptote', () => {
    const f = compileExpression('1/x')!
    const segments = sampleFunction(f, [-4, 4], [-5, 5], 400)
    expect(segments.length).toBe(2)
    expect(segments[0].every(([x]) => x < 0)).toBe(true)
    expect(segments[1].every(([x]) => x > 0)).toBe(true)
  })

  it('keeps a steep continuous curve in one piece', () => {
    const f = compileExpression('x**3')!
    expect(sampleFunction(f, [-3, 3], [-2, 2], 200).length).toBe(1)
  })

  it('skips undefined regions', () => {
    const f = compileExpression('Math.sqrt(x)')!
    const segments = sampleFunction(f, [-2, 4], [-1, 3], 120)
    expect(segments.length).toBe(1)
    expect(segments[0][0][0]).toBeGreaterThanOrEqual(0)
  })
})
