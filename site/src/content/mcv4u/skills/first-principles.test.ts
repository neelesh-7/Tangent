/**
 * Lesson-specific checks for the first-principles skills (on top of the generic
 * skills contract test). For 200 seeds × 3 difficulties per skill:
 *  - problem.meta (SymPy syntax) is evaluated by a tiny independent evaluator and
 *    compared with finite-difference derivatives of meta.f;
 *  - meta answers are turned into LaTeX and fed to the engine checker, which must
 *    accept them for the matching part;
 *  - multi-part internal consistency: f(x+h) → difference quotient → f'(x), and the
 *    conjugate numerator/denominator equal the difference quotient.
 */
import { describe, expect, it } from 'vitest'
import { firstPrinciples as lesson } from '../lessons/first-principles'
import { buildPracticeSet, checkPart, createRng, estimateMinutes, generateWith } from '../../../engine/api'
import type { Difficulty, Problem, ProblemPart } from '../../../engine/types'
import { FIRST_PRINCIPLES_IDS as ID, firstPrinciplesSkills } from './first-principles'

// ---------------------------------------------------------------------------
// A tiny parser for the SymPy-syntax strings in meta: numbers, x, h, + - * / **,
// unary minus, brackets and sqrt(...).
// ---------------------------------------------------------------------------

type Node =
  | { t: 'num'; v: number }
  | { t: 'var'; name: string }
  | { t: 'neg'; a: Node }
  | { t: 'bin'; op: '+' | '-' | '*' | '/' | '**'; a: Node; b: Node }
  | { t: 'sqrt'; a: Node }

function parse(src: string): Node {
  const tokens = src.match(/\*\*|\d+(?:\.\d+)?|sqrt|[xh]|[-+*/()]/g) ?? []
  if (tokens.join('') !== src.replace(/\s+/g, '')) throw new Error(`cannot tokenise ${src}`)
  let i = 0
  const peek = () => tokens[i]
  const next = () => tokens[i++] as string
  const expect_ = (tok: string) => {
    if (next() !== tok) throw new Error(`expected ${tok} in ${src}`)
  }
  function sum(): Node {
    let left = product()
    while (peek() === '+' || peek() === '-') {
      const op = next() as '+' | '-'
      left = { t: 'bin', op, a: left, b: product() }
    }
    return left
  }
  function product(): Node {
    let left = unary()
    while (peek() === '*' || peek() === '/') {
      const op = next() as '*' | '/'
      left = { t: 'bin', op, a: left, b: unary() }
    }
    return left
  }
  function unary(): Node {
    if (peek() === '-') {
      next()
      return { t: 'neg', a: unary() }
    }
    return power()
  }
  function power(): Node {
    const base = atom()
    if (peek() === '**') {
      next()
      return { t: 'bin', op: '**', a: base, b: unary() }
    }
    return base
  }
  function atom(): Node {
    const tok = next()
    if (tok === '(') {
      const e = sum()
      expect_(')')
      return e
    }
    if (tok === 'sqrt') {
      expect_('(')
      const e = sum()
      expect_(')')
      return { t: 'sqrt', a: e }
    }
    if (tok === 'x' || tok === 'h') return { t: 'var', name: tok }
    if (/^\d/.test(tok)) return { t: 'num', v: Number(tok) }
    throw new Error(`unexpected ${tok} in ${src}`)
  }
  const tree = sum()
  if (i !== tokens.length) throw new Error(`trailing tokens in ${src}`)
  return tree
}

function evaluate(n: Node, env: { x: number; h: number }): number {
  switch (n.t) {
    case 'num':
      return n.v
    case 'var':
      return n.name === 'x' ? env.x : env.h
    case 'neg':
      return -evaluate(n.a, env)
    case 'sqrt':
      return Math.sqrt(evaluate(n.a, env))
    case 'bin': {
      const a = evaluate(n.a, env)
      const b = evaluate(n.b, env)
      return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : n.op === '/' ? a / b : a ** b
    }
  }
}

