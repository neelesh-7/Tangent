/**
 * Lesson-specific checks for the balloon lesson's skills (the generic contract lives in
 * src/engine/skills.contract.test.ts; lesson-level checks in ./related-rates-common.test.ts):
 *  - every answer agrees with an independent numerical derivative of the shape's formula;
 *  - the checker accepts the exact answer and the two-decimal rounding, with units shown;
 *  - when the area or volume is given, part (a) is the radius (or side) and part (b) uses it;
 *  - his order: the differentiated equation (2) comes before anything is plugged in;
 *  - owner rule: the lesson practices only his example's kind (circles, squares, volumes and the
 *    other direction are held back, though their generators are still checked here);
 *  - his example and the handouts' own numbers are never asked;
 *  - "find the mistake" shows genuinely wrong work, recognised in part (b).
 */
import { describe, expect, it } from 'vitest'
import { checkPart } from '../../../engine/api'
import { generateWith } from '../../../engine/generate'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { relatedRatesSpheres } from '../lessons/related-rates-circles-spheres-squares'
import { relatedRatesSpheresSkills } from './related-rates-circles-spheres-squares'

const SEEDS = 150
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

const FORMULAS: Record<string, (x: number) => number> = {
  'sphere-sa': (x) => 4 * Math.PI * x * x,
  'sphere-v': (x) => (4 / 3) * Math.PI * x ** 3,
  'circle-a': (x) => Math.PI * x * x,
  'square-a': (x) => x * x,
  'cube-v': (x) => x ** 3,
}

const close = (a: number, b: number, tol = 1e-6): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
const dQdx = (f: (x: number) => number, x: number): number => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5

function forEachProblem(suffix: string, body: (p: Problem, where: string) => void): void {
  const skill = relatedRatesSpheresSkills.find((s) => s.id === `mcv4u.related-rates.${suffix}`)
  if (!skill) throw new Error(`missing skill ${suffix}`)
  for (const d of DIFFICULTIES) for (let seed = 1; seed <= SEEDS; seed++) body(generateWith(skill.id, seed, { difficulty: d }), `${skill.id} seed=${seed} d=${d}`)
}

const lastPart = (p: Problem): ProblemPart => p.parts[p.parts.length - 1] as ProblemPart

/** The rate the case asks for, from the formula alone. */
function expectedRate(m: Record<string, string | number | boolean>): number {
  const f = FORMULAS[String(m.shape)] as (x: number) => number
  const slope = dQdx(f, Number(m.x0))
  return String(m.kind).startsWith('Q') ? slope * Number(m.rate) : Number(m.rate) / slope
}

