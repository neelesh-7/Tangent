/**
 * Lesson-specific checks for the higher-order-derivative skills (the generic contract lives in
 * src/engine/skills.contract.test.ts):
 *  - problem.meta (SymPy syntax, also valid JS) is the function and each part's answer, and each
 *    part is the derivative of the line before it (checked against a numerical derivative);
 *  - the engine checker accepts every meta answer as a student response;
 *  - y″(a) really is the second derivative at a; error-analysis items show genuinely wrong work;
 *  - his board examples and the handouts' functions are never asked;
 *  - every part ends on a ∴ line; the practice has the intended length; callouts and rewatch
 *    links sit inside the video.
 */
import { describe, expect, it } from 'vitest'
import { checkPart } from '../../../engine/api'
import { generateWith } from '../../../engine/generate'
import { compileExpression } from '../../../engine/parse'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { higherOrderDerivatives as lesson } from '../lessons/higher-order-derivatives'
import { higherOrderSkills, HIGHER_ORDER_SKILL_IDS as S } from './higher-order-derivatives'

const SEEDS = 150
const DIFFICULTIES: Difficulty[] = [1, 2, 3]
const POINTS = [0.62, 0.91, 1.33, 1.71, 2.18, 2.74]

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

const close = (a: number, b: number, tol = 1e-7): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
const derivativeOf = (f: Fn): Fn => (x) => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5

function isDerivative(df: Fn, f: Fn, where: string): void {
  for (const x of POINTS) expect(close(df(x), derivativeOf(f)(x), 2e-5), `${where}: at ${x}: ${df(x)} vs ${derivativeOf(f)(x)}`).toBe(true)
}

function sameFn(f: Fn, g: Fn, where: string): void {
  for (const x of POINTS) expect(close(f(x), g(x)), `${where}: at ${x}: ${f(x)} vs ${g(x)}`).toBe(true)
}

/** SymPy syntax → LaTeX a student could type. */
const toLatex = (expr: string): string => expr.replace(/\*\*\(([^()]*)\)/g, '^{$1}').replace(/\*\*(\d+)/g, '^{$1}').replace(/\*/g, ' \\cdot ')

function checkerAccepts(part: ProblemPart, expr: string, where: string): void {
  const a = part.answer
  if (a.kind === 'expression') {
    const r = checkPart(part, { kind: 'expression', latex: toLatex(expr) })
    expect(r.correct, `${where}: checker should accept meta ${expr} for part ${part.id}`).toBe(true)
    const compiled = compileExpression(a.latex, a.vars)
    expect(compiled.ok, `${where}: answer LaTeX compiles`).toBe(true)
    if (compiled.ok) sameFn(fn(expr), (x) => compiled.value.evaluate({ x }), `${where} part ${part.id} vs meta`)
  } else if (a.kind === 'numeric') {
    expect(close(fn(expr)(0), a.value, 1e-12), `${where}: meta ${expr} vs ${a.value}`).toBe(true)
    expect(checkPart(part, { kind: 'numeric', latex: expr.replace(/\s/g, '') }).correct, `${where}: checker accepts ${expr}`).toBe(true)
  } else throw new Error(`${where}: unexpected answer kind ${a.kind}`)
}

const part = (p: Problem, id: string): ProblemPart => {
  const found = p.parts.find((q) => q.id === id)
  if (!found) throw new Error(`no part ${id}`)
  return found
}

function forEachProblem(skillId: string, body: (p: Problem, where: string) => void, seeds = SEEDS): void {
  for (const d of DIFFICULTIES) {
    for (let seed = 1; seed <= seeds; seed++) body(generateWith(skillId, seed, { difficulty: d }), `${skillId} seed=${seed} d=${d}`)
  }
}

