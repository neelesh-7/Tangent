/**
 * Every answer and every known mistake of the lessons with logs, typed the way the answer box (MathLive)
 * writes it, gets the same verdict as the answer key itself.
 *
 * MathLive writes a script of one character without braces and runs a number straight on after \ln:
 * log base 5 of 4x arrives as "\log_54x" and ln 5 as "\ln5". The parser read "\log_54x" as base 54,
 * so a right answer was marked wrong (latex/parser.ts, deliberate difference 7).
 */
import { describe, expect, it } from 'vitest'
import { skills } from '../content/index'
import { mcv4u } from '../content/mcv4u/course'
import { checkPart, specToLatex } from './check'
import { generateWith } from './generate'
import type { Difficulty } from './types'

/**
 * The LaTeX MathLive writes for the same maths: one-character scripts and \frac arguments unbraced,
 * no space after \ln, \log_b or \cdot unless a letter follows (\cdot x stays).
 */
export function mathliveTyped(latex: string): string {
  return latex
    .replace(/([_^])\{([0-9a-zA-Z])\}\s*/g, '$1$2')
    .replace(/\\frac\{([0-9a-zA-Z])\}\{([0-9a-zA-Z])\}/g, '\\frac$1$2')
    .replace(/\\(ln|cdot)\s+(?![a-zA-Z])/g, '\\$1')
}

const LOG_LESSONS = /derivative-of-b-to-the-x|derivative-of-log-b|natural-logarithm|the-number-e/
const SEEDS = 6

describe('the log lessons, typed the way MathLive writes them', () => {
  it('mathliveTyped models the box', () => {
    expect(mathliveTyped('\\log_{5} 4x')).toBe('\\log_54x')
    expect(mathliveTyped('3\\ln 7\\cdot 7^{3x + 2}')).toBe('3\\ln7\\cdot7^{3x + 2}')
    expect(mathliveTyped('3x^{2}\\cdot 2^{x}')).toBe('3x^2\\cdot2^x')
    expect(mathliveTyped('\\frac{1}{x\\ln 4}')).toBe('\\frac{1}{x\\ln4}')
    expect(mathliveTyped('\\frac{1}{x}\\cdot x^{2}')).toBe('\\frac1x\\cdot x^2')
    expect(mathliveTyped('\\ln x\\cdot\\left(2x\\right)')).toBe('\\ln x\\cdot\\left(2x\\right)')
  })

  it('gives every answer and every mistake the verdict of its answer key', () => {
    const lessons = mcv4u.units.flatMap((u) => u.lessons).filter((l) => LOG_LESSONS.test(l.id))
    expect(lessons.length).toBe(4)
    let changed = 0
    let digitBase = 0
    for (const lesson of lessons) {
      for (const skillId of lesson.skills) {
        const targets = [undefined, ...(skills[skillId]?.misconceptionIds ?? [])]
        for (const difficulty of [1, 2, 3] as Difficulty[]) {
          for (const target of targets) {
            for (let seed = 1; seed <= SEEDS; seed++) {
              const problem = generateWith(skillId, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
              for (const part of problem.parts) {
                const specs = [part.answer, ...part.misconceptions.map((m) => m.wrongAnswer)]
                for (const spec of specs) {
                  if (!spec || spec.kind !== 'expression') continue
                  const key = specToLatex(spec)
                  const typed = mathliveTyped(key)
                  if (typed === key) continue
                  changed++
                  if (/\\log_\d\d/.test(typed)) digitBase++
                  const want = checkPart(part, { kind: 'expression', latex: key })
                  const got = checkPart(part, { kind: 'expression', latex: typed })
                  const where = `${skillId} d${difficulty} s${seed}${target ? ` ${target}` : ''} part ${part.id}: ${key} typed as ${typed}`
                  expect(got.correct, where).toBe(want.correct)
                  expect(got.misconception?.id, where).toBe(want.misconception?.id)
                }
              }
            }
          }
        }
      }
    }
    // most of these answers change when typed; a log base followed by a digit is the case that was read wrong
    expect(changed).toBeGreaterThan(500)
    expect(digitBase).toBeGreaterThan(10)
  })
})
