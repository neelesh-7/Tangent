/**
 * Lesson-specific checks for the chain-rule skills (the generic contract lives in
 * src/engine/skills.contract.test.ts):
 *  - problem.meta (SymPy syntax, also valid JS) evaluates to each part's answer, the checker
 *    accepts it, and it agrees with a numerical derivative of (inner)^n;
 *  - the f-and-g parts are consistent: f′(g(x)) · g′(x) is the answer;
 *  - rewrite and error-analysis items show genuinely different, recognised wrong work;
 *  - his three board functions and the handout's chain-rule functions are never asked;
 *  - every part ends on a ∴ line; the practice is about 20 minutes; there is no lesson quiz.
 */
import { describe, expect, it } from 'vitest'
import { checkPart } from '../../../engine/api'
import { generateWith } from '../../../engine/generate'
import { compileExpression } from '../../../engine/parse'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { chainRule as lesson } from '../lessons/chain-rule'
import { chainRuleSkills } from './chain-rule'

const SEEDS = 150
const DIFFICULTIES: Difficulty[] = [1, 2, 3]
const ANY_POINTS = [-2.7, -2.2, -1.9, -1.15, -0.6, -0.25, 0.35, 0.8, 1.15, 1.45, 1.9, 2.45]
const POS_POINTS = [0.6, 0.9, 1.1, 1.3, 1.7, 2.2, 2.5, 2.8]

type Fn = (x: number) => number

const fnCache = new Map<string, Fn>()
function fn(expr: string | number | boolean | undefined): Fn {
  if (typeof expr !== 'string' && typeof expr !== 'number') throw new Error(`meta expression missing: ${String(expr)}`)
  const src = String(expr)
  expect(src, 'meta must be SymPy/JS arithmetic in x').toMatch(/^[\dx+\-*/().\s]+$/)
  let f = fnCache.get(src)
  if (!f) {
    f = new Function('x', `return (${src})`) as Fn
    fnCache.set(src, f)
  }
  return f
}

/** SymPy syntax → LaTeX a student could type. */
const toLatex = (expr: string): string =>
  expr
    .replace(/\*\*\(([^()]*)\)/g, '^{$1}')
    .replace(/\*\*(\d+)/g, '^{$1}')
    .replace(/\*/g, () => ' \\cdot ')

const close = (a: number, b: number, tol = 1e-7): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

const isRoot = (p: Problem): boolean => String(p.meta?.n) === '1/2'
/** Sample points away from the poles of the inside function. */
function pointsFor(p: Problem): number[] {
  const inner = fn(p.meta?.inner)
  const innerP = fn(p.meta?.inner_prime)
  return (isRoot(p) ? POS_POINTS : ANY_POINTS).filter((x) => Math.abs(inner(x)) > 0.3 && Math.abs(inner(x + 1e-5)) > 0.3 && Number.isFinite(innerP(x)))
}

function sameFn(f: Fn, g: Fn, pts: number[], where: string): void {
  const usable = pts.filter((x) => Number.isFinite(f(x)) && Number.isFinite(g(x)) && Math.abs(f(x)) < 1e15)
  expect(usable.length, `${where}: usable sample points`).toBeGreaterThanOrEqual(4)
  for (const x of usable) expect(close(f(x), g(x)), `${where}: at x = ${x}: ${f(x)} vs ${g(x)}`).toBe(true)
}

function differentFn(f: Fn, g: Fn, pts: number[], where: string): void {
  expect(
    pts.some((x) => Number.isFinite(f(x)) && Number.isFinite(g(x)) && !close(f(x), g(x), 1e-6)),
    `${where}: should differ`,
  ).toBe(true)
}

const numericDerivative = (h: Fn): Fn => (x) => (h(x + 1e-6) - h(x - 1e-6)) / 2e-6

