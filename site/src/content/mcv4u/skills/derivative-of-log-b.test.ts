/**
 * Lesson-specific checks for the logₐ skills (the generic contract lives in src/engine/skills.contract.test.ts):
 *  - problem.meta (SymPy syntax) is a correct derivative: an independent central difference of meta.f
 *    matches meta.answer, and every expression part's answer evaluates to the same function;
 *  - multiple-choice parts: the right choice equals the answer, every distractor is a different function,
 *    and the "natural logarithms only" choices have no log base b left in the right one;
 *  - error analysis: the student's shown answer is wrong and is recognised as the shown mistake;
 *  - his board examples and the class's worksheet functions are never asked;
 *  - every part ends on a ∴ line; a screen tip (not the printed stem) says how to type a constant log;
 *  - the practice has the intended length; callouts and rewatch links sit inside the video.
 */
import { describe, expect, it } from 'vitest'
import { checkPart } from '../../../engine/api'
import { generateWith } from '../../../engine/generate'
import { compileExpression } from '../../../engine/parse'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { derivativeOfLogB as lesson } from '../lessons/derivative-of-log-b'
import { logBSkills } from './derivative-of-log-b'

const SEEDS = 120
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

type Fn = (x: number) => number

const fnCache = new Map<string, Fn>()
/** SymPy syntax ("log(5*x**2 - 2*x)/log(3)") → a JS function of x. */
function fn(expr: string | number | boolean | undefined): Fn {
  if (typeof expr !== 'string') throw new Error(`meta expression missing: ${String(expr)}`)
  expect(expr, 'meta must be SymPy arithmetic in x with log/exp').toMatch(/^(?:[\dx+\-*/().\s]|log|exp)+$/)
  let f = fnCache.get(expr)
  if (!f) {
    f = new Function('x', `return (${expr.replace(/\blog\(/g, 'Math.log(').replace(/\bexp\(/g, 'Math.exp(')})`) as Fn
    fnCache.set(expr, f)
  }
  return f
}

const close = (a: number, b: number, tol = 1e-7): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

/** Sample points inside the part's own sample range (where every log is defined). */
function pointsFor(part: ProblemPart): number[] {
  const a = part.answer
  const [lo, hi] = a.kind === 'expression' ? (a.sampleRange ?? [-3, 3]) : [0.5, 3]
  return [0.07, 0.21, 0.36, 0.52, 0.67, 0.83, 0.95].map((t) => lo + (hi - lo) * t)
}

function sameFn(f: Fn, g: Fn, pts: number[], where: string): void {
  const usable = pts.filter((x) => Number.isFinite(f(x)) && Number.isFinite(g(x)))
  expect(usable.length, `${where}: usable points`).toBeGreaterThanOrEqual(4)
  for (const x of usable) expect(close(f(x), g(x)), `${where}: at x = ${x}: ${f(x)} vs ${g(x)}`).toBe(true)
}

function differentFn(f: Fn, g: Fn, pts: number[], where: string): void {
  expect(
    pts.some((x) => Number.isFinite(f(x)) && Number.isFinite(g(x)) && !close(f(x), g(x), 1e-6)),
    `${where}: should differ`,
  ).toBe(true)
}

const derivative =
  (f: Fn): Fn =>
  (x: number) => {
    const h = 1e-5 * Math.max(1, Math.abs(x))
    return (f(x + h) - f(x - h)) / (2 * h)
  }

function isDerivative(answer: Fn, f: Fn, pts: number[], where: string): void {
  const d = derivative(f)
  for (const x of pts) expect(close(answer(x), d(x), 2e-4), `${where}: at x = ${x}: ${answer(x)} vs numeric ${d(x)}`).toBe(true)
}

function latexFn(latex: string): Fn {
  const r = compileExpression(latex, ['x'])
  if (!r.ok) throw new Error(`does not compile: ${latex}`)
  return (x) => r.value.evaluate({ x })
}

const part = (p: Problem, id: string): ProblemPart => {
  const found = p.parts.find((q) => q.id === id)
  if (!found) throw new Error(`no part ${id}`)
  return found
}

const skillById = (suffix: string) => {
  const s = logBSkills.find((k) => k.id === `mcv4u.log-b.${suffix}`)
  if (!s) throw new Error(`missing skill ${suffix}`)
  return s
}

function forEachProblem(suffix: string, body: (p: Problem, where: string) => void, seeds = SEEDS): void {
  const skill = skillById(suffix)
  for (const d of DIFFICULTIES) {
    for (let seed = 1; seed <= seeds; seed++) {
      const p = generateWith(skill.id, seed, { difficulty: d })
      body(p, `${skill.id} seed=${seed} d=${d}`)
    }
  }
}

