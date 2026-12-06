/**
 * Lesson-specific checks for the quotient-rule skills (the generic contract lives in
 * src/engine/skills.contract.test.ts):
 *  - problem.meta (SymPy syntax, which is also valid JS) evaluates to the same function or
 *    number as each part's answer, and the engine checker accepts it as a student response;
 *  - the meta derivative agrees with an independent numerical derivative of num/den;
 *  - multi-part problems are internally consistent (f′, g′ → h′); h′(a) is evaluated from h′(x);
 *  - error-analysis, simplify and notation items show genuinely wrong work / distractors;
 *  - every bottom g is square-free (so N/g^2 is in lowest terms) and his worked example never appears;
 *  - every part ends on a ∴ line; the practice has the intended length; there is no lesson quiz.
 */
import { describe, expect, it } from 'vitest'
import { checkPart } from '../../../engine/api'
import { generateWith } from '../../../engine/generate'
import { compileExpression } from '../../../engine/parse'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { quotientRule as lesson } from '../lessons/quotient-rule'
import { quotientRuleSkills } from './quotient-rule'

const SEEDS = 200
const DIFFICULTIES: Difficulty[] = [1, 2, 3]
const POINTS = [-2.7, -1.9, -1.15, -0.6, 0.35, 0.8, 1.45, 2.45]

type Fn = (x: number) => number

const fnCache = new Map<string, Fn>()
/** SymPy syntax ("-2*x**2 + 3", "(5/32)*x + (-7/32)") is valid JS; build a function of x. */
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

/** SymPy syntax → LaTeX a student could type ("x**2" → "x^{2}", "*" → "\cdot"). */
const toLatex = (expr: string): string => expr.replace(/\*\*(\d+)/g, '^{$1}').replace(/\*/g, () => ' \\cdot ')

const close = (a: number, b: number, tol = 1e-7): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

/** Points where every given function is finite and not near a pole. */
function usablePoints(...fs: Fn[]): number[] {
  return POINTS.filter((x) => fs.every((f) => Number.isFinite(f(x)) && Math.abs(f(x)) < 1e6))
}

function sameFn(f: Fn, g: Fn, where: string): void {
  const pts = usablePoints(f, g)
  expect(pts.length, `${where}: usable sample points`).toBeGreaterThanOrEqual(4)
  for (const x of pts) expect(close(f(x), g(x)), `${where}: at x = ${x}: ${f(x)} vs ${g(x)}`).toBe(true)
}

function differentFn(f: Fn, g: Fn, where: string): void {
  const pts = usablePoints(f, g)
  expect(
    pts.some((x) => !close(f(x), g(x), 1e-6)),
    `${where}: should differ`,
  ).toBe(true)
}

/** Central-difference derivative of num/den (independent of the generator's algebra). */
function numericDerivative(num: Fn, den: Fn): Fn {
  const h = (x: number) => num(x) / den(x)
  return (x: number) => {
    const e = 1e-5
    return (h(x + e) - h(x - e)) / (2 * e)
  }
}

function derivativeMatches(answer: Fn, num: Fn, den: Fn, where: string): void {
  const d = numericDerivative(num, den)
  const pts = POINTS.filter((x) => Math.abs(den(x)) > 0.4 && Number.isFinite(answer(x)))
  expect(pts.length, `${where}: points away from poles`).toBeGreaterThanOrEqual(4)
  for (const x of pts) expect(close(answer(x), d(x), 2e-4), `${where}: h'(${x}) = ${answer(x)} vs numeric ${d(x)}`).toBe(true)
}

/** The engine must accept the meta expression for this part as a correct student answer. */
function checkerAccepts(part: ProblemPart, expr: string, where: string): void {
  const a = part.answer
  if (a.kind === 'expression') {
    const r = checkPart(part, { kind: 'expression', latex: toLatex(expr) })
    expect(r.correct, `${where}: checker should accept meta ${expr} for part ${part.id}`).toBe(true)
    // and the part's own LaTeX evaluates to the same function
    const compiled = compileExpression(a.latex, a.vars)
    expect(compiled.ok, `${where}: answer LaTeX compiles`).toBe(true)
    if (compiled.ok) sameFn(fn(expr), (x) => compiled.value.evaluate({ x }), `${where} part ${part.id} vs meta`)
  } else if (a.kind === 'numeric') {
    expect(close(fn(expr)(0), a.value, 1e-12), `${where}: meta ${expr} vs numeric ${a.value}`).toBe(true)
    const r = checkPart(part, { kind: 'numeric', latex: expr })
    expect(r.correct, `${where}: checker should accept ${expr}`).toBe(true)
  } else {
    throw new Error(`${where}: unexpected answer kind ${a.kind}`)
  }
}

