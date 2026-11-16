/**
 * Checks for the skills of "The Number e" (../lessons/the-number-e.ts):
 *  - the contract src/engine/skills.contract.test.ts applies to every registered skill, run here on the
 *    skills directly (they work before they are registered): determinism, well-formed parts, the correct
 *    answer accepted, each misconception's wrong answer matched to it, every choice judged as labelled,
 *    blank and garbage input handled, the targeted misconception shown, and KaTeX for every string;
 *  - problem.meta (SymPy syntax) is a correct derivative: an independent central difference of meta.f
 *    matches meta.answer, and every expression part's answer evaluates to the same function;
 *  - multiple-choice parts: the right choice is right, every distractor is a different function;
 *  - error analysis: the student's shown answer is wrong and is recognised as the shown mistake;
 *  - his five board examples and the class's worksheet and test functions are never asked;
 *  - every part ends on a ∴ line; student text has no em dash or course code;
 *  - when the lesson file exists: it lists every skill, the practice is about 20 minutes, every rewatch
 *    link points inside its video, the callouts are ordered, 4-14 s and at most 2 lines, and the lesson's
 *    student text has no em dash (its notesDoc is checked in ../lessons/unit-3-notesDoc.test.ts).
 */
import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { checkPart, specToLatex } from '../../../engine/check'
import { compileExpression } from '../../../engine/parse'
import { createRng } from '../../../engine/rng'
import type { AnswerSpec, Difficulty, GenerateOptions, Problem, ProblemPart, Skill, StudentResponse } from '../../../engine/types'
import type { Lesson } from '../../types'
import { E_SKILL_IDS, theNumberESkills } from './the-number-e'

const LESSON_ID = 'mcv4u.u3.the-number-e'
/** The typing tip at the end of every stem (the answer box leaves a power after a first digit). */
const TYPE_POWER = 'Type the power of $e$ in brackets, like e^(3x).'
const SEEDS = 150
const MATH_SEEDS = 120
const DIFFICULTIES: Difficulty[] = [1, 2, 3]
/** Estimated length of the final video until the lesson file gives the real one (analysis: about 371 s). */
const EST_DURATION = 380

/** The lesson, once its file exists (the lesson author writes it alongside these skills). */
const lessonModules = import.meta.glob<Record<string, unknown>>('../lessons/the-number-e.ts', { eager: true })
const lesson = Object.values(lessonModules)
  .flatMap((m) => Object.values(m))
  .find((v): v is Lesson => typeof v === 'object' && v !== null && (v as { id?: unknown }).id === LESSON_ID)

/** Like engine/generate.ts generateWith, for a skill that may not be registered yet. */
function gen(skill: Skill, seed: number, opts: GenerateOptions = {}): Problem {
  const difficulty = opts.difficulty ?? 2
  const target = opts.targetMisconception && skill.misconceptionIds.includes(opts.targetMisconception) ? opts.targetMisconception : undefined
  const p = skill.generate(createRng(seed), target ? { difficulty, targetMisconception: target } : { difficulty })
  const out: Problem = { ...p, skillId: skill.id, seed, difficulty }
  if (target) out.targetMisconception = target
  else delete out.targetMisconception
  return out
}

const skillOf = (id: string): Skill => {
  const s = theNumberESkills.find((k) => k.id === id)
  if (!s) throw new Error(`missing skill ${id}`)
  return s
}

// ---------------------------------------------------------------------------
// The contract (src/engine/skills.contract.test.ts), applied to these skills
// ---------------------------------------------------------------------------

const rendered = new Set<string>()
function assertRenders(latex: string, where: string): void {
  if (rendered.has(latex)) return
  try {
    katex.renderToString(latex, { throwOnError: true, strict: 'ignore' })
  } catch (e) {
    throw new Error(`${where}: KaTeX cannot render ${JSON.stringify(latex)}: ${e instanceof Error ? e.message : String(e)}`)
  }
  rendered.add(latex)
}