function choicesAgainst(q: ProblemPart, answer: Fn, pts: number[], where: string): void {
  const a = q.answer
  if (a.kind !== 'choice') throw new Error(`${where}: part ${q.id} must be a choice`)
  for (const c of a.choices) {
    const body = /^\$([^$]+)\$$/.exec(c.label.trim())?.[1] ?? ''
    const f = latexFn(body)
    if (c.correct) sameFn(f, answer, pts, `${where} correct choice`)
    else differentFn(f, answer, pts, `${where} choice ${c.id}`)
  }
}

describe('log_b skills: the maths', () => {
  it('rule: both parts are derivatives of their functions', () => {
    forEachProblem('rule', (p, where) => {
      const m = p.meta ?? {}
      for (const id of ['a', 'b'] as const) {
        const q = part(p, id)
        const pts = pointsFor(q)
        const ans = fn(m[`answer_${id}`])
        isDerivative(ans, fn(m[`f_${id}`]), pts, `${where} part ${id}`)
        if (q.answer.kind !== 'expression') throw new Error('expression part expected')
        sameFn(latexFn(q.answer.latex), ans, pts, `${where} part ${id} latex`)
      }
    })
  }, 180_000)

  it('chain, triple chain: the answer is the derivative of the function', () => {
    for (const suffix of ['chain', 'triple-chain']) {
      forEachProblem(suffix, (p, where) => {
        const m = p.meta ?? {}
        const q = p.parts.find((x) => x.answer.kind === 'expression') as ProblemPart
        const pts = pointsFor(q)
        isDerivative(fn(m.answer), fn(m.f), pts, where)
        if (q.answer.kind !== 'expression') throw new Error('expression part expected')
        sameFn(latexFn(q.answer.latex), fn(m.answer), pts, `${where} latex`)
      })
    }
  }, 240_000)

  it('product: y′ is the derivative; part (b) has one natural-logs-only single fraction', () => {
    forEachProblem('product-natural-logs', (p, where) => {
      const m = p.meta ?? {}
      const q = part(p, 'a')
      const pts = pointsFor(q)
      isDerivative(fn(m.answer), fn(m.f), pts, where)
      sameFn(fn(m.natural), fn(m.answer), pts, `${where} natural`)
      if (q.answer.kind !== 'expression') throw new Error('expression part expected')
      sameFn(latexFn(q.answer.latex), fn(m.answer), pts, `${where} latex`)
      choicesAgainst(part(p, 'b'), fn(m.answer), pts, where)
      const b = part(p, 'b').answer
      if (b.kind !== 'choice') throw new Error('part b must be a choice')
      const right = b.choices.find((c) => c.correct)?.label ?? ''
      expect(right, `${where}: natural logs only`).not.toMatch(/\\log/)
      expect(right, `${where}: a single fraction`).toMatch(/^\$\\frac\{/)
    })
  }, 180_000)

  it('error analysis: the shown work is wrong, recognised in part (b), and "no mistake" maps to it', () => {
    forEachProblem('error-analysis', (p, where) => {
      const m = p.meta ?? {}
      const b = part(p, 'b')
      const pts = pointsFor(b)
      isDerivative(fn(m.answer), fn(m.f), pts, where)
      const shown = String(m.shown_wrong)
      differentFn(latexFn(shown), fn(m.answer), pts, `${where} shown answer`)
      const r = checkPart(b, { kind: 'expression', latex: shown })
      expect(r.correct, where).toBe(false)
      expect(r.misconception?.id, `${where}: shown error recognised`).toBe(m.error)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      expect(a.choices.find((c) => /no mistake/i.test(c.label))?.misconceptionId).toBe(m.error)
    })
  }, 180_000)

  it('every part ends on a ∴ line, and a screen tip (never the printed stem) says how to type a constant log', () => {
    for (const skill of logBSkills) {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= 40; seed++) {
          const p = generateWith(skill.id, seed, { difficulty: d })
          expect(p.stem, `${skill.id}`).not.toMatch(/Type \$/)
          expect(p.tip, `${skill.id}`).toMatch(/^Type \$\\ln \d\$ as \$\\ln\(\d\)\$/)
          for (const q of p.parts) {
            const last = q.steps[q.steps.length - 1]
            expect(last?.math ?? last?.text ?? '', `${skill.id} seed=${seed} d=${d} part ${q.id}`).toMatch(/^\$?\\therefore/)
          }
        }
      }
    }
  }, 120_000)
})