function derivativeMatches(answer: Fn, of: Fn, pts: number[], where: string): void {
  const d = numericDerivative(of)
  const usable = pts.filter((x) => Number.isFinite(answer(x)) && Math.abs(answer(x)) < 1e15)
  expect(usable.length, `${where}: points`).toBeGreaterThanOrEqual(4)
  for (const x of usable) expect(close(answer(x), d(x), 5e-4), `${where}: derivative at ${x}: ${answer(x)} vs numeric ${d(x)}`).toBe(true)
}

function checkerAccepts(part: ProblemPart, expr: string, pts: number[], where: string): void {
  const a = part.answer
  if (a.kind !== 'expression') throw new Error(`${where}: expected an expression answer`)
  const r = checkPart(part, { kind: 'expression', latex: toLatex(expr) })
  expect(r.correct, `${where}: checker should accept meta ${expr} for part ${part.id}`).toBe(true)
  const compiled = compileExpression(a.latex, a.vars)
  expect(compiled.ok, `${where}: answer LaTeX compiles`).toBe(true)
  if (compiled.ok) sameFn(fn(expr), (x) => compiled.value.evaluate({ x }), pts, `${where} part ${part.id} vs meta`)
}

const part = (p: Problem, id: string): ProblemPart => {
  const found = p.parts.find((q) => q.id === id)
  if (!found) throw new Error(`no part ${id}`)
  return found
}

const skillById = (suffix: string) => {
  const s = chainRuleSkills.find((k) => k.id === `mcv4u.chain-rule.${suffix}`)
  if (!s) throw new Error(`missing skill ${suffix}`)
  return s
}

function forEachProblem(suffix: string, body: (p: Problem, where: string) => void): void {
  const skill = skillById(suffix)
  for (const d of DIFFICULTIES) {
    for (let seed = 1; seed <= SEEDS; seed++) body(generateWith(skill.id, seed, { difficulty: d }), `${skill.id} seed=${seed} d=${d}`)
  }
}

