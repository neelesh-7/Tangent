/**
 * Lesson-specific checks for the product-rule skills (the generic contract lives in
 * src/engine/skills.contract.test.ts):
 *  - problem.meta (SymPy syntax, also valid JS) evaluates to the same function as each part's
 *    answer, the engine checker accepts it, and it agrees with a numerical derivative of f·g;
 *  - multi-part problems are consistent (f′, g′ → f′g + fg′);
 *  - error-analysis and expand-collect items show genuinely wrong work and distractors;
 *  - his board examples and the handout's products are never asked;
 *  - every part ends on a ∴ line; the practice is about 20 minutes; there is no lesson quiz.
 */
import { describe, expect, it } from 'vitest'
import { checkPart } from '../../../engine/api'
import { generateWith } from '../../../engine/generate'
import { compileExpression } from '../../../engine/parse'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { productRule as lesson } from '../lessons/product-rule'
import { productRuleSkills } from './product-rule'

const SEEDS = 150
const DIFFICULTIES: Difficulty[] = [1, 2, 3]
const ANY_POINTS = [-2.7, -1.9, -1.15, -0.6, 0.35, 0.8, 1.45, 2.45]
const POS_POINTS = [0.6, 0.9, 1.3, 1.7, 2.2, 2.8]

type Fn = (x: number) => number

const fnCache = new Map<string, Fn>()
/** SymPy syntax ("(7/2)*x**(5/2) - 2") is valid JS; build a function of x. */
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

/** SymPy syntax → LaTeX a student could type ("x**(5/2)" → "x^{5/2}", "*" → "\cdot"). */
const toLatex = (expr: string): string =>
  expr
    .replace(/\*\*\(([^()]*)\)/g, '^{$1}')
    .replace(/\*\*(\d+)/g, '^{$1}')
    .replace(/\*/g, () => ' \\cdot ')

const close = (a: number, b: number, tol = 1e-7): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

const pointsFor = (p: Problem): number[] => (String(p.meta?.f ?? '').includes('**(-') || String(p.meta?.f ?? '').includes('/2)') || String(p.meta?.g ?? '').includes('**(-') ? POS_POINTS : ANY_POINTS)

function sameFn(f: Fn, g: Fn, pts: number[], where: string): void {
  const usable = pts.filter((x) => Number.isFinite(f(x)) && Number.isFinite(g(x)))
  expect(usable.length, `${where}: usable sample points`).toBeGreaterThanOrEqual(4)
  for (const x of usable) expect(close(f(x), g(x)), `${where}: at x = ${x}: ${f(x)} vs ${g(x)}`).toBe(true)
}

function differentFn(f: Fn, g: Fn, pts: number[], where: string): void {
  expect(
    pts.some((x) => Number.isFinite(f(x)) && Number.isFinite(g(x)) && !close(f(x), g(x), 1e-6)),
    `${where}: should differ`,
  ).toBe(true)
}

/** Central-difference derivative (independent of the generator's algebra). */
const numericDerivative = (h: Fn): Fn => (x) => (h(x + 1e-5) - h(x - 1e-5)) / 2e-5

function derivativeMatches(answer: Fn, of: Fn, pts: number[], where: string): void {
  const d = numericDerivative(of)
  for (const x of pts) expect(close(answer(x), d(x), 2e-4), `${where}: derivative at ${x}: ${answer(x)} vs numeric ${d(x)}`).toBe(true)
}

/** The engine accepts the meta expression for this part, and the part's own LaTeX is the same function. */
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
  const s = productRuleSkills.find((k) => k.id === `mcv4u.product-rule.${suffix}`)
  if (!s) throw new Error(`missing skill ${suffix}`)
  return s
}

function forEachProblem(suffix: string, body: (p: Problem, where: string) => void): void {
  const skill = skillById(suffix)
  for (const d of DIFFICULTIES) {
    for (let seed = 1; seed <= SEEDS; seed++) body(generateWith(skill.id, seed, { difficulty: d }), `${skill.id} seed=${seed} d=${d}`)
  }
}

const productFn = (p: Problem): Fn => {
  const f = fn(p.meta?.f)
  const g = fn(p.meta?.g)
  return (x) => f(x) * g(x)
}