function assertMarkdown(markdown: string, where: string): void {
  expect(typeof markdown, where).toBe('string')
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g
  let m: RegExpExecArray | null
  while ((m = re.exec(markdown)) !== null) assertRenders(m[1] ?? m[2] ?? '', where)
  expect(markdown.replace(re, '').includes('$'), `${where}: unbalanced $ in ${JSON.stringify(markdown)}`).toBe(false)
}

function nonFiniteNumbers(value: unknown, path = 'problem'): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${path} = ${value}`]
  if (Array.isArray(value)) return value.flatMap((v, i) => nonFiniteNumbers(v, `${path}[${i}]`))
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => nonFiniteNumbers(v, `${path}.${k}`))
  return []
}

function responseFor(spec: AnswerSpec): StudentResponse {
  switch (spec.kind) {
    case 'numeric':
    case 'expression':
    case 'set':
      return { kind: spec.kind, latex: specToLatex(spec) }
    case 'tuple':
      return { kind: 'tuple', latex: [...spec.latex] }
    case 'choice':
      return { kind: 'choice', choiceId: spec.choices.find((c) => c.correct)?.id ?? '' }
  }
}

function assertPart(part: ProblemPart, skill: Skill, where: string): void {
  expect(part.id, `${where}: part id`).toMatch(/\S/)
  assertMarkdown(part.prompt, `${where} prompt`)
  expect(part.steps.length, `${where}: steps`).toBeGreaterThan(0)
  for (const [i, step] of part.steps.entries()) {
    expect(step.text.trim(), `${where}: step ${i} text`).not.toBe('')
    assertMarkdown(step.text, `${where} step ${i}`)
    if (step.math !== undefined) assertRenders(step.math, `${where} step ${i} math`)
  }
  const ids = part.misconceptions.map((m) => m.id)
  expect(new Set(ids).size, `${where}: duplicate misconception ids`).toBe(ids.length)
  for (const m of part.misconceptions) {
    expect(skill.misconceptionIds, `${where}: misconception ${m.id} not declared on the skill`).toContain(m.id)
    assertMarkdown(m.label, `${where} misconception ${m.id} label`)
    assertMarkdown(m.explanation, `${where} misconception ${m.id} explanation`)
  }
  const answer = part.answer
  assertRenders(specToLatex(answer), `${where} answer`)
  if (answer.kind === 'choice') {
    expect(answer.choices.length, `${where}: choices`).toBeGreaterThanOrEqual(2)
    expect(answer.choices.filter((c) => c.correct).length, `${where}: exactly one correct choice`).toBe(1)
    expect(new Set(answer.choices.map((c) => c.id)).size, `${where}: choice ids unique`).toBe(answer.choices.length)
    expect(new Set(answer.choices.map((c) => c.label.trim())).size, `${where}: choice labels unique`).toBe(answer.choices.length)
    for (const c of answer.choices) {
      assertMarkdown(c.label, `${where} choice ${c.id}`)
      const r = checkPart(part, { kind: 'choice', choiceId: c.id })
      expect(r.correct, `${where}: choice ${c.id}`).toBe(c.correct)
      if (c.misconceptionId) {
        expect(ids, `${where}: choice ${c.id} misconception must be listed on the part`).toContain(c.misconceptionId)
        expect(r.misconception?.id, `${where}: choice ${c.id} misconception`).toBe(c.misconceptionId)
      }
    }
    for (const m of part.misconceptions) expect(m.wrongAnswer, `${where}: choice-part misconception ${m.id} must not have wrongAnswer`).toBeUndefined()
  }
  const correct = checkPart(part, responseFor(answer))
  expect(correct, `${where}: the correct answer (${specToLatex(answer)}) must be accepted`).toEqual({ partId: part.id, correct: true })
  for (const m of part.misconceptions) {
    if (!m.wrongAnswer) continue
    expect(m.wrongAnswer.kind, `${where}: ${m.id} wrongAnswer kind`).toBe(answer.kind)
    assertRenders(specToLatex(m.wrongAnswer), `${where} ${m.id} wrongAnswer`)
    const r = checkPart(part, responseFor(m.wrongAnswer))
    expect(r.correct, `${where}: misconception ${m.id}'s wrong answer ${specToLatex(m.wrongAnswer)} equals the correct answer`).toBe(false)
    expect(r.misconception?.id, `${where}: wrong answer ${specToLatex(m.wrongAnswer)} should match ${m.id}`).toBe(m.id)
  }
  expect(checkPart(part, null)).toMatchObject({ correct: false, generic: 'blank' })
  if (answer.kind === 'expression') expect(checkPart(part, { kind: 'expression', latex: '\\frac{' })).toMatchObject({ correct: false, generic: 'unparseable' })
}