/** The same expression as LaTeX a student could type (fully bracketed, so no precedence surprises). */
function toLatex(n: Node): string {
  switch (n.t) {
    case 'num':
      return String(n.v)
    case 'var':
      return n.name
    case 'neg':
      return `-\\left(${toLatex(n.a)}\\right)`
    case 'sqrt':
      return `\\sqrt{${toLatex(n.a)}}`
    case 'bin':
      if (n.op === '/') return `\\frac{${toLatex(n.a)}}{${toLatex(n.b)}}`
      if (n.op === '**') return `\\left(${toLatex(n.a)}\\right)^{${toLatex(n.b)}}`
      return `\\left(${toLatex(n.a)}\\right)${n.op === '*' ? '\\cdot ' : n.op}\\left(${toLatex(n.b)}\\right)`
  }
}

const fn = (src: string) => {
  const tree = parse(src)
  return (x: number, h = 0) => evaluate(tree, { x, h })
}
const latexOf = (src: string) => toLatex(parse(src))

const close = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

/** Central difference, accurate enough to tell f'(x) from a slip. */
const numericDerivative = (f: (x: number) => number, x: number) => {
  const e = 1e-5
  return (f(x + e) - f(x - e)) / (2 * e)
}

function accepts(part: ProblemPart, sympy: string): boolean {
  if (part.answer.kind === 'numeric') return checkPart(part, { kind: 'numeric', latex: String(fn(sympy)(0)) }).correct
  return checkPart(part, { kind: 'expression', latex: latexOf(sympy) }).correct
}

const part = (p: Problem, id: string): ProblemPart => {
  const found = p.parts.find((q) => q.id === id)
  if (!found) throw new Error(`no part ${id}`)
  return found
}

const SEEDS = 200
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

/** x (and h) values inside the domain of every root in the problem. */
function samplePoints(meta: Record<string, string | number | boolean>): [number, number][] {
  const f = fn(String(meta.f))
  let lo = 0.3
  while (!(Number.isFinite(f(lo)) && f(lo) > 0.5) && lo < 20) lo += 0.25
  return [
    [lo + 0.37, 0.21],
    [lo + 1.13, 0.58],
    [lo + 2.41, 1.37],
    [lo + 0.82, 0.66],
  ]
}

function each(skillId: string, check: (p: Problem, where: string) => void): void {
  for (const d of DIFFICULTIES) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const p = generateWith(skillId, seed, { difficulty: d })
      check(p, `${skillId} seed=${seed} d=${d}`)
    }
  }
}