describe('product-rule skills: meta agrees with the answers', () => {
  it("step-by-step: f′, g′ and the derivative are consistent and match the checker", () => {
    forEachProblem('step-by-step', (p, where) => {
      const m = p.meta ?? {}
      const pts = pointsFor(p)
      expect(p.parts.map((q) => q.id)).toEqual(['a', 'b', 'c'])
      checkerAccepts(part(p, 'a'), String(m.part_a), pts, where)
      checkerAccepts(part(p, 'b'), String(m.part_b), pts, where)
      checkerAccepts(part(p, 'c'), String(m.part_c), pts, where)
      derivativeMatches(fn(m.part_a), fn(m.f), pts, `${where} f'`)
      derivativeMatches(fn(m.part_b), fn(m.g), pts, `${where} g'`)
      const [f, g, fa, gb] = [fn(m.f), fn(m.g), fn(m.part_a), fn(m.part_b)]
      sameFn(fn(m.part_c), (x) => fa(x) * g(x) + f(x) * gb(x), pts, `${where} f'g + fg'`)
      derivativeMatches(fn(m.answer), productFn(p), pts, where)
    })
  }, 120_000)

  it('differentiate: the answer is the derivative, the stem uses the handout wording', () => {
    const wordings = new Set<string>()
    forEachProblem('differentiate', (p, where) => {
      const m = p.meta ?? {}
      const pts = pointsFor(p)
      checkerAccepts(part(p, 'a'), String(m.answer), pts, where)
      derivativeMatches(fn(m.answer), productFn(p), pts, where)
      const kind = p.stem.startsWith("Determine $y'$ given $y = ") ? 'y' : p.stem.startsWith('Differentiate $') ? 'differentiate' : 'other'
      expect(kind, `${where}: ${p.stem}`).not.toBe('other')
      wordings.add(kind)
      if (String(m.f).includes('**(-')) expect(p.stem, where).toMatch(/Do not expand before differentiating/)
    })
    expect([...wordings].sort()).toEqual(['differentiate', 'y'])
  }, 120_000)

  it('root: f is rewritten with x^(1/2); f′ and the derivative match the checker', () => {
    forEachProblem('root', (p, where) => {
      const m = p.meta ?? {}
      expect(String(m.f), where).toMatch(/\*\*\(1\/2\)/)
      expect(p.stem, where).toMatch(/\\sqrt\{x\}/)
      checkerAccepts(part(p, 'a'), String(m.part_a), POS_POINTS, where)
      checkerAccepts(part(p, 'b'), String(m.part_b), POS_POINTS, where)
      derivativeMatches(fn(m.part_a), fn(m.f), POS_POINTS, `${where} f'`)
      derivativeMatches(fn(m.answer), productFn(p), POS_POINTS, where)
    })
  }, 120_000)

  it('every part ends on a ∴ line', () => {
    for (const skill of productRuleSkills) {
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

  it('error-analysis: the shown answer is wrong and recognised; the fix is right', () => {
    forEachProblem('error-analysis', (p, where) => {
      const m = p.meta ?? {}
      const pts = pointsFor(p)
      derivativeMatches(fn(m.answer), productFn(p), pts, where)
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

  it('expand-collect: the correct choice is the derivative; every distractor is a real slip', () => {
    forEachProblem('expand-collect', (p, where) => {
      const m = p.meta ?? {}
      const pts = pointsFor(p)
      const answer = fn(m.answer)
      derivativeMatches(answer, productFn(p), pts, where)
      sameFn(fn(m.start_line), answer, pts, `${where} start line`)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      for (const c of a.choices) {
        const body = /^\$([^$]+)\$$/.exec(c.label.trim())?.[1]
        if (!body) throw new Error(`${where}: choice ${c.id} is not maths`)
        const r = compileExpression(body, ['x'])
        if (!r.ok) throw new Error(`${where}: choice does not compile: ${c.label}`)
        const f: Fn = (x) => r.value.evaluate({ x })
        if (c.correct) sameFn(f, answer, pts, `${where} correct choice`)
        else {
          differentFn(f, answer, pts, `${where} choice ${c.id}`)
          const key = `wrong_${(c.misconceptionId ?? '').replace(/-/g, '_')}`
          expect(m[key], `${where}: meta ${key}`).toBeDefined()
          sameFn(f, fn(m[key]), pts, `${where} ${key}`)
        }
      }
    })
  }, 120_000)
})

describe('product-rule skills: nice instances', () => {
  /** His two board examples and the class's own products (Day 5 handout, the Unit 1 tests). */
  const NEVER: [string, Fn][] = [
    ['(x² + 1)(3x³ − x)', (x) => (x ** 2 + 1) * (3 * x ** 3 - x)],
    ['(√x + 2)(x³ − x)', (x) => (Math.sqrt(x) + 2) * (x ** 3 - x)],
    ['(x² + 2)(x + 5)', (x) => (x ** 2 + 2) * (x + 5)],
    ['(x² − 3x)(x⁵ + 3)', (x) => (x ** 2 - 3 * x) * (x ** 5 + 3)],
    ['(√x + 1)(3x² − 5x)', (x) => (Math.sqrt(x) + 1) * (3 * x ** 2 - 5 * x)],
    ['(x³ − 5x + 2)(3x² − 2x)', (x) => (x ** 3 - 5 * x + 2) * (3 * x ** 2 - 2 * x)],
    ['(x⁻¹ − 2x)(3x⁻³ + 10)', (x) => (1 / x - 2 * x) * (3 / x ** 3 + 10)],
    ['(x³ − 2x)(x⁻⁴ + x⁻²)', (x) => (x ** 3 - 2 * x) * (x ** -4 + x ** -2)],
  ]

  it("neither his examples nor a handout's product is ever asked, and no bracket has a common factor", () => {
    for (const skill of productRuleSkills) {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= SEEDS; seed++) {
          const p = generateWith(skill.id, seed, { difficulty: d })
          const where = `${skill.id} seed=${seed} d=${d}`
          const h = productFn(p)
          for (const [name, original] of NEVER) {
            const same = POS_POINTS.every((x) => close(h(x), original(x)) || close(h(x), -original(x)))
            expect(same, `${where}: ${name}`).toBe(false)
          }
          // "(2x + 2)" style brackets never appear
          expect(p.stem.split('\n')[0], where).not.toMatch(/\((2x \+ 2|2x - 2|3x \+ 3|3x - 3)\)/)
        }
      }
    }
  }, 120_000)

  it("the solution always multiplies every term (his Example 1 slip is only ever a wrong answer)", () => {
    forEachProblem('differentiate', (p, where) => {
      const a = part(p, 'a')
      expect(a.misconceptions.some((m) => m.id === 'partial-expansion'), where).toBe(true)
    })
  }, 120_000)
})

describe('product-rule lesson', () => {
  const skillIds = new Set(productRuleSkills.map((s) => s.id))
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
    for (const skill of productRuleSkills) {
      for (const d of DIFFICULTIES) {
        const probs = [1, 2, 3, 4, 5].map((seed) => generateWith(skill.id, seed, { difficulty: d }))
        expect(new Set(probs.map((p) => `${p.category}|${p.marks}`)).size, `${skill.id} d=${d}`).toBe(1)
        const p = probs[0] as Problem
        expect(['KU', 'APP', 'TH', 'COM'], skill.id).toContain(p.category)
        expect(p.marks ?? 0, skill.id).toBeGreaterThanOrEqual(1)
      }
    }
  }, 120_000)

  it('callouts are ordered, short and inside the video; the board error is corrected', () => {
    const v = lesson.video
    const callouts = v?.callouts ?? []
    let last = -1
    for (const c of callouts) {
      expect(c.t).toBeGreaterThanOrEqual(last)
      expect(c.until).toBeGreaterThan(c.t)
      expect(c.until).toBeLessThanOrEqual(v?.durationSec ?? 0)
      expect(c.until - c.t).toBeLessThanOrEqual(14)
      expect(c.text.split('\n').length).toBeLessThanOrEqual(2)
      last = c.until
    }
    expect(callouts.some((c) => c.kind === 'correction' && c.text.includes('15x^{4} + 6x^{2} - 1'))).toBe(true)
    const chapters = v?.chapters ?? []
    for (let i = 1; i < chapters.length; i++) expect((chapters[i] as { t: number }).t).toBeGreaterThan((chapters[i - 1] as { t: number }).t)
  })

  it('every rewatch link points inside the video', () => {
    for (const skill of productRuleSkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        const p = generateWith(skill.id, 3, target ? { difficulty: 2, targetMisconception: target } : { difficulty: 2 })
        expect(p.video?.lessonId).toBe(lesson.id)
        expect(p.video?.t ?? -1).toBeGreaterThanOrEqual(0)
        expect(p.video?.t ?? Infinity).toBeLessThan(lesson.video?.durationSec ?? 0)
      }
    }
  }, 120_000)
})