function assertProblem(problem: Problem, skill: Skill, seed: number, difficulty: Difficulty, target: string | undefined): void {
  const where = `${skill.id} seed=${seed} d=${difficulty}${target ? ` target=${target}` : ''}`
  expect(problem.skillId, where).toBe(skill.id)
  expect(problem.difficulty, where).toBe(difficulty)
  expect(problem.targetMisconception, where).toBe(target)
  expect(nonFiniteNumbers(problem), `${where}: non-finite numbers`).toEqual([])
  expect(problem.parts.length, `${where}: parts`).toBeGreaterThan(0)
  expect(new Set(problem.parts.map((p) => p.id)).size, `${where}: part ids unique`).toBe(problem.parts.length)
  expect(problem.estSeconds, `${where}: estSeconds`).toBeGreaterThan(0)
  expect(problem.estSeconds, `${where}: estSeconds`).toBeLessThanOrEqual(15 * 60)
  expect(problem.stem.trim(), `${where}: stem`).not.toBe('')
  assertMarkdown(problem.stem, `${where} stem`)
  if (problem.hint !== undefined) assertMarkdown(problem.hint, `${where} hint`)
  expect(problem.video?.lessonId, `${where}: video lesson`).toBe(LESSON_ID)
  expect(problem.video?.t ?? -1, `${where}: video time`).toBeGreaterThanOrEqual(0)
  for (const part of problem.parts) assertPart(part, skill, `${where} part ${part.id}`)
  if (target) {
    const visible = problem.parts.some(
      (p) => p.misconceptions.some((m) => m.id === target) && (p.answer.kind !== 'choice' || p.answer.choices.some((c) => c.misconceptionId === target)),
    )
    expect(visible, `${where}: the targeted misconception must be present in the problem`).toBe(true)
  }
}

describe('the number e skills: the contract', () => {
  it('has six skills with unique ids, titles and declared misconceptions', () => {
    expect(theNumberESkills.map((s) => s.id)).toEqual(Object.values(E_SKILL_IDS))
    for (const s of theNumberESkills) {
      expect(s.lessonId).toBe(LESSON_ID)
      expect(s.title.trim()).not.toBe('')
      expect(s.description.trim()).not.toBe('')
      expect(new Set(s.misconceptionIds).size, s.id).toBe(s.misconceptionIds.length)
    }
  })

  for (const skill of theNumberESkills) {
    for (const difficulty of DIFFICULTIES) {
      it(`${skill.id} difficulty ${difficulty}: ${SEEDS} seeds × ${skill.misconceptionIds.length + 1} targets`, () => {
        for (const target of [undefined, ...skill.misconceptionIds]) {
          for (let seed = 1; seed <= SEEDS; seed++) {
            const opts = target ? { difficulty, targetMisconception: target } : { difficulty }
            const problem = gen(skill, seed, opts)
            expect(gen(skill, seed, opts), `${skill.id} seed=${seed} d=${difficulty} ${target ?? ''}: deterministic`).toEqual(problem)
            assertProblem(problem, skill, seed, difficulty, target)
          }
        }
      }, 180_000)
    }
  }
})

