/**
 * Lesson-specific checks for the two-cars lesson's skills (lesson-level checks live in
 * ./related-rates-common.test.ts):
 *  - two objects: the distances, c and dc/dt agree with an independent numerical derivative of
 *    c(t) = √(a(t)² + b(t)²) built from the speeds, the later start and any head start;
 *  - the ladder (held back: not in the video): y and dy/dt agree with y(t) = √(L² − x(t)²), and
 *    dy/dt is negative;
 *  - owner rule: the lesson practices only what the video teaches (no ladder, no head start);
 *  - his example and the handouts' own numbers are never asked;
 *  - "find the mistake" shows genuinely wrong work, recognised in part (b).
 */
import { describe, expect, it } from 'vitest'
import { checkPart } from '../../../engine/api'
import { generateWith } from '../../../engine/generate'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { relatedRatesCartesian } from '../lessons/related-rates-cartesian'
import { relatedRatesCartesianSkills } from './related-rates-cartesian'

const SEEDS = 150
const DIFFICULTIES: Difficulty[] = [1, 2, 3]
const close = (a: number, b: number, tol = 1e-6): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
const deriv = (f: (t: number) => number, t: number): number => (f(t + 1e-5) - f(t - 1e-5)) / 2e-5

function forEachProblem(suffix: string, body: (p: Problem, where: string) => void): void {
  const skill = relatedRatesCartesianSkills.find((s) => s.id === `mcv4u.related-rates.${suffix}`)
  if (!skill) throw new Error(`missing skill ${suffix}`)
  for (const d of DIFFICULTIES) for (let seed = 1; seed <= SEEDS; seed++) body(generateWith(skill.id, seed, { difficulty: d }), `${skill.id} seed=${seed} d=${d}`)
}

const num = (part: ProblemPart | undefined): number => (part?.answer.kind === 'numeric' ? part.answer.value : NaN)

/** c(t) from the story: A started `head` km out; B left `delay` h after A. */
function distanceAt(m: Record<string, string | number | boolean>, t: number): number {
  const a = Number(m.head) + Number(m.vA) * t
  const b = Number(m.vB) * (t - Number(m.delay))
  return Math.sqrt(a * a + b * b)
}

