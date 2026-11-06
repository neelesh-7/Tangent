/**
 * Lesson-specific checks for the conical-tank lesson's skills (lesson-level checks live in
 * ./related-rates-common.test.ts):
 *  - r = kh matches the tank (k = R/H) or the stated ratio; dh/dt and dr/dt agree with an
 *    independent numerical derivative of V(h) = (1/3)π(kh)²h;
 *  - the water is below the top (h < H), and his example and the handouts' numbers never appear;
 *  - difficulties 1–2 show his second way (substitute the ratio first, never the depth);
 *    difficulty 3 shows his first way (product rule with dr/dt) and asks for dr/dt;
 *  - "find the mistake" shows genuinely wrong work, recognised in part (b).
 */
import { describe, expect, it } from 'vitest'
import { checkPart } from '../../../engine/api'
import { generateWith } from '../../../engine/generate'
import { compileExpression } from '../../../engine/parse'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { relatedRatesConesSkills } from './related-rates-similar-triangles'

const SEEDS = 150
const DIFFICULTIES: Difficulty[] = [1, 2, 3]
const close = (a: number, b: number, tol = 1e-6): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

function forEachProblem(suffix: string, body: (p: Problem, where: string) => void): void {
  const skill = relatedRatesConesSkills.find((s) => s.id === `mcv4u.related-rates.${suffix}`)
  if (!skill) throw new Error(`missing skill ${suffix}`)
  for (const d of DIFFICULTIES) for (let seed = 1; seed <= SEEDS; seed++) body(generateWith(skill.id, seed, { difficulty: d }), `${skill.id} seed=${seed} d=${d}`)
}

const num = (part: ProblemPart | undefined): number => (part?.answer.kind === 'numeric' ? part.answer.value : NaN)
const ratio = (m: Record<string, string | number | boolean>): number => {
  const [p, q] = String(m.k).split('/').map(Number)
  return (p as number) / (q ?? 1)
}

/** dh/dt = (dV/dt) / V′(h0), with V(h) = (1/3)π(kh)²h, numerically. */
function expectedDhdt(m: Record<string, string | number | boolean>): number {
  const k = ratio(m)
  const V = (h: number) => (Math.PI / 3) * (k * h) ** 2 * h
  const h0 = Number(m.h0)
  const slope = (V(h0 + 1e-5) - V(h0 - 1e-5)) / 2e-5
  return Number(m.Q) / slope
}

function isWorksheet(m: Record<string, string | number | boolean>): boolean {
  const tank = m.kind !== 'ratio'
  if (tank && m.H === 9 && m.R === 3 && m.Q === 4 && m.h0 === 6) return true
  if (tank && ((m.H === 3 && m.R === 4) || (m.H === 30 && m.R === 6) || (m.H === 21 && m.R === 7))) return true
  return close(ratio(m), 0.5) && ((m.Q === 180 && m.h0 === 20) || (m.Q === 2 && m.h0 === 8) || m.h0 === 14)
}

describe('conical-tank lesson skills', () => {
  it('conical-tank: r = kh, dh/dt and dr/dt agree with V(h) = (1/3)π(kh)²h', () => {
    forEachProblem('conical-tank', (p, where) => {
      const m = p.meta ?? {}
      const k = ratio(m)
      if (m.kind !== 'ratio') {
        expect(close(Number(m.R), k * Number(m.H)), `${where}: k = R/H`).toBe(true)
        expect(Number(m.h0), `${where}: below the top`).toBeLessThan(Number(m.H))
      }
      expect(isWorksheet(m), `${where}: worksheet or his example`).toBe(false)
      // (a) r in terms of h
      const a = p.parts[0] as ProblemPart
      if (a.answer.kind !== 'expression') throw new Error(where)
      const r = compileExpression(a.answer.latex, ['h'])
      expect(r.ok, where).toBe(true)
      if (r.ok) for (const h of [0.7, 1.9, 3.3]) expect(close(r.value.evaluate({ h }), k * h), `${where}: r(${h})`).toBe(true)
      // (b) dh/dt
      const rate = expectedDhdt(m)
      expect(close(Number(m.answer), rate), `${where}: ${m.answer} vs ${rate}`).toBe(true)
      expect(close(num(p.parts[1]), rate), where).toBe(true)
      expect(rate, where).toBeGreaterThanOrEqual(0.1)
      const b = p.parts[1] as ProblemPart
      expect(checkPart(b, { kind: 'numeric', latex: rate.toFixed(2) }).correct, `${where}: 2 dp`).toBe(true)
      // (c) dr/dt = k dh/dt (difficulty 3)
      expect(p.parts.length, where).toBe(p.difficulty === 3 ? 3 : 2)
      if (p.difficulty === 3) {
        expect(close(num(p.parts[2]), k * rate), `${where}: dr/dt`).toBe(true)
        expect(close(Number(m.drdt), k * rate), where).toBe(true)
      }
    })
  }, 120_000)

  it('his two ways: way 2 (ratio first, never the depth) at difficulties 1–2, way 1 (product rule) at 3', () => {
    forEachProblem('conical-tank', (p, where) => {
      const b = p.parts[1] as ProblemPart
      const maths = b.steps.map((s) => s.math ?? '')
      const productRule = maths.some((s) => s.includes('\\frac{d(r^{2})}{dt}\\cdot h'))
      const substitutedRatio = maths.findIndex((s) => s.startsWith('V = \\frac{1}{3}\\pi\\left('))
      expect(productRule, where).toBe(p.difficulty === 3)
      if (p.difficulty < 3) {
        expect(substitutedRatio, where).toBeGreaterThanOrEqual(0)
        // what goes in first is the ratio, never the depth
        expect(maths[substitutedRatio] ?? '', where).not.toContain(`(${String(p.meta?.h0)})`)
      }
      const plug = maths.findIndex((s) => s.includes(`\\pi(${String(p.meta?.h0)})^{2}`))
      const differentiated = maths.findIndex((s) => s.startsWith('\\frac{dV}{dt} ='))
      expect(differentiated, where).toBeGreaterThanOrEqual(0)
      expect(differentiated, `${where}: differentiate before plugging in the depth`).toBeLessThan(plug)
    })
  }, 120_000)

  it('cone-mistake: the shown answer is wrong and recognised in part (b); "no mistake" maps to the error', () => {
    forEachProblem('cone-mistake', (p, where) => {
      const m = p.meta ?? {}
      const [a, b] = p.parts as [ProblemPart, ProblemPart]
      if (a.answer.kind !== 'choice') throw new Error(where)
      expect(a.answer.choices.find((c) => /no mistake/i.test(c.label))?.misconceptionId, where).toBe(m.error)
      expect(close(num(b), expectedDhdt(m)), `${where}: part (b)`).toBe(true)
      expect(Math.abs(Number(m.shown_answer) - num(b)), `${where}: shown answer is wrong`).toBeGreaterThan(0.02)
      const r = checkPart(b, { kind: 'numeric', latex: String(m.shown_answer) })
      expect(r.correct, where).toBe(false)
      expect(r.misconception?.id, where).toBe(m.error)
      expect(isWorksheet(m), where).toBe(false)
    })
  }, 120_000)

  it('every part ends on a ∴ line', () => {
    for (const skill of relatedRatesConesSkills) {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= 60; seed++) {
          for (const q of generateWith(skill.id, seed, { difficulty: d }).parts) {
            const last = q.steps[q.steps.length - 1]
            expect(last?.math ?? last?.text ?? '', `${skill.id} ${seed} ${d} ${q.id}`).toMatch(/^\$?\\therefore/)
          }
        }
      }
    }
  }, 120_000)
})