// ---------------------------------------------------------------------------
// The maths
// ---------------------------------------------------------------------------

type Fn = (x: number) => number

const fnCache = new Map<string, Fn>()
/** SymPy syntax ("(6*x + 7)*exp(3*x**2 + 7*x)") → a JS function of x. */
function fn(expr: string | number | boolean | undefined): Fn {
  if (typeof expr !== 'string') throw new Error(`meta expression missing: ${String(expr)}`)
  expect(expr, 'meta must be SymPy arithmetic in x with exp').toMatch(/^(?:[\dx+\-*/().\s]|exp)+$/)
  let f = fnCache.get(expr)
  if (!f) {
    f = new Function('x', `return (${expr.replace(/\bexp\(/g, 'Math.exp(')})`) as Fn
    fnCache.set(expr, f)
  }
  return f
}

const close = (a: number, b: number, tol = 1e-7): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

function pointsFor(part: ProblemPart): number[] {
  const a = part.answer
  const [lo, hi] = a.kind === 'expression' ? (a.sampleRange ?? [-3, 3]) : [-1, 1]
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

function exprLatex(q: ProblemPart): string {
  if (q.answer.kind !== 'expression') throw new Error(`part ${q.id}: expression part expected`)
  return q.answer.latex
}

function forEachProblem(id: string, body: (p: Problem, where: string) => void, seeds = MATH_SEEDS): void {
  const skill = skillOf(id)
  for (const d of DIFFICULTIES) {
    for (let seed = 1; seed <= seeds; seed++) body(gen(skill, seed, { difficulty: d }), `${skill.id} seed=${seed} d=${d}`)
  }
}

/** The right choice of a one-formula choice part equals `answer`; every other choice is a different function. */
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

describe('the number e skills: the maths', () => {
  it('rule: both parts are derivatives of their functions, and the answers match the meta', () => {
    forEachProblem(E_SKILL_IDS.rule, (p, where) => {
      const m = p.meta ?? {}
      for (const id of ['a', 'b'] as const) {
        const q = part(p, id)
        const pts = pointsFor(q)
        const ans = fn(m[`answer_${id}`])
        isDerivative(ans, fn(m[`f_${id}`]), pts, `${where} part ${id}`)
        sameFn(latexFn(exprLatex(q)), ans, pts, `${where} part ${id} latex`)
      }
      expect(p.stem, where).toBe(`Differentiate. Simplify final answers. ${TYPE_POWER}`)
    })
  }, 180_000)

  it('composition: y′ is the derivative, and only the right f and g give y = f(g(x))', () => {
    forEachProblem(E_SKILL_IDS.composition, (p, where) => {
      const m = p.meta ?? {}
      const q = part(p, 'b')
      const pts = pointsFor(q)
      isDerivative(fn(m.answer), fn(m.f), pts, where)
      sameFn(latexFn(exprLatex(q)), fn(m.answer), pts, `${where} latex`)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      for (const c of a.choices) {
        const mm = /^\$f\(x\) = ([^$]+)\$ and \$g\(x\) = ([^$]+)\$$/.exec(c.label)
        expect(mm, `${where}: choice label ${c.label}`).not.toBeNull()
        const f = latexFn(mm?.[1] ?? '')
        const g = latexFn(mm?.[2] ?? '')
        const composed: Fn = (x) => f(g(x))
        if (c.correct) {
          expect(mm?.[1]).toBe('e^{x}')
          sameFn(composed, fn(m.f), pts, `${where} right f and g`)
        } else differentFn(composed, fn(m.f), pts, `${where} choice ${c.id}`)
      }
    })
  }, 180_000)

  it('leibniz: y′ is the derivative, and the right set-up starts y′ = d(e^…)/d(…)', () => {
    forEachProblem(E_SKILL_IDS.leibniz, (p, where) => {
      const m = p.meta ?? {}
      const q = part(p, 'b')
      const pts = pointsFor(q)
      isDerivative(fn(m.answer), fn(m.f), pts, where)
      sameFn(latexFn(exprLatex(q)), fn(m.answer), pts, `${where} latex`)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      expect(a.choices.find((c) => c.correct)?.label ?? '', where).toMatch(/^\$y' = \\frac\{d\\left\(e\^\{/)
    })
  }, 180_000)

  it('product: y′ is the derivative, and part (b) offers exactly one correct factored form', () => {
    forEachProblem(E_SKILL_IDS.product, (p, where) => {
      const m = p.meta ?? {}
      const q = part(p, 'a')
      const pts = pointsFor(q)
      isDerivative(fn(m.answer), fn(m.f), pts, where)
      sameFn(fn(m.factored), fn(m.answer), pts, `${where} factored`)
      sameFn(latexFn(exprLatex(q)), fn(m.answer), pts, `${where} latex`)
      choicesAgainst(part(p, 'b'), fn(m.answer), pts, where)
      expect(p.stem, where).toMatch(/^Differentiate \$y = .+\$\. Express the final answer in factored form\. /)
      expect(p.stem.endsWith(` ${TYPE_POWER}`), where).toBe(true)
    })
  }, 180_000)

  it("second derivative: y′ and y″ are the first and second derivatives, and the factored form is y″", () => {
    forEachProblem(E_SKILL_IDS.secondDerivative, (p, where) => {
      const m = p.meta ?? {}
      const qa = part(p, 'a')
      const qb = part(p, 'b')
      const pts = pointsFor(qb)
      isDerivative(fn(m.answer_a), fn(m.f), pts, `${where} y'`)
      isDerivative(fn(m.answer), fn(m.answer_a), pts, `${where} y''`)
      sameFn(fn(m.factored), fn(m.answer), pts, `${where} factored`)
      sameFn(latexFn(exprLatex(qa)), fn(m.answer_a), pts, `${where} latex a`)
      sameFn(latexFn(exprLatex(qb)), fn(m.answer), pts, `${where} latex b`)
      expect(qb.steps[qb.steps.length - 1]?.math ?? '', where).toBe(`\\therefore y'' = ${exprLatex(qb)}`)
    })
  }, 180_000)

  it('error analysis: the shown work is wrong, recognised in part (b), and "no mistake" maps to it', () => {
    forEachProblem(E_SKILL_IDS.errorAnalysis, (p, where) => {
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

  it('every part ends on a ∴ line', () => {
    for (const skill of theNumberESkills) {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= 40; seed++) {
          const p = gen(skill, seed, { difficulty: d })
          for (const q of p.parts) {
            const last = q.steps[q.steps.length - 1]
            expect(last?.math ?? last?.text ?? '', `${skill.id} seed=${seed} d=${d} part ${q.id}`).toMatch(/^\$?\\therefore/)
          }
        }
      }
    }
  }, 120_000)
})

describe('the number e skills: never his examples or the handout functions', () => {
  // the video's five board examples, the Day 1 handout, the curriculum doc's parallels, the e items of the Unit 3
  // tests, and the functions of the lesson notes' quick checks (so the notes never show a practice answer)
  const LISTED: [string, Fn][] = [
    ['e^(8x)', (x) => Math.exp(8 * x)],
    ['e^(x²)', (x) => Math.exp(x * x)],
    ['e^(3x² + 7x)', (x) => Math.exp(3 * x * x + 7 * x)],
    ['x²e^(−x)', (x) => x * x * Math.exp(-x)],
    ['xe^(2x)', (x) => x * Math.exp(2 * x)],
    ['e^(4x)', (x) => Math.exp(4 * x)],
    ['e^(4x² + 5x)', (x) => Math.exp(4 * x * x + 5 * x)],
    ['3e^(x⁴)', (x) => 3 * Math.exp(x ** 4)],
    ['e^(x⁴)', (x) => Math.exp(x ** 4)],
    ['5x³e^(2x)', (x) => 5 * x ** 3 * Math.exp(2 * x)],
    ['3e^(x³)', (x) => 3 * Math.exp(x ** 3)],
    ['e^(x³)', (x) => Math.exp(x ** 3)],
    ['e^(2x)(3 − x)', (x) => Math.exp(2 * x) * (3 - x)],
    ['−5e^(x²)', (x) => -5 * Math.exp(x * x)],
    ['e^(4x)(5 − 2x)', (x) => Math.exp(4 * x) * (5 - 2 * x)],
    ['2x³e^(6x − 7)', (x) => 2 * x ** 3 * Math.exp(6 * x - 7)],
    // the functions of the lesson notes' quick checks
    ['e^x', (x) => Math.exp(x)],
    ['e^(−x)', (x) => Math.exp(-x)],
    ['e^(−8x)', (x) => Math.exp(-8 * x)],
    ['e^(6x³)', (x) => Math.exp(6 * x ** 3)],
    ['e^(x⁵)', (x) => Math.exp(x ** 5)],
    ['e^(6x² − 5x)', (x) => Math.exp(6 * x * x - 5 * x)],
    ['x³e^(7x)', (x) => x ** 3 * Math.exp(7 * x)],
    ['xe^(−10x)', (x) => x * Math.exp(-10 * x)],
    ['3xe^(2x)', (x) => 3 * x * Math.exp(2 * x)],
  ]
  const PTS = [0.35, 0.6, 0.9, 1.2]
  it('no generated function equals one of them', () => {
    for (const skill of theNumberESkills) {
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= MATH_SEEDS; seed++) {
          const p = gen(skill, seed, { difficulty: d })
          for (const f of String(p.meta?.f ?? '').split(' ; ')) {
            const g = fn(f)
            for (const [name, h] of LISTED) expect(PTS.every((x) => close(g(x), h(x), 1e-9)), `${skill.id} seed=${seed} d=${d}: asks ${name}`).toBe(false)
          }
        }
      }
    }
  }, 180_000)
})

describe('the number e skills: wording, categories and video links', () => {
  /** Every string a student can read in a problem. */
  function studentText(p: Problem): string[] {
    const out = [p.stem, p.hint ?? '', p.video?.label ?? '']
    for (const q of p.parts) {
      out.push(q.prompt, ...q.steps.flatMap((s) => [s.text, s.math ?? '']), ...q.misconceptions.flatMap((m) => [m.label, m.explanation]))
      if (q.answer.kind === 'choice') out.push(...q.answer.choices.map((c) => c.label))
    }
    return out
  }

  it('student text has no em dash, course code or emoji', () => {
    for (const skill of theNumberESkills) {
      for (const s of [skill.title, skill.description]) expect(s, skill.id).not.toMatch(/—|mcv|4u/i)
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (const d of DIFFICULTIES) {
          for (let seed = 1; seed <= 6; seed++) {
            const p = gen(skill, seed, target ? { difficulty: d, targetMisconception: target } : { difficulty: d })
            for (const s of studentText(p)) {
              expect(s, `${skill.id} seed=${seed} d=${d}`).not.toMatch(/—|mcv|4u/i)
              expect(s, `${skill.id} seed=${seed} d=${d}`).not.toMatch(/\p{Extended_Pictographic}/u)
            }
          }
        }
      }
    }
  }, 120_000)

  it('every skill has one category and one mark value', () => {
    for (const skill of theNumberESkills) {
      const probs = DIFFICULTIES.flatMap((d) => [1, 2, 3, 4, 5].map((seed) => gen(skill, seed, { difficulty: d })))
      expect(new Set(probs.map((p) => `${p.category}|${p.marks}`)).size, skill.id).toBe(1)
      expect(['KU', 'APP', 'TH', 'COM'], skill.id).toContain(probs[0]?.category)
    }
  })

  it('every rewatch link points inside the video', () => {
    const end = lesson?.video?.durationSec ?? EST_DURATION
    for (const skill of theNumberESkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (const d of DIFFICULTIES) {
          const p = gen(skill, 3, target ? { difficulty: d, targetMisconception: target } : { difficulty: d })
          expect(p.video?.lessonId).toBe(LESSON_ID)
          expect(p.video?.t ?? -1).toBeGreaterThanOrEqual(0)
          expect(p.video?.t ?? Infinity, `${skill.id} ${target ?? ''}`).toBeLessThan(end)
        }
      }
    }
  })
})