describe('first-principles skills', () => {
  it('registers six skills under mcv4u.first-principles.*', () => {
    expect(firstPrinciplesSkills.map((s) => s.id).sort()).toEqual(Object.values(ID).sort())
    for (const s of firstPrinciplesSkills) expect(s.lessonId).toBe('mcv4u.u1.first-principles')
  })

  it('fxh: meta.answer is f(x+h), the checker accepts it, and part (b) offers exactly one full expansion', () => {
    each(ID.fxh, (p, where) => {
      const f = fn(String(p.meta?.f))
      const ans = fn(String(p.meta?.answer))
      for (const [x, h] of samplePoints(p.meta ?? {})) expect(close(ans(x, h), f(x + h)), where).toBe(true)
      expect(accepts(part(p, 'a'), String(p.meta?.answer)), where).toBe(true)
      const b = part(p, 'b')
      if (b.answer.kind !== 'choice') throw new Error(`${where}: part b must be a choice`)
      const right = b.answer.choices.filter((c) => c.correct)
      expect(right.length, where).toBe(1)
      // "expanded fully": the correct option has no brackets left
      expect(right[0]?.label.includes('('), `${where} expanded`).toBe(false)
      expect(b.answer.choices.length, where).toBeGreaterThanOrEqual(3)
      expect(p.category).toBe('KU')
    })
  }, 120_000)

  it('poly-derivative: f(x+h) → difference quotient → f′(x) are consistent and accepted', () => {
    each(ID.poly, (p, where) => {
      const m = p.meta ?? {}
      const f = fn(String(m.f))
      const fxh = fn(String(m.fxh))
      const dq = fn(String(m.dq))
      const ans = fn(String(m.answer))
      for (const [x, h] of samplePoints(m)) {
        expect(close(fxh(x, h), f(x + h)), `${where} fxh`).toBe(true)
        expect(close(dq(x, h), (f(x + h) - f(x)) / h), `${where} dq`).toBe(true)
        expect(close(ans(x), dq(x, 0)), `${where} dq at h = 0`).toBe(true)
        expect(close(ans(x), numericDerivative(f, x), 1e-5), `${where} f'`).toBe(true)
      }
      expect(accepts(part(p, 'a'), String(m.fxh)), `${where} part a`).toBe(true)
      expect(accepts(part(p, 'b'), String(m.dq)), `${where} part b`).toBe(true)
      expect(accepts(part(p, 'c'), String(m.answer)), `${where} part c`).toBe(true)
      expect(p.parts.map((q) => q.id)).toEqual(['a', 'b', 'c'])
    })
  }, 120_000)

  it('root-derivative: conjugate numerator/denominator is the difference quotient; f′(x) is accepted', () => {
    each(ID.root, (p, where) => {
      const m = p.meta ?? {}
      const f = fn(String(m.f))
      const fxh = fn(String(m.fxh))
      const numer = fn(String(m.num))
      const den = fn(String(m.den))
      const ans = fn(String(m.answer))
      for (const [x, h] of samplePoints(m)) {
        expect(close(fxh(x, h), f(x + h)), `${where} fxh`).toBe(true)
        expect(close(numer(x, h) / den(x, h), (f(x + h) - f(x)) / h), `${where} conjugate form`).toBe(true)
        expect(close(ans(x), numericDerivative(f, x), 1e-5), `${where} f'`).toBe(true)
        // h → 0 in the conjugate form gives f'(x)
        expect(close(numer(x, 1e-7) / den(x, 1e-7), ans(x), 1e-5), `${where} limit`).toBe(true)
      }
      expect(accepts(part(p, 'a'), String(m.num)), `${where} part a`).toBe(true)
      expect(accepts(part(p, 'b'), String(m.answer)), `${where} part b`).toBe(true)
    })
  }, 120_000)

  it('slope-at-point: the answer is f′(a), f(a) is right, and the checker accepts it', () => {
    each(ID.slope, (p, where) => {
      const m = p.meta ?? {}
      const f = fn(String(m.f))
      const fp = fn(String(m.fprime))
      const x0 = Number(m.x0)
      const ans = fn(String(m.answer))(0)
      expect(close(fn(String(m.fa))(0), f(x0)), `${where} f(a)`).toBe(true)
      expect(close(fp(x0), ans), `${where} f'(a)`).toBe(true)
      expect(close(numericDerivative(f, x0), ans, 1e-5), `${where} numeric f'(a)`).toBe(true)
      expect(accepts(part(p, 'a'), String(m.fprime)), `${where} f'(x) accepted`).toBe(true)
      expect(accepts(part(p, 'b'), String(m.answer)), `${where} slope accepted`).toBe(true)
      expect(p.category).toBe('APP')
    })
  }, 120_000)

  it("error-analysis: the marked line is the planted error and part (b)'s answer is f′(x)", () => {
    each(ID.error, (p, where) => {
      const m = p.meta ?? {}
      const f = fn(String(m.f))
      const ans = fn(String(m.answer))
      for (const [x] of samplePoints(m)) expect(close(ans(x), numericDerivative(f, x), 1e-5), `${where} f'`).toBe(true)
      const a = part(p, 'a')
      if (a.answer.kind !== 'choice') throw new Error('part a must be a choice')
      const correct = a.answer.choices.find((c) => c.correct)
      expect(correct?.label, where).toBe(`Line ${m.errorLine}`)
      for (const c of a.answer.choices) if (!c.correct) expect(c.misconceptionId, where).toBe(m.error)
      expect(accepts(part(p, 'b'), String(m.answer)), `${where} part b`).toBe(true)
      if (m.wrongAnswer) {
        const r = checkPart(part(p, 'b'), { kind: 'expression', latex: latexOf(String(m.wrongAnswer)) })
        expect(r.correct, `${where} wrong answer is wrong`).toBe(false)
        expect(r.misconception?.id, `${where} wrong answer is recognised`).toBe(m.error)
      }
      if (m.wrongLine && m.correctLine) {
        const wl = fn(String(m.wrongLine))
        const cl = fn(String(m.correctLine))
        expect(
          samplePoints(m).some(([x, h]) => !close(wl(x, h), cl(x, h))),
          `${where} the shown line really is wrong`,
        ).toBe(true)
      }
    })
  }, 120_000)

  it('notation: the line after dividing out h equals the difference quotient', () => {
    each(ID.notation, (p, where) => {
      const m = p.meta ?? {}
      const f = fn(String(m.f))
      const after = fn(String(m.after))
      for (const [x, h] of samplePoints(m)) expect(close(after(x, h), (f(x + h) - f(x)) / h), where).toBe(true)
      expect(p.parts.every((q) => q.answer.kind === 'choice')).toBe(true)
      expect(p.category).toBe('COM')
    })
  }, 120_000)

  it('every misconception wrong answer differs from the correct answer on its part', () => {
    for (const skill of firstPrinciplesSkills) {
      for (const d of DIFFICULTIES) {
        for (const target of [undefined, ...skill.misconceptionIds]) {
          for (let seed = 1; seed <= 25; seed++) {
            const p = generateWith(skill.id, seed, target ? { difficulty: d, targetMisconception: target } : { difficulty: d })
            for (const q of p.parts) {
              for (const mis of q.misconceptions) {
                const wrong = mis.wrongAnswer
                if (!wrong || (wrong.kind !== 'numeric' && wrong.kind !== 'expression')) continue
                const r = checkPart(q, { kind: wrong.kind, latex: wrong.latex })
                expect(r.correct, `${skill.id} seed=${seed} d=${d} ${mis.id}`).toBe(false)
              }
            }
          }
        }
      }
    }
  }, 120_000)

  it("never uses the video's own examples, 3x² − 5x and √(2x − 1)", () => {
    for (const skill of firstPrinciplesSkills) {
      each(skill.id, (p, where) => {
        expect(p.meta?.f, where).not.toBe('3*x**2 - 5*x')
        expect(p.meta?.f, where).not.toBe('sqrt(2*x - 1)')
      })
    }
  }, 120_000)

  it('the bracket slip on one term only (−5(x + h) written −5x + h) gets its own feedback, carried through every part', () => {
    const slipOnLinear = (q: ProblemPart, where: string) => {
      const wrong = q.misconceptions.find((m) => m.id === 'fxh-no-brackets-linear')?.wrongAnswer
      if (wrong?.kind !== 'expression') throw new Error(`${where}: no expression wrong answer for the one-term bracket slip`)
      const r = checkPart(q, { kind: 'expression', latex: wrong.latex })
      expect(r.misconception?.id, where).toBe('fxh-no-brackets-linear')
    }
    for (let seed = 1; seed <= 60; seed++) {
      const fxh = generateWith(ID.fxh, seed, { difficulty: 1, targetMisconception: 'fxh-no-brackets-linear' })
      slipOnLinear(part(fxh, 'a'), `fxh seed=${seed}`)
      const poly = generateWith(ID.poly, seed, { difficulty: 1 })
      for (const id of ['a', 'b', 'c']) slipOnLinear(part(poly, id), `poly seed=${seed} part ${id}`)
      const slope = generateWith(ID.slope, seed, { difficulty: 1 })
      slipOnLinear(part(slope, 'a'), `slope seed=${seed}`)
    }
  }, 120_000)

  it('error analysis: every planted error (except plugging in h = 0, which is not an expression) is a false line', () => {
    for (const d of DIFFICULTIES) {
      for (const target of [undefined, 'top-only', 'split-root', 'root-no-brackets', 'negative-not-distributed']) {
        for (let seed = 1; seed <= 40; seed++) {
          const p = generateWith(ID.error, seed, target ? { difficulty: d, targetMisconception: target } : { difficulty: d })
          const m = p.meta ?? {}
          if (m.error === 'h-zero-too-early') continue
          expect(m.wrongLine, `seed=${seed} d=${d} ${m.error}`).toBeDefined()
          expect(m.correctLine, `seed=${seed} d=${d} ${m.error}`).toBeDefined()
        }
      }
    }
  }, 120_000)

  it('square roots: the numbers stay small (c²a ≤ 27 on top)', () => {
    each(ID.root, (p, where) => {
      const top = Number(String(p.meta?.num).replace(/\*?h$/, '') || '1')
      expect(top, where).toBeLessThanOrEqual(27)
    })
  }, 120_000)

  it('class conventions: full solutions open with the formula, and every part ends on a ∴ line', () => {
    const formula = "f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}"
    for (const skill of firstPrinciplesSkills) {
      each(skill.id, (p, where) => {
        for (const q of p.parts) {
          const last = q.steps[q.steps.length - 1]
          expect(last?.math ?? last?.text ?? '', `${where} part ${q.id}: ∴ line`).toMatch(/^\$?\\therefore/)
        }
        // the part that starts a whole first-principles solution writes the formula first
        const opener = skill.id === ID.poly || skill.id === ID.root || skill.id === ID.slope ? part(p, 'a') : skill.id === ID.error ? part(p, 'b') : null
        if (opener) expect(opener.steps[0]?.math, `${where}: formula first`).toBe(formula)
      })
    }
  }, 120_000)

  it('the practice set is about 20 minutes, and there is no lesson quiz', () => {
    if (!lesson.practice) throw new Error('lesson missing')
    // owner decision: no lesson quizzes (unit tests and the course exam replace them)
    expect('quiz' in lesson).toBe(false)
    let total = 0
    const builds = 40
    for (let b = 0; b < builds; b++) total += estimateMinutes(buildPracticeSet(lesson, { rng: createRng(1000 + b) }))
    const avg = total / builds
    expect(avg).toBeGreaterThan(17)
    expect(avg).toBeLessThan(22)
  }, 120_000)
})

