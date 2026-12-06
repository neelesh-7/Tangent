/**
 * Lesson-specific checks for the implicit-differentiation skills (the generic contract lives in
 * src/engine/skills.contract.test.ts):
 *  - problem.meta (SymPy syntax, also valid JS) is the equation, and dy/dx agrees with the
 *    implicit derivative −F_x/F_y of F = lhs − rhs, computed numerically and independently;
 *  - the engine checker accepts the meta dy/dx as a student response;
 *  - the point is on the curve, the slope is dy/dx there, and the tangent passes through the
 *    point with that slope in standard form (A > 0, whole numbers with no common factor);
 *  - error-analysis items show genuinely wrong work, recognised as the shown mistake;
 *  - his three board examples and the handouts' equations are never asked;
 *  - every part ends on a ∴ line; the practice has the intended length; callouts sit inside the video.
 */
import { describe, expect, it } from 'vitest'
import { answerToLatex, checkPart } from '../../../engine/api'
import { specToLatex } from '../../../engine/check'
import { generateWith } from '../../../engine/generate'
import { gcd } from '../../../engine/fmt'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { implicitDifferentiation as lesson } from '../lessons/implicit-differentiation'
import { implicitSkills, IMPLICIT_SKILL_IDS as S } from './implicit-differentiation'

const SEEDS = 150
const DIFFICULTIES: Difficulty[] = [1, 2, 3]
const POINTS: [number, number][] = [
  [0.74, 1.31],
  [1.18, 0.87],
  [1.66, 2.29],
  [2.41, 1.07],
  [0.93, 2.62],
]

type Fn2 = (x: number, y: number) => number
const cache = new Map<string, Fn2>()
function fn(expr: string | number | boolean | undefined): Fn2 {
  if (typeof expr !== 'string' && typeof expr !== 'number') throw new Error(`meta expression missing: ${String(expr)}`)
  const src = String(expr)
  expect(src, 'meta must be SymPy/JS arithmetic in x and y').toMatch(/^[\dxy+\-*/().\s]+$/)
  let f = cache.get(src)
  if (!f) {
    f = new Function('x', 'y', `return (${src})`) as Fn2
    cache.set(src, f)
  }
  return f
}

const close = (a: number, b: number, tol = 1e-7): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

/** −F_x/F_y for F = lhs − rhs, by central differences (independent of the generator's algebra). */
function implicitSlope(lhs: Fn2, rhs: Fn2): Fn2 {
  const F: Fn2 = (x, y) => lhs(x, y) - rhs(x, y)
  const h = 1e-6
  return (x, y) => -((F(x + h, y) - F(x - h, y)) / (2 * h)) / ((F(x, y + h) - F(x, y - h)) / (2 * h))
}

function sameFn(f: Fn2, g: Fn2, where: string, tol = 1e-7): void {
  for (const [x, y] of POINTS) expect(close(f(x, y), g(x, y), tol), `${where}: at (${x}, ${y}): ${f(x, y)} vs ${g(x, y)}`).toBe(true)
}

/** SymPy syntax → LaTeX a student could type. */
const toLatex = (expr: string): string => expr.replace(/\*\*\(([^()]*)\)/g, '^{$1}').replace(/\*/g, ' \\cdot ')