describe('balloon-lesson skills: answers', () => {
  for (const suffix of ['sphere-surface-area', 'circle-square-area', 'sphere-cube-volume']) {
    it(`${suffix}: the rate matches an independent derivative, with units; the radius comes first when the size is given`, () => {
      forEachProblem(suffix, (p, where) => {
        const m = p.meta ?? {}
        const f = FORMULAS[String(m.shape)]
        expect(f, where).toBeDefined()
        expect(close(Number(m.value_at_instant), (f as (x: number) => number)(Number(m.x0))), `${where}: Q at the instant`).toBe(true)
        expect(close(Number(m.answer), expectedRate(m)), `${where}: ${m.answer} vs ${expectedRate(m)}`).toBe(true)
        expect(Number(m.answer), `${where}: answer size`).toBeGreaterThanOrEqual(0.1)
        const rate = lastPart(p)
        if (rate.answer.kind !== 'numeric') throw new Error(`${where}: numeric rate expected`)
        expect(close(rate.answer.value, Number(m.answer), 1e-12), where).toBe(true)
        expect(rate.answer.unit ?? '', where).toMatch(/^(cm|m)[²³]?\/(s|min)$/)
        // exact or two decimals
        expect(checkPart(rate, { kind: 'numeric', latex: rate.answer.latex }).correct, `${where}: exact`).toBe(true)
        expect(checkPart(rate, { kind: 'numeric', latex: rate.answer.value.toFixed(2) }).correct, `${where}: 2 dp`).toBe(true)
        const givenSize = String(m.kind).endsWith('-Q')
        expect(p.parts.length, where).toBe(givenSize ? 2 : 1)
        if (givenSize) {
          const a = p.parts[0] as ProblemPart
          expect(a.answer.kind === 'numeric' && a.answer.value, `${where}: part (a) is the radius`).toBe(Number(m.x0))
        }
      })
    }, 120_000)
  }

  it('his order: equation (2) is differentiated before any value is plugged in', () => {
    for (const suffix of ['sphere-surface-area', 'circle-square-area', 'sphere-cube-volume']) {
      forEachProblem(suffix, (p, where) => {
        const steps = p.parts.flatMap((q) => q.steps)
        const differentiated = steps.findIndex((s) => (s.math ?? '').includes('\\quad (2)'))
        const firstPlug = steps.findIndex((s) => /^(Now plug|What we have)/.test(s.text))
        expect(differentiated, where).toBeGreaterThanOrEqual(0)
        expect(differentiated, where).toBeLessThan(firstPlug)
        expect(steps[0]?.text ?? '', where).toMatch(/^Underline the givens and the unknown/)
      })
    }
  }, 120_000)

  it('every part ends on a ∴ line', () => {
    for (const skill of relatedRatesSpheresSkills) {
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

  it("never asks his example or the handouts' own numbers", () => {
    for (const suffix of ['sphere-surface-area', 'circle-square-area', 'sphere-cube-volume', 'balloon-mistake']) {
      forEachProblem(suffix, (p, where) => {
        const m = p.meta ?? {}
        const x0 = Number(m.x0)
        const rate = Number(m.rate)
        const is = (shape: string, x: number, r: number) => m.shape === shape && x0 === x && close(rate, r)
        expect(is('sphere-sa', 5, 0.5), `${where}: his example`).toBe(false)
        expect(is('circle-a', 4, 3) || is('circle-a', 9, 3), `${where}: ripples`).toBe(false)
        expect(is('sphere-v', 7, 8 * Math.PI) || is('sphere-v', 6, 8 * Math.PI) || is('sphere-v', 12, 8), `${where}: balloons`).toBe(false)
        expect(is('square-a', 10, 16), `${where}: the square`).toBe(false)
      })
    }
  }, 120_000)
})

describe('balloon-lesson skills: only what the video teaches', () => {
  it("owner rule: every practiced question is his example's kind, a sphere's surface area finding d(SA)/dt", () => {
    // The video does one example: dr/dt and SA given, so r comes first, then d(SA)/dt. Other
    // shapes, volumes and the other direction (find dr/dt) are held back.
    expect(new Set(relatedRatesSpheres.heldBackSkills)).toEqual(new Set(['mcv4u.related-rates.circle-square-area', 'mcv4u.related-rates.sphere-cube-volume']))
    for (const id of relatedRatesSpheres.skills) {
      const skill = relatedRatesSpheresSkills.find((s) => s.id === id)
      if (!skill) throw new Error(`missing skill ${id}`)
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (const d of DIFFICULTIES) {
          for (let seed = 1; seed <= 25; seed++) {
            const p = generateWith(id, seed, target ? { difficulty: d, targetMisconception: target } : { difficulty: d })
            const where = `${id} seed=${seed} d=${d} target=${target ?? '-'}`
            expect(p.meta?.shape, where).toBe('sphere-sa')
            expect(['Q-at-x', 'Q-at-Q'], `${where}: finds d(SA)/dt`).toContain(String(p.meta?.kind))
          }
        }
      }
    }
  }, 120_000)

  it('sphere-surface-area: the radius is given at difficulty 1; the surface area (his example) at 2 and 3', () => {
    forEachProblem('sphere-surface-area', (p, where) => {
      expect(p.meta?.kind, where).toBe(p.difficulty === 1 ? 'Q-at-x' : 'Q-at-Q')
    })
  }, 120_000)
})

describe('balloon-lesson skills: find the mistake', () => {
  it('the shown work ends on a wrong answer that part (b) recognises; "no mistake" maps to it', () => {
    forEachProblem('balloon-mistake', (p, where) => {
      const m = p.meta ?? {}
      const [a, b] = p.parts as [ProblemPart, ProblemPart]
      if (a.answer.kind !== 'choice' || b.answer.kind !== 'numeric') throw new Error(where)
      expect(a.answer.choices.find((c) => /no mistake/i.test(c.label))?.misconceptionId, where).toBe(m.error)
      expect(close(b.answer.value, expectedRate(m)), `${where}: part (b) is the right rate`).toBe(true)
      expect(Math.abs(Number(m.shown_answer) - b.answer.value), `${where}: shown answer is wrong`).toBeGreaterThan(0.02)
      const r = checkPart(b, { kind: 'numeric', latex: String(m.shown_answer) })
      expect(r.correct, where).toBe(false)
      expect(r.misconception?.id, `${where}: shown error recognised`).toBe(m.error)
      expect(p.stem, where).toMatch(/Here is a student's work/)
    })
  }, 120_000)
})