describe('higher-order derivative skills: meta agrees with the answers', () => {
  it('second derivative: (a) is f′, (b) is f″, both accepted by the checker', () => {
    forEachProblem(S.secondDerivative, (p, where) => {
      const m = p.meta ?? {}
      expect(p.parts.map((q) => q.id)).toEqual(['a', 'b'])
      isDerivative(fn(m.part_a), fn(m.f), `${where} f'`)
      isDerivative(fn(m.part_b), fn(m.part_a), `${where} f''`)
      expect(m.answer).toBe(m.part_b)
      checkerAccepts(part(p, 'a'), String(m.part_a), where)
      checkerAccepts(part(p, 'b'), String(m.part_b), where)
    })
  }, 120_000)

  it('third derivative: (a) f′, (b) f″, (c) f‴, each the derivative of the line before', () => {
    forEachProblem(S.thirdDerivative, (p, where) => {
      const m = p.meta ?? {}
      expect(p.parts.map((q) => q.id)).toEqual(['a', 'b', 'c'])
      isDerivative(fn(m.part_a), fn(m.f), `${where} f'`)
      isDerivative(fn(m.part_b), fn(m.part_a), `${where} f''`)
      isDerivative(fn(m.part_c), fn(m.part_b), `${where} f'''`)
      for (const id of ['a', 'b', 'c']) checkerAccepts(part(p, id), String(m[`part_${id}`]), where)
    })
  }, 120_000)

  it("quotient twice: (a) is y′ and (b) is y″ of the quotient", () => {
    forEachProblem(S.quotientTwice, (p, where) => {
      const m = p.meta ?? {}
      isDerivative(fn(m.part_a), fn(m.y), `${where} y'`)
      isDerivative(fn(m.part_b), fn(m.part_a), `${where} y''`)
      checkerAccepts(part(p, 'a'), String(m.part_a), where)
      checkerAccepts(part(p, 'b'), String(m.part_b), where)
      // the stem is the handout's "Find y″ for y = …"
      expect(p.stem, where).toMatch(/^Find \$y''\$ for \$y = /)
    })
  }, 120_000)

  it('value at a point: the answer is the second derivative at a, found after differentiating', () => {
    forEachProblem(S.valueAtPoint, (p, where) => {
      const m = p.meta ?? {}
      const a = Number(m.a)
      const f = fn(m.f ?? m.y)
      const second = fn(m.second)
      // the meta second derivative is right (checked away from a, where roots allow)
      isDerivative(second, derivativeOf(f), `${where} second`)
      expect(close(second(a), fn(m.value)(0), 1e-9), `${where}: value = f''(a)`).toBe(true)
      checkerAccepts(part(p, 'a'), String(m.value), where)
      const maths = part(p, 'a').steps.map((s) => s.math ?? '')
      expect(maths[maths.length - 1] ?? '', where).toMatch(/^\\therefore (f|y)''\(-?\d+\) = /)
      // substituting before differentiating gives 0, which is never the answer
      expect(close(fn(m.value)(0), 0), `${where}: value is 0`).toBe(false)
    })
  }, 120_000)

  it('notation: the correct Leibniz line is the second derivative, and f^(n) matches the dashes', () => {
    forEachProblem(S.notation, (p, where) => {
      const m = p.meta ?? {}
      isDerivative(fn(m.second), fn(m.first), `${where} second`)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      const right = a.choices.find((c) => c.correct)?.label ?? ''
      expect(right, where).toMatch(/^\$\\frac\{d\^\{2\}y\}\{dx\^\{2\}\} = /)
      const body = /= (.+)\$$/.exec(right)?.[1] ?? ''
      const r = compileExpression(body, ['x'])
      expect(r.ok, where).toBe(true)
      if (r.ok) sameFn(fn(m.second), (x) => r.value.evaluate({ x }), `${where} correct choice`)
      const b = part(p, 'b').answer
      if (b.kind !== 'choice') throw new Error('part b must be a choice')
      expect(b.choices.find((c) => c.correct)?.label, where).toBe(`$f^{(${m.order})}(x)$`)
    })
  }, 120_000)

  it('error analysis: the shown second derivative is wrong, and it is recognised in part (b)', () => {
    forEachProblem(S.errorAnalysis, (p, where) => {
      const m = p.meta ?? {}
      isDerivative(fn(m.first), fn(m.f), `${where} first`)
      isDerivative(fn(m.answer), fn(m.first), `${where} answer`)
      checkerAccepts(part(p, 'b'), String(m.part_b), where)
      const wrong = fn(m.shown_wrong)
      expect(POINTS.some((x) => !close(wrong(x), fn(m.answer)(x), 1e-6)), `${where}: shown answer should be wrong`).toBe(true)
      const r = checkPart(part(p, 'b'), { kind: 'expression', latex: toLatex(String(m.shown_wrong)) })
      expect(r.correct, where).toBe(false)
      expect(r.misconception?.id, `${where}: shown error recognised`).toBe(m.error)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      expect(a.choices.find((c) => /no mistake/i.test(c.label))?.misconceptionId).toBe(m.error)
    })
  }, 120_000)
})