/** Numeric value of a choice label like "$\dfrac{-2(x^{2} + x + 3)}{(x^{2} - 3)^{2}}$" (null for words). */
function choiceFn(label: string): Fn | null {
  const m = /^\$([^$]+)\$$/.exec(label.trim())
  if (!m) return null
  const r = compileExpression(m[1] as string, ['x'])
  if (!r.ok) throw new Error(`choice label does not compile: ${label}`)
  return (x) => r.value.evaluate({ x })
}

const part = (p: Problem, id: string): ProblemPart => {
  const found = p.parts.find((q) => q.id === id)
  if (!found) throw new Error(`no part ${id}`)
  return found
}

const skillById = (suffix: string) => {
  const s = quotientRuleSkills.find((k) => k.id === `mcv4u.quotient-rule.${suffix}`)
  if (!s) throw new Error(`missing skill ${suffix}`)
  return s
}

function forEachProblem(suffix: string, body: (p: Problem, where: string) => void): void {
  const skill = skillById(suffix)
  for (const d of DIFFICULTIES) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const p = generateWith(skill.id, seed, { difficulty: d })
      body(p, `${skill.id} seed=${seed} d=${d}`)
    }
  }
}

describe('quotient-rule skills: meta agrees with the answers', () => {
  it('linear-over-quadratic: f′, g′ and h′ are consistent and match the checker', () => {
    forEachProblem('linear-over-quadratic', (p, where) => {
      const m = p.meta ?? {}
      const num = fn(m.num)
      const den = fn(m.den)
      expect(p.parts.map((q) => q.id)).toEqual(['a', 'b', 'c'])
      checkerAccepts(part(p, 'a'), String(m.part_a), where)
      checkerAccepts(part(p, 'b'), String(m.part_b), where)
      checkerAccepts(part(p, 'c'), String(m.part_c), where)
      expect(m.part_c).toBe(m.answer)
      // (a), (b) really are the derivatives of the top and bottom
      derivativeMatches(fn(m.part_a), num, () => 1, `${where} f'`)
      derivativeMatches(fn(m.part_b), den, () => 1, `${where} g'`)
      // (c) follows from (a) and (b) by the quotient rule, and is the derivative of h
      const fa = fn(m.part_a)
      const gb = fn(m.part_b)
      sameFn(fn(m.part_c), (x) => (fa(x) * den(x) - num(x) * gb(x)) / den(x) ** 2, `${where} quotient rule`)
      derivativeMatches(fn(m.answer), num, den, where)
    })
  }, 120_000)

  it('differentiate: answer is h′ (or y′) and the checker accepts it; the stem uses the handout wording', () => {
    const wordings = new Set<string>()
    forEachProblem('differentiate', (p, where) => {
      const m = p.meta ?? {}
      checkerAccepts(part(p, 'a'), String(m.answer), where)
      derivativeMatches(fn(m.answer), fn(m.num), fn(m.den), where)
      derivativeMatches(fn(m.fprime), fn(m.num), () => 1, `${where} f'`)
      derivativeMatches(fn(m.gprime), fn(m.den), () => 1, `${where} g'`)
      // Day 6: "Differentiate h(x) = …" or "Determine y′ given y = …", and the solution names the same derivative
      const y = p.stem.startsWith("Determine $y'$ given $y = ")
      expect(y || p.stem.startsWith('Differentiate $h(x) = '), `${where}: ${p.stem}`).toBe(true)
      wordings.add(y ? 'y' : 'h')
      const a = part(p, 'a')
      const prime = y ? "y'" : "h'(x)"
      expect(a.answer.kind === 'expression' && a.answer.prefixLatex, where).toBe(`${prime} =`)
      expect(a.steps[a.steps.length - 1]?.math ?? '', where).toMatch(new RegExp(`^\\\\therefore ${prime.replace(/[()]/g, '\\$&')} = `))
    })
    expect([...wordings].sort()).toEqual(['h', 'y'])
  }, 120_000)

  it('tangent-slope (now "evaluate the derivative at a point"): one part, h′(a), and no tangent line', () => {
    forEachProblem('tangent-slope', (p, where) => {
      const m = p.meta ?? {}
      const a = Number(m.a)
      const num = fn(m.num)
      const den = fn(m.den)
      const value = fn(m.value)(0)
      derivativeMatches(fn(m.derivative), num, den, where)
      expect(close(value, fn(m.derivative)(a), 1e-9), `${where}: value = h'(a)`).toBe(true)
      expect(close(fn(m.h_of_a)(0), num(a) / den(a), 1e-12), `${where}: h_of_a = h(a)`).toBe(true)
      expect(p.parts.map((q) => q.id), where).toEqual(['a'])
      checkerAccepts(part(p, 'a'), String(m.part_a), where)
      expect(m.answer).toBe(m.value)
      expect(JSON.stringify({ stem: p.stem, parts: p.parts, hint: p.hint }), `${where}: no tangent line`).not.toMatch(/tangent|y = mx/)
      // the last two lines: substitute into h'(x), then ∴ h'(a) = value
      const maths = part(p, 'a').steps.map((st) => st.math ?? '')
      expect(maths[maths.length - 2] ?? '', where).toMatch(new RegExp(`^h'\\(${a}\\) = `))
      expect(maths[maths.length - 1] ?? '', where).toMatch(new RegExp(`^\\\\therefore h'\\(${a}\\) = `))
    })
  }, 120_000)

  it('every part ends on a ∴ line', () => {
    for (const skill of quotientRuleSkills) {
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

  it('error-analysis: the shown work is wrong, the fix is right', () => {
    forEachProblem('error-analysis', (p, where) => {
      const m = p.meta ?? {}
      const answer = fn(m.answer)
      derivativeMatches(answer, fn(m.num), fn(m.den), where)
      checkerAccepts(part(p, 'b'), String(m.part_b), where)
      sameFn(fn(m.correct_line), answer, `${where} correct line`)
      sameFn(fn(m.shown_line), fn(m.shown_wrong), `${where} shown line → shown answer`)
      differentFn(fn(m.shown_wrong), answer, `${where} shown answer`)
      // the student's final answer is recognised as the shown misconception in part (b)
      const r = checkPart(part(p, 'b'), { kind: 'expression', latex: toLatex(String(m.shown_wrong)) })
      expect(r.correct, where).toBe(false)
      expect(r.misconception?.id, `${where}: shown error recognised`).toBe(m.error)
      // part (a): the "no mistake" choice maps to the shown error
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      expect(a.choices.find((c) => /no mistake/i.test(c.label))?.misconceptionId).toBe(m.error)
    })
  }, 120_000)

  it('simplify: the correct choice is the collected answer; every distractor is wrong; nothing is factored', () => {
    forEachProblem('simplify', (p, where) => {
      const m = p.meta ?? {}
      const answer = fn(m.answer)
      sameFn(answer, fn(m.collected), `${where} answer = collected`)
      derivativeMatches(answer, fn(m.num), fn(m.den), where)
      sameFn(fn(m.start_line), answer, `${where} start line`)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      for (const c of a.choices) {
        const f = choiceFn(c.label)
        if (!f) throw new Error(`${where}: choice ${c.id} is not maths`)
        // factoring is optional in the video, so no choice is in factored form
        expect(c.label, `${where}: choice ${c.id} is factored`).not.toMatch(/dfrac\{-?\d*\(/)
        if (c.correct) sameFn(f, answer, `${where} correct choice`)
        else {
          differentFn(f, answer, `${where} choice ${c.id}`)
          const key = `wrong_${(c.misconceptionId ?? '').replace(/-/g, '_')}`
          expect(m[key], `${where}: meta ${key}`).toBeDefined()
          sameFn(f, fn(m[key]), `${where} ${key}`)
        }
      }
      // like his example there is a common factor he could take out, as an optional last step
      expect(Math.abs(Number(m.factor))).toBeGreaterThanOrEqual(2)
      const text = part(p, 'a').steps.map((st) => st.text).join(' ')
      expect(text, where).toMatch(/It is not required/)
    })
  }, 120_000)

  it('notation: the correct lines are the plugged-in and expanded lines; bracket slips really change the maths', () => {
    const strip = (label: string, prefix: RegExp): Fn => {
      const body = /^\$([^$]+)\$$/.exec(label.trim())?.[1] ?? ''
      const r = compileExpression(body.replace(prefix, ''), ['x'])
      if (!r.ok) throw new Error(`does not compile: ${label}`)
      return (x) => r.value.evaluate({ x })
    }
    forEachProblem('notation', (p, where) => {
      const m = p.meta ?? {}
      const answer = fn(m.answer)
      derivativeMatches(answer, fn(m.num), fn(m.den), where)
      sameFn(fn(m.correct_line), answer, `${where} correct line`)
      sameFn(fn(m.expanded_line), answer, `${where} expanded line`)
      for (const id of ['a', 'b']) {
        const a = part(p, id).answer
        if (a.kind !== 'choice') throw new Error(`part ${id} must be a choice`)
        const prefix = id === 'a' ? /^h'\(x\) = / : /^= /
        for (const c of a.choices) {
          if (c.correct) {
            expect(c.label, where).toMatch(id === 'a' ? /^\$h'\(x\) = / : /^\$= /)
            sameFn(strip(c.label, prefix), answer, `${where} part ${id} correct`)
          } else if (c.misconceptionId === 'prime-dropped' || c.misconceptionId === 'equals-chain') {
            expect(c.label, where).toMatch(/^\$h\(x\) = /)
          } else if (c.misconceptionId === 'missing-brackets' || c.misconceptionId === 'bottom-not-bracketed') {
            differentFn(strip(c.label, prefix), answer, `${where} part ${id} ${c.misconceptionId}`)
          } else {
            expect(c.misconceptionId, where).toBe('bottom-dropped')
            expect(c.label, where).not.toMatch(/frac/)
          }
        }
      }
    })
  }, 120_000)
})

describe('quotient-rule skills: nice instances', () => {
  /** Coefficients [a, b, c, d] (a x³ + b x² + c x + d) of a polynomial of degree <= 3, or null when the degree is higher. */
  function cubicCoeffs(g: Fn): [number, number, number, number] | null {
    // exact for integer coefficients: values at 0, ±1, 2
    const d = g(0)
    const even = (g(1) + g(-1)) / 2 - d // b
    const odd = (g(1) - g(-1)) / 2 // a + c
    const a = (g(2) - d - 4 * even - 2 * odd) / 6
    const c = odd - a
    const coeffs: [number, number, number, number] = [a, even, c, d]
    const value = (x: number) => ((a * x + even) * x + c) * x + d
    return [3, -3, 4, -2].every((x) => close(g(x), value(x), 1e-12)) ? coeffs : null
  }

  /** The class's own quotients (Day 6 handout and the Unit 1 tests, also inside their chain-rule questions). */
  const HANDOUT: [string, Fn][] = [
    ['(3x − 4)/(x² + 5)', (x) => (3 * x - 4) / (x ** 2 + 5)],
    ['(x² + 2x − 3)/(x³ + 1)', (x) => (x ** 2 + 2 * x - 3) / (x ** 3 + 1)],
    ['(x² + 2)/(3 − 2x)', (x) => (x ** 2 + 2) / (3 - 2 * x)],
    ['(x² + 4x + 3)/(x² + 4x + 5)', (x) => (x ** 2 + 4 * x + 3) / (x ** 2 + 4 * x + 5)],
    ['(3x + 1)/(2x − 1)', (x) => (3 * x + 1) / (2 * x - 1)],
    ['(x² + 5x)/(3x − 2)', (x) => (x ** 2 + 5 * x) / (3 * x - 2)],
    ['(1 − 5x)/(3 + 2x²)', (x) => (1 - 5 * x) / (3 + 2 * x ** 2)],
    ['−x⁴/(2x² + 1)', (x) => -(x ** 4) / (2 * x ** 2 + 1)],
    ['(3 − x)/(4 + 5x)', (x) => (3 - x) / (4 + 5 * x)],
    ['x²/(1 + 2x)', (x) => x ** 2 / (1 + 2 * x)],
  ]

  it("every bottom is square-free (no repeated factor), and neither his worked example nor a handout's quotient is asked", () => {
    const families = new Set<number>()
    for (const skill of quotientRuleSkills) {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= SEEDS; seed++) {
          const p = generateWith(skill.id, seed, { difficulty: d })
          const where = `${skill.id} seed=${seed} d=${d}`
          const m = p.meta ?? {}
          expect(m.num === '2*x + 1' && m.den === 'x**2 - 3', `${where}: his example`).toBe(false)
          const h: Fn = (x) => fn(m.num)(x) / fn(m.den)(x)
          for (const [name, original] of HANDOUT) {
            const pts = usablePoints(h, original)
            expect(pts.length > 0 && pts.every((x) => close(h(x), original(x))), `${where}: the handout's ${name}`).toBe(false)
          }
          const q = cubicCoeffs(fn(m.den))
          expect(q, `${where}: bottom of degree <= 3`).not.toBeNull()
          const [a, b, c, e] = q as [number, number, number, number]
          families.add(a !== 0 ? 3 : b !== 0 ? 2 : 1)
          // no repeated root: the discriminant is not 0
          if (a !== 0) expect(18 * a * b * c * e - 4 * b ** 3 * e + b * b * c * c - 4 * a * c ** 3 - 27 * a * a * e * e, `${where}: ${m.den} has a repeated factor`).not.toBe(0)
          else if (b !== 0) expect(c * c - 4 * b * e, `${where}: ${m.den} is a perfect square`).not.toBe(0)
        }
      }
    }
    // linear, quadratic and (Day 6 #2) cubic bottoms all occur
    expect([...families].sort()).toEqual([1, 2, 3])
  }, 120_000)

  it('tangent steps never show a negative denominator', () => {
    forEachProblem('tangent-slope', (p, where) => {
      const maths = p.parts.flatMap((q) => q.steps.map((st) => st.math ?? '')).join(' ')
      expect(maths, where).not.toMatch(/\\frac\{-?\d+\}\{-\d+\}/)
    })
  }, 120_000)
})

describe('quotient-rule lesson', () => {
  const skillIds = new Set(quotientRuleSkills.map((s) => s.id))
  const est = (skillId: string, d: Difficulty) => generateWith(skillId, 1, { difficulty: d }).estSeconds
  const ramp = (count: number): Difficulty[] =>
    Array.from({ length: count }, (_, i) => Math.min(3, Math.max(1, 1 + Math.floor((i * 3) / count))) as Difficulty)
  const expand = (items: { skillId: string; count: number; difficulty?: Difficulty }[]) =>
    items.flatMap((it) => (it.difficulty ? Array.from({ length: it.count }, () => it.difficulty as Difficulty) : ramp(it.count)).map((d) => ({ skillId: it.skillId, d })))

  it('lists every skill (or holds it back until a video teaches it), and only its own', () => {
    expect(new Set([...lesson.skills, ...(lesson.heldBackSkills ?? [])])).toEqual(skillIds)
    for (const it of lesson.practice?.items ?? []) {
      expect(skillIds.has(it.skillId), it.skillId).toBe(true)
      expect(lesson.heldBackSkills ?? [], `practice never uses held-back ${it.skillId}`).not.toContain(it.skillId)
    }
  }, 120_000)

  it('practice is about 20 minutes, uses every skill and reaches difficulty 3', () => {
    const slots = expand(lesson.practice?.items ?? [])
    const minutes = slots.reduce((s, x) => s + est(x.skillId, x.d), 0) / 60
    expect(minutes).toBeGreaterThanOrEqual(18)
    expect(minutes).toBeLessThanOrEqual(22)
    expect(new Set(slots.map((s) => s.skillId))).toEqual(new Set(lesson.skills))
    expect(slots.some((s) => s.d === 3)).toBe(true)
  }, 120_000)

  it('there is no lesson quiz, and every skill has a fixed category and marks (unit tests and the exam use them)', () => {
    // owner decision: no lesson quizzes (unit tests and the course exam replace them)
    expect('quiz' in lesson).toBe(false)
    for (const skill of quotientRuleSkills) {
      for (const d of DIFFICULTIES) {
        // marks and category must not depend on the seed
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
  }, 120_000)

  it('a whole-quotient question rewatches from "identify f and g"', () => {
    for (const suffix of ['linear-over-quadratic', 'differentiate', 'tangent-slope']) {
      const p = generateWith(skillById(suffix).id, 1, { difficulty: 2 })
      expect(p.video?.t, suffix).toBe(30.9)
    }
  }, 120_000)

  it('every rewatch link points inside the video, with a whole label (never a sentence cut off)', () => {
    for (const skill of quotientRuleSkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        const p = generateWith(skill.id, 3, target ? { difficulty: 2, targetMisconception: target } : { difficulty: 2 })
        expect(p.video?.lessonId).toBe(lesson.id)
        expect(p.video?.t ?? -1).toBeGreaterThanOrEqual(0)
        expect(p.video?.t ?? Infinity).toBeLessThan(lesson.video?.durationSec ?? 0)
        // the label shows after "Video: 1:28 ·" on worksheets, workbooks and Rewatch links
        // (simulations, Dec 6: "h'(x) is equal to f'(x) g(x) ..." trailed off)
        const label = p.video?.label ?? ''
        expect(label.trim(), `${skill.id} ${target ?? ''}`).not.toBe('')
        expect(label, `${skill.id} ${target ?? ''}`).not.toMatch(/(\.\.\.|…)\s*$/)
      }
    }
  }, 120_000)
})