function acceptsDy(part: ProblemPart, expr: string, where: string): void {
  const r = checkPart(part, { kind: 'expression', latex: toLatex(expr) })
  expect(r.correct, `${where}: checker should accept ${expr} for part ${part.id}`).toBe(true)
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

/** The meta dy/dx and the final answer are the implicit derivative of the equation. */
function dyIsRight(p: Problem, where: string, answerKey = 'answer'): void {
  const m = p.meta ?? {}
  const slope = implicitSlope(fn(m.lhs), fn(m.rhs))
  sameFn(fn(m.dydx), slope, `${where} dydx`, 1e-5)
  sameFn(fn(m[answerKey]), slope, `${where} ${answerKey}`, 1e-5)
}

describe('implicit skills: dy/dx is the implicit derivative, and the checker accepts it', () => {
  for (const id of [S.sumOfPowers, S.rootsAndFractions, S.products]) {
    it(`${id}: one part, dy/dx in x and y, in Leibniz layout`, () => {
      forEachProblem(id, (p, where) => {
        expect(p.parts.map((q) => q.id)).toEqual(['a'])
        dyIsRight(p, where)
        acceptsDy(part(p, 'a'), String(p.meta?.answer), where)
        const maths = part(p, 'a').steps.map((s) => s.math ?? '')
        // the first line applies d/dx to every term, the last is ∴ dy/dx = …
        expect(maths[0], where).toMatch(/\\frac\{d\(/)
        expect(maths[maths.length - 1], where).toMatch(/^\\therefore \\frac\{dy\}\{dx\} = /)
        // every y-term gets the chain step: d(·)/dy · dy/dx, or d(y…)/dx inside a product
        expect(maths[1], where).toMatch(/\\frac\{d\(y[^)]*\)\}\{d[xy]\}/)
      })
    }, 120_000)
  }

  it('slope at a point: the point is on the curve and the slope is dy/dx there', () => {
    forEachProblem(S.slopeAtPoint, (p, where) => {
      const m = p.meta ?? {}
      const a = Number(m.a)
      const b = Number(m.b)
      expect(close(fn(m.lhs)(a, b), fn(m.rhs)(a, b), 1e-12), `${where}: (${a}, ${b}) is on the curve`).toBe(true)
      dyIsRight(p, where, 'part_a')
      const value = fn(m.slope)(0, 0)
      expect(close(value, implicitSlope(fn(m.lhs), fn(m.rhs))(a, b), 1e-5), `${where}: slope`).toBe(true)
      acceptsDy(part(p, 'a'), String(m.part_a), where)
      const b2 = part(p, 'b')
      expect(b2.answer.kind === 'numeric' && close(b2.answer.value, value, 1e-12), where).toBe(true)
      expect(checkPart(b2, { kind: 'numeric', latex: String(m.slope) }).correct, where).toBe(true)
    })
  }, 120_000)

  it('tangent line: through the point with the slope, in standard form with A > 0 and no common factor', () => {
    forEachProblem(S.tangentLine, (p, where) => {
      const m = p.meta ?? {}
      const a = Number(m.a)
      const b = Number(m.b)
      expect(close(fn(m.lhs)(a, b), fn(m.rhs)(a, b), 1e-12), `${where}: on the curve`).toBe(true)
      const slope = fn(m.slope)(0, 0)
      expect(close(slope, implicitSlope(fn(m.lhs), fn(m.rhs))(a, b), 1e-5), `${where}: slope`).toBe(true)
      const line = fn(m.part_b)
      expect(close(line(a, 0), b, 1e-9), `${where}: line through the point`).toBe(true)
      expect(close(line(a + 1, 0) - line(a, 0), slope, 1e-9), `${where}: line slope`).toBe(true)
      const [A, B, C] = [Number(m.A), Number(m.B), Number(m.C)]
      expect(A, where).toBeGreaterThan(0)
      expect(gcd(gcd(A, B), C), where).toBe(1)
      expect(A * a + B * b + C, `${where}: Ax + By + C = 0 at the point`).toBe(0)
      expect(close(-A / B, slope, 1e-12), `${where}: −A/B is the slope`).toBe(true)
      // the checker takes the standard form as typed, and the slope-intercept form
      const sf = `${A}x ${B < 0 ? '-' : '+'} ${Math.abs(B)}y ${C < 0 ? '-' : '+'} ${Math.abs(C)} = 0`
      expect(checkPart(part(p, 'b'), { kind: 'expression', latex: sf }).correct, `${where}: ${sf}`).toBe(true)
      const lastB = part(p, 'b').steps.at(-1)?.math ?? ''
      expect(lastB, where).toMatch(/^\\therefore .* = 0$/)
    })
  }, 120_000)

  it('tangent line: part (b) asks for standard form, so its box has no "y =" and the answer shown is the standard form', () => {
    forEachProblem(S.tangentLine, (p, where) => {
      const b = part(p, 'b')
      const ans = b.answer
      if (ans.kind !== 'expression') throw new Error('expression part expected')
      expect(b.prompt, where).toMatch(/standard form/)
      expect(ans.prefixLatex, `${where}: no "y =" before the box`).toBeUndefined()
      // feedback, results and the worksheet's answers show what the last step shows
      const shown = answerToLatex(b)
      expect(`\\therefore ${shown}`, where).toBe(b.steps.at(-1)?.math)
      expect(shown, where).toMatch(/^\d*x .*= 0$/)
      // every equivalent line is still accepted: the slope form typed with its y =, a multiple of the standard form
      expect(checkPart(b, { kind: 'expression', latex: `y = ${ans.latex}` }).correct, `${where}: y = ${ans.latex}`).toBe(true)
      expect(checkPart(b, { kind: 'expression', latex: ans.latex }).correct, `${where}: ${ans.latex}`).toBe(true)
      const [A, B, C] = [Number(p.meta?.A), Number(p.meta?.B), Number(p.meta?.C)]
      const scaled = `${-2 * A}x ${B < 0 ? '+' : '-'} ${Math.abs(2 * B)}y ${C < 0 ? '+' : '-'} ${Math.abs(2 * C)} = 0`
      expect(checkPart(b, { kind: 'expression', latex: scaled }).correct, `${where}: ${scaled}`).toBe(true)
      // a mistake's line is shown in standard form too, and typed that way it is named
      for (const m of b.misconceptions) {
        const w = m.wrongAnswer
        if (!w || w.kind !== 'expression') throw new Error(`${where}: ${m.id} needs a line`)
        expect(w.prefixLatex, `${where} ${m.id}`).toBeUndefined()
        expect(specToLatex(w), `${where} ${m.id}`).toMatch(/^-?\d*x .*= 0$|^-?\d*y .*= 0$/)
        const r = checkPart(b, { kind: 'expression', latex: specToLatex(w) })
        expect(r.correct, `${where} ${m.id}`).toBe(false)
        expect(r.misconception?.id, `${where} ${m.id}`).toBe(m.id)
      }
    })
  }, 120_000)

  it('Leibniz layout: the right choices are the chain line and the evaluated line', () => {
    forEachProblem(S.leibnizLayout, (p, where) => {
      const m = p.meta ?? {}
      const a = part(p, 'a').answer
      const b = part(p, 'b').answer
      if (a.kind !== 'choice' || b.kind !== 'choice') throw new Error('choice parts expected')
      expect(a.choices.find((c) => c.correct)?.label, where).toBe(`$${m.answer_a}$`)
      expect(b.choices.find((c) => c.correct)?.label, where).toBe(`$${m.answer_b}$`)
      expect(String(m.answer_b), where).toMatch(/\\frac\{dy\}\{dx\}/)
    })
  }, 120_000)

  it('error analysis: the shown answer is wrong and recognised; the fix is the implicit derivative', () => {
    forEachProblem(S.errorAnalysis, (p, where) => {
      const m = p.meta ?? {}
      dyIsRight(p, where)
      acceptsDy(part(p, 'b'), String(m.part_b), where)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      expect(a.choices.find((c) => /no mistake/i.test(c.label))?.misconceptionId).toBe(m.error)
      const wrong = String(m.shown_wrong)
      const r = checkPart(part(p, 'b'), { kind: 'expression', latex: wrong })
      expect(r.correct, `${where}: the student's answer ${wrong} is wrong`).toBe(false)
      expect(r.misconception?.id, `${where}: shown error recognised`).toBe(m.error)
    })
  }, 120_000)
})

describe('implicit skills: never his examples or the handouts', () => {
  const BANNED: [string, Fn2][] = [
    ['x³ + y³ = 9 (Example 1)', (x, y) => x ** 3 + y ** 3 - 9],
    ['3√x + 2/y = 4 (Example 2)', (x, y) => 3 * Math.sqrt(x) + 2 / y - 4],
    ['x²y + xy² = 5 (Example 3)', (x, y) => x ** 2 * y + x * y ** 2 - 5],
    ['x²y + y²x = −5 (test)', (x, y) => x ** 2 * y + x * y ** 2 + 5],
    ['x² + 4y² = 25 (Day 2)', (x, y) => x ** 2 + 4 * y ** 2 - 25],
    ['√x + √y = 5 (Day 2, test)', (x, y) => Math.sqrt(x) + Math.sqrt(y) - 5],
    ['2xy − y³ = 1 (Day 2)', (x, y) => 2 * x * y - y ** 3 - 1],
    ['5x³y² + 3y = 7x (Day 2)', (x, y) => 5 * x ** 3 * y ** 2 + 3 * y - 7 * x],
    ['y³ + 2x⁵y = 4x (Set 3)', (x, y) => y ** 3 + 2 * x ** 5 * y - 4 * x],
    ['x² + y² = 4 (test)', (x, y) => x ** 2 + y ** 2 - 4],
  ]
  it('no generated equation is one of them (up to a factor of −1)', () => {
    for (const skill of implicitSkills) {
      forEachProblem(
        skill.id,
        (p, where) => {
          const m = p.meta ?? {}
          const F: Fn2 = (x, y) => fn(m.lhs)(x, y) - fn(m.rhs)(x, y)
          for (const [name, G] of BANNED) {
            expect(POINTS.every(([x, y]) => close(F(x, y), G(x, y))), `${where}: ${name}`).toBe(false)
            expect(POINTS.every(([x, y]) => close(F(x, y), -G(x, y))), `${where}: −(${name})`).toBe(false)
          }
        },
        80,
      )
    }
  }, 120_000)

  it('every part ends on a ∴ line', () => {
    for (const skill of implicitSkills) {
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

describe('implicit differentiation lesson', () => {
  const skillIds = new Set(implicitSkills.map((s) => s.id))
  const est = (skillId: string, d: Difficulty) => generateWith(skillId, 1, { difficulty: d }).estSeconds

  it('is an extension lesson that lists every skill', () => {
    expect(lesson.extension).toBe(true)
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
    for (const skill of implicitSkills) {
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
    for (const skill of implicitSkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        const p = generateWith(skill.id, 3, target ? { difficulty: 2, targetMisconception: target } : { difficulty: 2 })
        expect(p.video?.lessonId).toBe(lesson.id)
        expect(p.video?.t ?? -1).toBeGreaterThanOrEqual(0)
        expect(p.video?.t ?? Infinity).toBeLessThan(lesson.video?.durationSec ?? 0)
      }
    }
  })
})