describe('log_b skills: never his examples or the handout functions', () => {
  const L = (b: number, g: Fn): Fn => (x) => Math.log(g(x)) / Math.log(b)
  // the video's four board examples and the class's Day 4 / Unit 3 test functions
  const LISTED: [string, Fn][] = [
    ['log₄ 5x', L(4, (x) => 5 * x)],
    ['log₃(5x² − 2x)', L(3, (x) => 5 * x * x - 2 * x)],
    ['x³ log₅ x', (x) => x ** 3 * L(5, (t) => t)(x)],
    ['log₇ e^(x⁵)', (x) => x ** 5 / Math.log(7)],
    ['log₂ x', L(2, (x) => x)],
    ['log₅(3x + 2)', L(5, (x) => 3 * x + 2)],
    ['log₄(5x³ + 7x)', L(4, (x) => 5 * x ** 3 + 7 * x)],
    ['log₇(4x + 1)³', L(7, (x) => (4 * x + 1) ** 3)],
    ['log₅(x³ − 3)', L(5, (x) => x ** 3 - 3)],
    ['log₅(3x² + 2x − 7)', L(5, (x) => 3 * x * x + 2 * x - 7)],
    ['5ˣ log₅ 6x', (x) => 5 ** x * L(5, (t) => 6 * t)(x)],
    ['4ˣ log₄ x', (x) => 4 ** x * L(4, (t) => t)(x)],
  ]
  const PTS = [1.6, 2.1, 2.7, 3.3]
  it('no generated function equals one of them', () => {
    for (const skill of logBSkills) {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= SEEDS; seed++) {
          const p = generateWith(skill.id, seed, { difficulty: d })
          for (const f of String(p.meta?.f ?? '').split(' ; ')) {
            const g = fn(f)
            for (const [name, h] of LISTED) {
              const pts = PTS.filter((x) => Number.isFinite(g(x)) && Number.isFinite(h(x)))
              expect(pts.length > 0 && pts.every((x) => close(g(x), h(x), 1e-9)), `${skill.id} seed=${seed} d=${d}: asks ${name}`).toBe(false)
            }
          }
        }
      }
    }
  }, 180_000)
})

describe('log_b lesson', () => {
  const skillIds = new Set(logBSkills.map((s) => s.id))
  const est = (skillId: string, d: Difficulty) => generateWith(skillId, 1, { difficulty: d }).estSeconds

  it('lists every skill, and its practice only its own; it is an extension lesson', () => {
    expect(new Set([...lesson.skills, ...(lesson.heldBackSkills ?? [])])).toEqual(skillIds)
    for (const it of lesson.practice?.items ?? []) expect(skillIds.has(it.skillId), it.skillId).toBe(true)
    expect(lesson.extension).toBe(true)
  })

  it('practice is about 20 minutes, uses every skill and reaches difficulty 3', () => {
    const slots = (lesson.practice?.items ?? []).flatMap((it) => Array.from({ length: it.count }, () => ({ skillId: it.skillId, d: (it.difficulty ?? 2) as Difficulty })))
    const minutes = slots.reduce((s, x) => s + est(x.skillId, x.d), 0) / 60
    expect(minutes).toBeGreaterThanOrEqual(18)
    expect(minutes).toBeLessThanOrEqual(22)
    expect(new Set(slots.map((s) => s.skillId))).toEqual(new Set(lesson.skills))
    expect(slots.some((s) => s.d === 3)).toBe(true)
  })

  it('has no lesson quiz, and every skill has a fixed category and marks', () => {
    expect('quiz' in lesson).toBe(false)
    for (const skill of logBSkills) {
      for (const d of DIFFICULTIES) {
        const probs = [1, 2, 3, 4, 5].map((seed) => generateWith(skill.id, seed, { difficulty: d }))
        expect(new Set(probs.map((p) => `${p.category}|${p.marks}`)).size, `${skill.id} d=${d}`).toBe(1)
        expect(['KU', 'APP', 'TH', 'COM'], skill.id).toContain(probs[0]?.category)
      }
    }
  })

  it('callouts are ordered, short and inside the video; chapters are in order', () => {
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
    const ts = (v?.chapters ?? []).map((c) => c.t)
    expect([...ts].sort((a, b) => a - b)).toEqual(ts)
    expect(ts[ts.length - 1] ?? Infinity).toBeLessThan(v?.durationSec ?? 0)
  })

  it('every rewatch link points inside the video', () => {
    for (const skill of logBSkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        const p = generateWith(skill.id, 3, target ? { difficulty: 2, targetMisconception: target } : { difficulty: 2 })
        expect(p.video?.lessonId).toBe(lesson.id)
        expect(p.video?.t ?? -1).toBeGreaterThanOrEqual(0)
        expect(p.video?.t ?? Infinity).toBeLessThan(lesson.video?.durationSec ?? 0)
      }
    }
  })
})