describe('chain-rule skills: meta agrees with the answers', () => {
  it("name-f-and-g: the correct pair is the power outside and the bracket inside; f′(g(x)) matches the checker", () => {
    forEachProblem('name-f-and-g', (p, where) => {
      const m = p.meta ?? {}
      const pts = pointsFor(p)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      const right = a.choices.find((c) => c.correct)?.label ?? ''
      expect(right, where).toMatch(/^\$f\(x\) = x\^\{/)
      checkerAccepts(part(p, 'b'), String(m.f_of_g_prime), pts, where)
      // f'(g(x)) times g'(x) is the derivative of the function
      const fg = fn(m.f_of_g_prime)
      const gp = fn(m.inner_prime)
      derivativeMatches((x) => fg(x) * gp(x), fn(m.function), pts, where)
    })
  }, 120_000)

  it("f-and-g: f′(g(x)), g′(x) and the derivative are consistent and match the checker", () => {
    forEachProblem('f-and-g', (p, where) => {
      const m = p.meta ?? {}
      const pts = pointsFor(p)
      expect(p.parts.map((q) => q.id)).toEqual(['a', 'b', 'c'])
      checkerAccepts(part(p, 'a'), String(m.part_a), pts, where)
      checkerAccepts(part(p, 'b'), String(m.part_b), pts, where)
      checkerAccepts(part(p, 'c'), String(m.part_c), pts, where)
      const [a, b] = [fn(m.part_a), fn(m.part_b)]
      sameFn(fn(m.part_c), (x) => a(x) * b(x), pts, `${where} f'(g(x))·g'(x)`)
      derivativeMatches(fn(m.answer), fn(m.function), pts, where)
      derivativeMatches(fn(m.inner_prime), fn(m.inner), pts, `${where} g'`)
    })
  }, 120_000)

  it('power-case: the answer is the derivative and the checker accepts it', () => {
    const shapes = new Set<string>()
    forEachProblem('power-case', (p, where) => {
      const m = p.meta ?? {}
      const pts = pointsFor(p)
      checkerAccepts(part(p, 'a'), String(m.answer), pts, where)
      derivativeMatches(fn(m.answer), fn(m.function), pts, where)
      shapes.add(isRoot(p) ? 'root' : Number(fn(m.n)(0)) < 0 ? 'fraction' : 'power')
    })
    // the three kinds in the video: a power, a bracket in the denominator, a square root
    expect([...shapes].sort()).toEqual(['fraction', 'power', 'root'])
  }, 120_000)

  it('rewrite: the correct rewrite equals the function; the derivative matches', () => {
    forEachProblem('rewrite', (p, where) => {
      const m = p.meta ?? {}
      const pts = pointsFor(p)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      for (const c of a.choices) {
        const body = /^\$([^$]+)\$$/.exec(c.label.trim())?.[1] ?? ''
        const r = compileExpression(body, ['x'])
        if (!r.ok) throw new Error(`${where}: choice does not compile: ${c.label}`)
        const f: Fn = (x) => r.value.evaluate({ x })
        if (c.correct) sameFn(f, fn(m.function), pts, `${where} rewrite`)
        else differentFn(f, fn(m.function), pts, `${where} choice ${c.id}`)
      }
      checkerAccepts(part(p, 'b'), String(m.part_b), pts, where)
      derivativeMatches(fn(m.answer), fn(m.function), pts, where)
    })
  }, 120_000)

  it('error-analysis: the shown answer is wrong and recognised; the fix is right', () => {
    forEachProblem('error-analysis', (p, where) => {
      const m = p.meta ?? {}
      const pts = pointsFor(p)
      derivativeMatches(fn(m.answer), fn(m.function), pts, where)
      checkerAccepts(part(p, 'b'), String(m.part_b), pts, where)
      differentFn(fn(m.shown_wrong), fn(m.answer), pts, `${where} shown answer`)
      const r = checkPart(part(p, 'b'), { kind: 'expression', latex: toLatex(String(m.shown_wrong)) })
      expect(r.correct, where).toBe(false)
      expect(r.misconception?.id, `${where}: shown error recognised`).toBe(m.error)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      expect(a.choices.find((c) => /no mistake/i.test(c.label))?.misconceptionId).toBe(m.error)
    })
  }, 120_000)

  it('every part ends on a ∴ line', () => {
    for (const skill of chainRuleSkills) {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= 60; seed++) {
          const p = generateWith(skill.id, seed, { difficulty: d })
          for (const q of p.parts) {
            const last = q.steps[q.steps.length - 1]
            expect(last?.math ?? last?.text ?? '', `${skill.id} seed=${seed} d=${d} part ${q.id}`).toMatch(/^\$?\\therefore/)
          }
        }
      }
    }
  }, 120_000)
})

describe('chain-rule skills: nice instances', () => {
  /** His three board functions and the class's handout/test functions of this kind. */
  const NEVER: [string, Fn][] = [
    ['(2x² − 3x)⁵', (x) => (2 * x ** 2 - 3 * x) ** 5],
    ['1/(5x − 2)⁴', (x) => (5 * x - 2) ** -4],
    ['√(x³ + 4x)', (x) => Math.sqrt(x ** 3 + 4 * x)],
    ['(x² + 5)⁸', (x) => (x ** 2 + 5) ** 8],
    ['(5x + 7)⁴', (x) => (5 * x + 7) ** 4],
    ['1/(3x + 1)⁸', (x) => (3 * x + 1) ** -8],
    ['(3x² − 2x)⁷', (x) => (3 * x ** 2 - 2 * x) ** 7],
    ['√(5x² − x + 2)', (x) => Math.sqrt(5 * x ** 2 - x + 2)],
    ['(3x + 1)⁷', (x) => (3 * x + 1) ** 7],
    ['(x² − 5)⁷', (x) => (x ** 2 - 5) ** 7],
    ['(x³ + 2x − 1)⁵', (x) => (x ** 3 + 2 * x - 1) ** 5],
    ['√(3x³ − 7)', (x) => Math.sqrt(3 * x ** 3 - 7)],
    ['(2x³ + 5x² + 7)⁵', (x) => (2 * x ** 3 + 5 * x ** 2 + 7) ** 5],
  ]

  it("neither his board functions nor a handout's function is ever asked; insides have no common factor", () => {
    for (const skill of chainRuleSkills) {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= SEEDS; seed++) {
          const p = generateWith(skill.id, seed, { difficulty: d })
          const where = `${skill.id} seed=${seed} d=${d}`
          const h = fn(p.meta?.function)
          for (const [name, original] of NEVER) {
            const pts = [1.3, 1.7, 2.2, 2.8].filter((x) => Number.isFinite(h(x)) && Number.isFinite(original(x)))
            expect(pts.length > 0 && pts.every((x) => close(h(x), original(x))), `${where}: ${name}`).toBe(false)
          }
          // the question's own inside function (first line of the stem) never has a common factor
          expect(p.stem.split('\n')[0], where).not.toMatch(/\((2x \+ 2|2x - 2|3x \+ 3|3x - 6|2x\^\{2\} \+ 2)\)/)
        }
      }
    }
  }, 120_000)
})