describe('an inline limit of a bracket can wrap in a phone’s column', () => {
  // KaTeX ends a line only after a + or − outside \left…\right: "The line should be lim(−2x − h + 6)."
  // was one box, 18 px past a worksheet solution's column at 320 px
  it('is written with plain brackets in the solutions and the explanations of every skill', () => {
    const found: string[] = []
    let plain = 0
    for (const skill of firstPrinciplesSkills)
      for (const difficulty of DIFFICULTIES)
        for (const target of [undefined, ...skill.misconceptionIds])
          for (let seed = 1; seed <= 20; seed++) {
            const p = generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
            for (const part of p.parts)
              for (const text of [...part.steps.map((s) => s.text), ...part.misconceptions.map((m) => m.explanation)])
                for (const m of text.matchAll(/\$\$[\s\S]+?\$\$|\$([^$]+?)\$/g)) {
                  const inline = m[1]
                  if (inline === undefined) continue
                  if (/\\lim_\{h \\to 0\}\s*\\left\(.*[+-].*\\right\)/.test(inline) && found.length < 10) found.push(`${skill.id} seed ${seed} d${difficulty} ${target ?? ''}: ${inline}`)
                  if (/\\lim_\{h \\to 0\}\(/.test(inline)) plain++
                }
          }
    expect(found).toEqual([])
    // the find-the-error explanations and the limit-brackets one do have them
    expect(plain).toBeGreaterThan(0)
  }, 300_000)

  it('the root notation question’s part (b) names its bottom in a formula that wraps, in the prompt and the solution', () => {
    // "lim 3/(√(3x + 3h + 2) + √(3x + 2))" in the prompt was one 209 px box, and "h(√(…) + √(…))" in the
    // step one 229 px box: past a worksheet's column at 320 px
    for (let seed = 1; seed <= 20; seed++) {
      const b = part(generateWith(ID.notation, seed, { difficulty: 1, targetMisconception: 'wrong-conjugate' }), 'b')
      expect(b.prompt, `seed ${seed}`).toMatch(/has \$\d+\$ on top and \$\\sqrt\{[^$]+\} \+ \\sqrt\{[^$]+\}\$ on the bottom\./)
      expect(b.prompt, `seed ${seed}`).not.toContain('\\frac')
      expect(b.steps[0]?.text, `seed ${seed}`).toMatch(/the bottom was \$h\(\\sqrt\{/)
    }
  })
})
