/**
 * Speed budget for the answer checker: checking one answer must take < 5 ms on
 * a phone. Desktop CI is ~5–10× faster than a mid-range phone, so we hold the
 * typical check (p50) to 0.5 ms and the slow tail (p99) to 5 ms here, measured
 * on first sight of every answer (nothing cached) after the warm-up the
 * practice/quiz pages do on mount (preloadEngine).
 */
import { describe, expect, it } from 'vitest'
import { skills } from '../../content/index'
import { checkPart, specToLatex } from '../check'
import { generateWith } from '../generate'
import { compileExpression, preloadEngine } from '../parse'
import type { AnswerSpec, Difficulty, ProblemPart, StudentResponse } from '../types'

function responseFor(spec: AnswerSpec): StudentResponse | null {
  switch (spec.kind) {
    case 'numeric':
    case 'expression':
    case 'set':
      return { kind: spec.kind, latex: specToLatex(spec) }
    case 'tuple':
      return { kind: 'tuple', latex: [...spec.latex] }
    case 'choice':
      return null
  }
}

const quantile = (sorted: readonly number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0

describe('answer-check speed', () => {
  it('checks an answer in well under 5 ms', () => {
    preloadEngine()
    const work: { part: ProblemPart; response: StudentResponse }[] = []
    for (const skill of Object.values(skills)) {
      for (let seed = 1; seed <= 24; seed++) {
        const problem = generateWith(skill.id, 9000 + seed, { difficulty: ((seed % 3) + 1) as Difficulty })
        for (const part of problem.parts) {
          const answers = [part.answer, ...part.misconceptions.flatMap((m) => (m.wrongAnswer ? [m.wrongAnswer] : []))]
          for (const a of answers) {
            const response = responseFor(a)
            if (response) work.push({ part, response })
          }
        }
      }
    }
    expect(work.length).toBeGreaterThan(100)
    const times: number[] = []
    for (const { part, response } of work) {
      const t0 = performance.now()
      checkPart(part, response)
      times.push(performance.now() - t0)
    }
    times.sort((a, b) => a - b)
    const p50 = quantile(times, 0.5)
    const p99 = quantile(times, 0.99)
    console.info(`checkPart over ${times.length} answers: p50 ${p50.toFixed(3)} ms, p99 ${p99.toFixed(3)} ms, max ${(times.at(-1) ?? 0).toFixed(3)} ms`)
    expect(p50).toBeLessThan(0.5)
    expect(p99).toBeLessThan(5)
  })

  it('compiles once and evaluates in microseconds', () => {
    const r = compileExpression('\\frac{3x^{2}-1}{\\sqrt{x+2}}+\\sin^{2}\\left(3x\\right)-e^{-x}\\ln x', ['x'])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const t0 = performance.now()
    let sum = 0
    for (let i = 0; i < 100_000; i++) sum += r.value.evaluate({ x: 0.5 + (i % 100) / 50 })
    const perEval = (performance.now() - t0) / 100_000
    expect(Number.isFinite(sum)).toBe(true)
    expect(perEval).toBeLessThan(0.01) // < 10 µs per evaluation
  })
})