describe('higher-order derivative skills: never his examples or the handouts', () => {
  const BANNED: [string, Fn][] = [
    ['6x⁷ (Example 1)', (x) => 6 * x ** 7],
    ['3√x (Example 2)', (x) => 3 * Math.sqrt(x)],
    ['(x² + 1)/x (Example 3)', (x) => (x ** 2 + 1) / x],
    ['x⁷ (Day 1)', (x) => x ** 7],
    ['3x² − 5√x (Day 1)', (x) => 3 * x ** 2 - 5 * Math.sqrt(x)],
    ['(5x − 3)/(2x) (Day 1)', (x) => (5 * x - 3) / (2 * x)],
    ['2x⁵ − 3x⁴ + 6 (Day 1)', (x) => 2 * x ** 5 - 3 * x ** 4 + 6],
    ['3x⁵ − 2x⁴ + 4x (Day 1b)', (x) => 3 * x ** 5 - 2 * x ** 4 + 4 * x],
    ['3x⁴ + 2/x³ + 16√x (Set 3)', (x) => 3 * x ** 4 + 2 / x ** 3 + 16 * Math.sqrt(x)],
  ]
  it('no generated function is one of them (or its negative)', () => {
    for (const skill of higherOrderSkills) {
      forEachProblem(
        skill.id,
        (p, where) => {
          const m = p.meta ?? {}
          const f = fn(m.f ?? m.y)
          for (const [name, g] of BANNED) {
            expect(POINTS.every((x) => close(f(x), g(x))), `${where}: ${name}`).toBe(false)
            expect(POINTS.every((x) => close(f(x), -g(x))), `${where}: −(${name})`).toBe(false)
          }
        },
        80,
      )
    }
  }, 120_000)

  it('every part ends on a ∴ line', () => {
    for (const skill of higherOrderSkills) {
      forEachProblem(
        skill.id,
        (p, where) => {
          for (const q of p.parts) {
            const last = q.steps[q.steps.length - 1]
            expect(last?.math ?? last?.text ?? '', `${where} part ${q.id}`).toMatch(/^\$?\\therefore/)
          }
        },
        40,
      )
    }
  }, 120_000)
})

describe('higher-order derivatives lesson', () => {
  const skillIds = new Set(higherOrderSkills.map((s) => s.id))
  const est = (skillId: string, d: Difficulty) => generateWith(skillId, 1, { difficulty: d }).estSeconds

  it('lists every skill, and the practice uses only its own', () => {
    expect(new Set([...lesson.skills, ...(lesson.heldBackSkills ?? [])])).toEqual(skillIds)
    for (const it of lesson.practice?.items ?? []) expect(skillIds.has(it.skillId), it.skillId).toBe(true)
  })

  it('practice is about 20 minutes, uses every skill and reaches difficulty 3', () => {
    const slots = (lesson.practice?.items ?? []).flatMap((it) => Array.from({ length: it.count }, () => ({ skillId: it.skillId, d: it.difficulty ?? 2 })))
    const minutes = slots.reduce((s, x) => s + est(x.skillId, x.d as Difficulty), 0) / 60
    expect(minutes).toBeGreaterThanOrEqual(18)
    expect(minutes).toBeLessThanOrEqual(22)
    expect(new Set(slots.map((s) => s.skillId))).toEqual(new Set(lesson.skills))
    expect(slots.some((s) => s.d === 3)).toBe(true)
  })

  it('there is no lesson quiz, and every skill has a fixed category and marks per difficulty', () => {
    expect('quiz' in lesson).toBe(false)
    for (const skill of higherOrderSkills) {
      for (const d of DIFFICULTIES) {
        const probs = [1, 2, 3, 4, 5, 6].map((seed) => generateWith(skill.id, seed, { difficulty: d }))
        expect(new Set(probs.map((p) => `${p.category}|${p.marks}`)).size, `${skill.id} d=${d}`).toBe(1)
      }
    }
  })

  it('chapters and callouts are ordered, short and inside the video', () => {
    const v = lesson.video
    const dur = v?.durationSec ?? 0
    const ts = (v?.chapters ?? []).map((c) => c.t)
    expect(ts[0]).toBe(0)
    for (let i = 1; i < ts.length; i++) expect(ts[i] as number).toBeGreaterThan(ts[i - 1] as number)
    expect(ts[ts.length - 1] ?? Infinity).toBeLessThan(dur)
    let last = -1
    for (const c of v?.callouts ?? []) {
      expect(c.t).toBeGreaterThanOrEqual(last)
      expect(c.until).toBeGreaterThan(c.t)
      expect(c.until).toBeLessThanOrEqual(dur)
      expect(c.until - c.t).toBeLessThanOrEqual(14)
      expect(c.text.split('\n').length).toBeLessThanOrEqual(2)
      last = c.until
    }
  })

  it('every rewatch link points inside the video', () => {
    for (const skill of higherOrderSkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        const p = generateWith(skill.id, 3, target ? { difficulty: 2, targetMisconception: target } : { difficulty: 2 })
        expect(p.video?.lessonId).toBe(lesson.id)
        expect(p.video?.t ?? -1).toBeGreaterThanOrEqual(0)
        expect(p.video?.t ?? Infinity).toBeLessThan(lesson.video?.durationSec ?? 0)
      }
    }
  })
})