describe('two-cars lesson skills', () => {
  for (const suffix of ['two-cars', 'cars-mistake']) {
    it(`${suffix}: distances, c and dc/dt follow from the story`, () => {
      forEachProblem(suffix, (p, where) => {
        const m = p.meta ?? {}
        const T = Number(m.T)
        expect(Number(m.a), where).toBe(Number(m.head) + Number(m.vA) * T)
        expect(Number(m.b), where).toBe(Number(m.vB) * (T - Number(m.delay)))
        expect(Number.isInteger(Number(m.c)), `${where}: c is a whole number`).toBe(true)
        expect(close(Number(m.c), distanceAt(m, T)), where).toBe(true)
        const rate = deriv((t) => distanceAt(m, t), T)
        expect(close(Number(m.answer), rate), `${where}: ${m.answer} vs ${rate}`).toBe(true)
        const last = p.parts[p.parts.length - 1]
        expect(close(num(last), rate), where).toBe(true)
        expect(last?.answer.kind === 'numeric' && last.answer.unit, where).toBe('km/h')
        if (suffix === 'two-cars') expect(num(p.parts[0]), `${where}: part (a) is c`).toBe(Number(m.c))
        // his example (20 and 30 km/h, an hour apart, at 2 h) and the handout's (40 and 45, at 3 h)
        const pair = (x: number, y: number) => (m.vA === x && m.vB === y) || (m.vA === y && m.vB === x)
        expect(m.kind === 'later' && m.delay === 1 && ((pair(20, 30) && T === 2) || (pair(40, 45) && T === 3)), `${where}: worksheet`).toBe(false)
      })
    }, 120_000)
  }

  it('two-cars: together at difficulty 1, a later start in whole hours at 2, with a half hour at 3', () => {
    const kinds: Record<number, Set<string>> = { 1: new Set(), 2: new Set(), 3: new Set() }
    let half = 0
    forEachProblem('two-cars', (p, where) => {
      const m = p.meta ?? {}
      kinds[p.difficulty]?.add(String(m.kind))
      const whole = Number.isInteger(Number(m.T)) && Number.isInteger(Number(m.delay))
      if (p.difficulty === 2) expect(whole, `${where}: whole hours, like his example`).toBe(true)
      if (p.difficulty === 3) {
        expect(whole, `${where}: a half hour in the time or the delay`).toBe(false)
        half++
      }
    })
    expect([...(kinds[1] ?? [])]).toEqual(['same'])
    expect([...(kinds[2] ?? [])]).toEqual(['later'])
    expect([...(kinds[3] ?? [])]).toEqual(['later'])
    expect(half).toBe(SEEDS)
  }, 120_000)

  it('owner rule: the lesson practices only what the video teaches (no ladder, no head start)', () => {
    // the video: two objects leave one point at right angles, the second one later (or, as he
    // mentions, both together). The ladder and a head start given as a distance are not in it.
    expect(relatedRatesCartesian.skills).not.toContain('mcv4u.related-rates.ladder')
    expect(relatedRatesCartesian.heldBackSkills).toEqual(['mcv4u.related-rates.ladder'])
    for (const id of relatedRatesCartesian.skills) {
      const skill = relatedRatesCartesianSkills.find((s) => s.id === id)
      if (!skill) throw new Error(`missing skill ${id}`)
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (const d of DIFFICULTIES) {
          for (let seed = 1; seed <= 25; seed++) {
            const p = generateWith(id, seed, target ? { difficulty: d, targetMisconception: target } : { difficulty: d })
            const where = `${id} seed=${seed} d=${d} target=${target ?? '-'}`
            expect(['same', 'later'], where).toContain(String(p.meta?.kind))
            expect(Number(p.meta?.head), `${where}: no head start`).toBe(0)
            expect(p.stem, where).not.toMatch(/ladder|head start/i)
          }
        }
      }
    }
  }, 120_000)

  it('ladder: y (or x) and dy/dt follow from y(t) = √(L² − x(t)²); dy/dt is negative', () => {
    forEachProblem('ladder', (p, where) => {
      const m = p.meta ?? {}
      const L = Number(m.L)
      const x0 = Number(m.x0)
      const v = Number(m.v)
      expect(x0 * x0 + Number(m.y2), where).toBe(L * L)
      const y = (t: number) => Math.sqrt(L * L - (x0 + v * t) ** 2)
      const rate = deriv(y, 0)
      expect(close(Number(m.answer), rate), `${where}: ${m.answer} vs ${rate}`).toBe(true)
      expect(Number(m.answer), where).toBeLessThan(0)
      expect(close(num(p.parts[1]), rate), where).toBe(true)
      expect(close(num(p.parts[0]), m.by_height ? x0 : Math.sqrt(Number(m.y2))), `${where}: part (a)`).toBe(true)
      expect(L === 5 && x0 === 2 && close(v, 0.5), `${where}: the handout's ladder`).toBe(false)
      const b = p.parts[1] as ProblemPart
      // the magnitude is the commonest slip; it gets its own feedback
      const r = checkPart(b, { kind: 'numeric', latex: String(-Number(m.answer)) })
      expect(r.misconception?.id, where).toBe('dropped-negative')
    })
  }, 120_000)

  it('ladder: surds appear at difficulty 2 (exact or 2 dp accepted)', () => {
    let surds = 0
    forEachProblem('ladder', (p, where) => {
      if (p.difficulty !== 2) return
      const b = p.parts[1] as ProblemPart
      if (b.answer.kind !== 'numeric') throw new Error(where)
      if (b.answer.latex.includes('\\sqrt')) surds++
      expect(checkPart(b, { kind: 'numeric', latex: b.answer.latex }).correct, where).toBe(true)
      expect(checkPart(b, { kind: 'numeric', latex: b.answer.value.toFixed(2) }).correct, where).toBe(true)
    })
    expect(surds).toBeGreaterThan(SEEDS / 2)
  }, 120_000)

  it('cars-mistake: the shown answer is wrong and recognised in part (b); "no mistake" maps to the error', () => {
    forEachProblem('cars-mistake', (p, where) => {
      const m = p.meta ?? {}
      const [a, b] = p.parts as [ProblemPart, ProblemPart]
      if (a.answer.kind !== 'choice') throw new Error(where)
      expect(a.answer.choices.find((c) => /no mistake/i.test(c.label))?.misconceptionId, where).toBe(m.error)
      expect(Math.abs(Number(m.shown_answer) - num(b)), `${where}: shown answer is wrong`).toBeGreaterThan(0.02)
      const r = checkPart(b, { kind: 'numeric', latex: String(m.shown_answer) })
      expect(r.correct, where).toBe(false)
      // ignoring the later start ends on the same rate as Pythagoras on the speeds
      expect(r.misconception?.id, where).toBe(m.error === 'same-time' ? 'pythagoras-on-rates' : m.error)
    })
  }, 120_000)

  it('two cars on a phone: a and b, and the givens and the unknown, never share one display line', () => {
    // side by side ("a = … \qquad b = …", "Given: … \qquad Find: …") they ran off a phone screen
    for (const suffix of ['two-cars', 'cars-mistake']) {
      forEachProblem(suffix, (p, where) => {
        const m = p.meta ?? {}
        const work = [...p.stem.matchAll(/\$\$([\s\S]+?)\$\$/g)].map((x) => x[1] as string)
        const displays = [...work, ...p.parts.flatMap((q) => q.steps.flatMap((s) => (s.math ? [s.math] : [])))]
        for (const d of displays) {
          expect(d, where).not.toMatch(/\\qquad/)
          expect(/(^|[^a-z])a = /.test(d) && /(^|[^a-z])b = /.test(d), `${where}: ${d}`).toBe(false)
        }
        const steps = p.parts.find((q) => q.steps[0]?.text.startsWith('Underline the givens'))?.steps ?? []
        // the student's work shows a and b, each on its own line
        if (suffix === 'cars-mistake') expect(work.filter((l) => /^(a|b) = /.test(l)).length, where).toBe(2)
        // the worked solution: the givens in the first step's words, the unknown on its own line
        expect(steps[0]?.text, where).toContain(`$\\frac{da}{dt} = ${String(m.vA)}\\text{ km/h}$`)
        expect(steps[0]?.math, where).toBe('\\text{Find: } \\frac{dc}{dt}')
        // rate × time: a on one line, then b on the next, after the words about its time
        const aStep = steps.findIndex((s) => /^a = /.test(s.math ?? ''))
        expect(aStep, where).toBeGreaterThan(0)
        expect(steps[aStep + 1]?.math ?? '', where).toMatch(/^b = /)
        if (Number(m.delay) > 0) expect(steps[aStep + 1]?.text, where).toMatch(/^(Car|Ship|Cyclist) B left .* later, so it has only travelled for /)
      })
    }
  }, 120_000)

  it('every part ends on a ∴ line', () => {
    for (const skill of relatedRatesCartesianSkills) {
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