describe('chain-rule lesson', () => {
  const skillIds = new Set(chainRuleSkills.map((s) => s.id))
  const est = (skillId: string, d: Difficulty) => generateWith(skillId, 1, { difficulty: d }).estSeconds
  const slots = (lesson.practice?.items ?? []).flatMap((it) => Array.from({ length: it.count }, () => ({ skillId: it.skillId, d: (it.difficulty ?? 2) as Difficulty })))

  it('lists every skill, and only its own', () => {
    expect(new Set([...lesson.skills, ...(lesson.heldBackSkills ?? [])])).toEqual(skillIds)
    for (const it of lesson.practice?.items ?? []) expect(skillIds.has(it.skillId), it.skillId).toBe(true)
  })

  it('practice is about 20 minutes, uses every skill and reaches difficulty 3', () => {
    const minutes = slots.reduce((s, x) => s + est(x.skillId, x.d), 0) / 60
    expect(minutes).toBeGreaterThanOrEqual(18)
    expect(minutes).toBeLessThanOrEqual(22)
    expect(new Set(slots.map((s) => s.skillId))).toEqual(new Set(lesson.skills))
    expect(slots.some((s) => s.d === 3)).toBe(true)
  }, 120_000)

  it('there is no lesson quiz, and every skill has a fixed category and marks', () => {
    expect('quiz' in lesson).toBe(false)
    for (const skill of chainRuleSkills) {
      for (const d of DIFFICULTIES) {
        const probs = [1, 2, 3, 4, 5].map((seed) => generateWith(skill.id, seed, { difficulty: d }))
        expect(new Set(probs.map((p) => `${p.category}|${p.marks}`)).size, `${skill.id} d=${d}`).toBe(1)
        const p = probs[0] as Problem
        expect(['KU', 'APP', 'TH', 'COM'], skill.id).toContain(p.category)
        expect(p.marks ?? 0, skill.id).toBeGreaterThanOrEqual(1)
      }
    }
  }, 120_000)

  it('callouts are ordered, short and inside the video', () => {
    const v = lesson.video
    const callouts = v?.callouts ?? []
    expect(callouts.length).toBeGreaterThan(0)
    let last = -1
    for (const c of callouts) {
      expect(c.t).toBeGreaterThanOrEqual(last)
      expect(c.until).toBeGreaterThan(c.t)
      expect(c.until).toBeLessThanOrEqual(v?.durationSec ?? 0)
      expect(c.until - c.t).toBeLessThanOrEqual(14)
      expect(c.text.split('\n').length).toBeLessThanOrEqual(2)
      last = c.until
    }
  })

  it('every rewatch link points inside the video', () => {
    for (const skill of chainRuleSkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        const p = generateWith(skill.id, 3, target ? { difficulty: 2, targetMisconception: target } : { difficulty: 2 })
        expect(p.video?.lessonId).toBe(lesson.id)
        expect(p.video?.t ?? -1).toBeGreaterThanOrEqual(0)
        expect(p.video?.t ?? Infinity).toBeLessThan(lesson.video?.durationSec ?? 0)
      }
    }
  }, 120_000)
})