describe.skipIf(!lesson)('the number e lesson', () => {
  const l = lesson as Lesson
  const skillIds = new Set(theNumberESkills.map((s) => s.id))
  const est = (skillId: string, d: Difficulty) => gen(skillOf(skillId), 1, { difficulty: d }).estSeconds

  it('lists every skill, and its practice only its own', () => {
    expect(new Set([...l.skills, ...(l.heldBackSkills ?? [])])).toEqual(skillIds)
    for (const item of l.practice?.items ?? []) expect(skillIds.has(item.skillId), item.skillId).toBe(true)
  })

  it('practice is about 20 minutes, uses every skill and reaches difficulty 3', () => {
    const slots = (l.practice?.items ?? []).flatMap((item) => Array.from({ length: item.count }, () => ({ skillId: item.skillId, d: (item.difficulty ?? 2) as Difficulty })))
    const minutes = slots.reduce((s, x) => s + est(x.skillId, x.d), 0) / 60
    expect(minutes).toBeGreaterThanOrEqual(18)
    expect(minutes).toBeLessThanOrEqual(22)
    expect(new Set(slots.map((s) => s.skillId))).toEqual(new Set(l.skills))
    expect(slots.some((s) => s.d === 3)).toBe(true)
  })

  it('has no lesson quiz', () => {
    expect('quiz' in l).toBe(false)
  })

  it('callouts are ordered, 4-14 s, at most 2 lines and inside the video; chapters are in order', () => {
    const v = l.video
    const callouts = v?.callouts ?? []
    expect(callouts.length).toBeGreaterThan(0)
    let last = -1
    for (const c of callouts) {
      const where = `callout at ${c.t}`
      expect(c.t, `${where}: ordered, no overlap`).toBeGreaterThanOrEqual(last)
      expect(c.until, where).toBeGreaterThan(c.t)
      expect(c.until, where).toBeLessThanOrEqual(v?.durationSec ?? 0)
      expect(c.until - c.t, where).toBeGreaterThanOrEqual(4)
      expect(c.until - c.t, where).toBeLessThanOrEqual(14)
      expect(c.text.split('\n').length, where).toBeLessThanOrEqual(2)
      assertMarkdown(c.text, where)
      last = c.until
    }
    const ts = (v?.chapters ?? []).map((c) => c.t)
    expect(ts[0]).toBe(0)
    expect([...ts].sort((a, b) => a - b)).toEqual(ts)
    expect(ts[ts.length - 1] ?? Infinity).toBeLessThan(v?.durationSec ?? 0)
  })

  it('student-visible lesson text has no em dash, emoji or course code', () => {
    const v = l.video
    const visible = [l.title, l.summary, l.notes ?? '', ...(l.goals ?? []), ...(v?.chapters ?? []).map((c) => c.title), ...(v?.callouts ?? []).map((c) => c.text), JSON.stringify(l.notesDoc ?? [])].join('\n')
    expect(visible).not.toMatch(/—/)
    expect(visible).not.toMatch(/\p{Extended_Pictographic}/u)
    expect(visible).not.toMatch(/mcv|4u/i)
  })
})
