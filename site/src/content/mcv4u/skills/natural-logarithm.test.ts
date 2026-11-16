/**
 * Checks for the natural-logarithm skills. They run the generators directly (not through the registry),
 * so they work before the skills are registered; once registered, src/engine/skills.contract.test.ts
 * runs the same contract with 150 seeds.
 *  - the engine contract: determinism, the right answer accepted, every wrong answer matched to its own
 *    misconception, the targeted misconception present, valid choices, KaTeX renders everything;
 *  - problem.meta (SymPy syntax) is a correct derivative (independent central difference), and every
 *    answer, choice and worked line evaluates to the right function;
 *  - error analysis: the shown work is wrong, recognised in part (b), and "no mistake" maps to it;
 *  - his board examples and the class's worksheet functions are never asked;
 *  - every part ends on a ∴ line; student text has no em dashes, course codes or emojis;
 *  - the lesson: practice of about 20 minutes over every skill, an extension lesson, callouts and rewatch
 *    links inside the video, and the callouts that the feedback relies on.
 */
import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { checkPart } from '../../../engine/api'
import { specToLatex } from '../../../engine/check'
import { compileExpression } from '../../../engine/parse'
import { createRng } from '../../../engine/rng'
import type { AnswerSpec, Difficulty, Problem, ProblemPart, Skill, StudentResponse } from '../../../engine/types'
import { naturalLogarithm as lesson } from '../lessons/natural-logarithm'
import { LN_SKILL_IDS, lnSkills } from './natural-logarithm'

const LESSON_ID = 'mcv4u.u3.natural-logarithm'
/** LN_SEEDS=150 matches the registry's contract test (slower). */
const SEEDS = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.LN_SEEDS ?? 60)
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

/** Same as engine/generate's generateWith, without the registry lookup. */
function gen(skill: Skill, seed: number, difficulty: Difficulty, target?: string): Problem {
  const opts = target ? { difficulty, targetMisconception: target } : { difficulty }
  const p = skill.generate(createRng(seed), opts)
  const out: Problem = { ...p, skillId: skill.id, seed, difficulty }
  if (target) out.targetMisconception = target
  else delete out.targetMisconception
  return out
}

const skillById = (id: string): Skill => {
  const s = lnSkills.find((k) => k.id === id)
  if (!s) throw new Error(`missing skill ${id}`)
  return s
}

function forEachProblem(id: string, body: (p: Problem, where: string) => void, seeds = SEEDS): void {
  const skill = skillById(id)
  for (const d of DIFFICULTIES) {
    for (const target of [undefined, ...skill.misconceptionIds]) {
      for (let seed = 1; seed <= seeds; seed++) body(gen(skill, seed, d, target), `${id} seed=${seed} d=${d}${target ? ` target=${target}` : ''}`)
    }
  }
}

// ---------------------------------------------------------------------------
// numeric helpers
// ---------------------------------------------------------------------------

type Fn = (x: number) => number

const fnCache = new Map<string, Fn>()
/** SymPy syntax ("log(4*x**3)/(1*x**2)") → a JS function of x. */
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

function pointsFor(part: ProblemPart): number[] {
  const a = part.answer
  const [lo, hi] = a.kind === 'expression' ? (a.sampleRange ?? [-3, 3]) : [0.5, 2]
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

// ---------------------------------------------------------------------------
// contract (as in src/engine/skills.contract.test.ts)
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
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g
  let m: RegExpExecArray | null
  while ((m = re.exec(markdown)) !== null) assertRenders(m[1] ?? m[2] ?? '', where)
  expect(markdown.replace(re, '').includes('$'), `${where}: unbalanced $ in ${JSON.stringify(markdown)}`).toBe(false)
}

function responseFor(spec: AnswerSpec): StudentResponse {
  switch (spec.kind) {
    case 'choice':
      return { kind: 'choice', choiceId: spec.choices.find((c) => c.correct)?.id ?? '' }
    case 'tuple':
      return { kind: 'tuple', latex: [...spec.latex] }
    default:
      return { kind: spec.kind, latex: specToLatex(spec) }
  }
}

function assertPart(q: ProblemPart, skill: Skill, where: string): void {
  assertMarkdown(q.prompt, `${where} prompt`)
  expect(q.steps.length, `${where}: steps`).toBeGreaterThan(0)
  for (const [i, step] of q.steps.entries()) {
    expect(step.text.trim(), `${where}: step ${i} text`).not.toBe('')
    assertMarkdown(step.text, `${where} step ${i}`)
    if (step.math !== undefined) assertRenders(step.math, `${where} step ${i} math`)
  }
  const ids = q.misconceptions.map((m) => m.id)
  expect(new Set(ids).size, `${where}: duplicate misconception ids`).toBe(ids.length)
  for (const m of q.misconceptions) {
    expect(skill.misconceptionIds, `${where}: ${m.id} not declared on the skill`).toContain(m.id)
    assertMarkdown(m.label, `${where} ${m.id} label`)
    assertMarkdown(m.explanation, `${where} ${m.id} explanation`)
  }
  const answer = q.answer
  assertRenders(specToLatex(answer), `${where} answer`)
  if (answer.kind === 'choice') {
    expect(answer.choices.filter((c) => c.correct).length, `${where}: one correct choice`).toBe(1)
    expect(new Set(answer.choices.map((c) => c.label.trim())).size, `${where}: unique labels`).toBe(answer.choices.length)
    for (const c of answer.choices) {
      assertMarkdown(c.label, `${where} choice ${c.id}`)
      const r = checkPart(q, { kind: 'choice', choiceId: c.id })
      expect(r.correct, `${where}: choice ${c.id}`).toBe(c.correct)
      if (c.misconceptionId) {
        expect(ids, `${where}: choice ${c.id} misconception listed`).toContain(c.misconceptionId)
        expect(r.misconception?.id, `${where}: choice ${c.id} misconception`).toBe(c.misconceptionId)
      }
    }
    for (const m of q.misconceptions) expect(m.wrongAnswer, `${where}: choice-part ${m.id} has no wrongAnswer`).toBeUndefined()
  }
  expect(checkPart(q, responseFor(answer)), `${where}: correct answer accepted`).toEqual({ partId: q.id, correct: true })
  for (const m of q.misconceptions) {
    if (!m.wrongAnswer) continue
    assertRenders(specToLatex(m.wrongAnswer), `${where} ${m.id} wrongAnswer`)
    const r = checkPart(q, responseFor(m.wrongAnswer))
    expect(r.correct, `${where}: ${m.id}'s wrong answer must be wrong`).toBe(false)
    expect(r.misconception?.id, `${where}: ${specToLatex(m.wrongAnswer)} should match ${m.id}`).toBe(m.id)
  }
  expect(checkPart(q, null)).toMatchObject({ correct: false, generic: 'blank' })
  if (answer.kind === 'expression') expect(checkPart(q, { kind: 'expression', latex: '\\frac{' })).toMatchObject({ correct: false, generic: 'unparseable' })
}

describe('natural-log skills: engine contract', () => {
  for (const skill of lnSkills) {
    it(`${skill.id}: ${SEEDS} seeds × 3 difficulties × every target`, () => {
      expect(skill.lessonId).toBe(LESSON_ID)
      expect(new Set(skill.misconceptionIds).size).toBe(skill.misconceptionIds.length)
      forEachProblem(skill.id, (p, where) => {
        const d = p.difficulty
        expect(gen(skill, p.seed, d, p.targetMisconception), `${where}: deterministic`).toEqual(p)
        expect(p.estSeconds).toBeGreaterThan(0)
        expect(p.estSeconds).toBeLessThanOrEqual(15 * 60)
        assertMarkdown(p.stem, `${where} stem`)
        if (p.hint !== undefined) assertMarkdown(p.hint, `${where} hint`)
        expect(p.video?.lessonId, where).toBe(LESSON_ID)
        expect(p.video?.t ?? -1, where).toBeGreaterThanOrEqual(0)
        // the rendered video is 341.4 s long (media/edl/natural-logarithm.render.json)
        expect(p.video?.t ?? Infinity, where).toBeLessThan(341.4)
        expect(new Set(p.parts.map((q) => q.id)).size, `${where}: part ids`).toBe(p.parts.length)
        for (const q of p.parts) assertPart(q, skill, `${where} part ${q.id}`)
        if (p.targetMisconception) {
          const t = p.targetMisconception
          const visible = p.parts.some((q) => q.misconceptions.some((m) => m.id === t) && (q.answer.kind !== 'choice' || q.answer.choices.some((c) => c.misconceptionId === t)))
          expect(visible, `${where}: target present`).toBe(true)
        }
      })
    }, 180_000)
  }
})

// ---------------------------------------------------------------------------
// the maths
// ---------------------------------------------------------------------------

/** Each "= …" piece of a worked line whose left side is this part's own unknown (or empty). */
function answerPieces(math: string, lhsNames: readonly string[]): string[] {
  const body = math.replace(/^\\therefore\s*/, '').trim()
  const pieces = body.split('=').map((s) => s.trim())
  const lhs = pieces[0] ?? ''
  if (!lhsNames.includes(lhs)) return []
  return pieces.slice(1).filter((s) => s !== '' && !s.includes('d\\left'))
}

const LHS: Record<string, string> = { "f'(x) =": "f'(x)", "h'(x) =": "h'(x)", "y' =": "y'", '\\frac{dy}{dx} =': '\\frac{dy}{dx}' }

function linesAgainst(q: ProblemPart, expected: Fn, lhs: string, pts: number[], where: string): void {
  for (const [i, step] of q.steps.entries()) {
    if (!step.math) continue
    for (const piece of answerPieces(step.math, ['', lhs])) sameFn(latexFn(piece), expected, pts, `${where} step ${i}: ${piece}`)
  }
}

describe('natural-log skills: the maths', () => {
  it('Leibniz: dy/dx = n/x is the derivative, and every worked line agrees', () => {
    forEachProblem(LN_SKILL_IDS.leibniz, (p, where) => {
      const m = p.meta ?? {}
      const q = part(p, 'b')
      const pts = pointsFor(q)
      isDerivative(fn(m.answer), fn(m.f), pts, where)
      if (q.answer.kind !== 'expression') throw new Error('expression part expected')
      sameFn(latexFn(q.answer.latex), fn(m.answer), pts, `${where} latex`)
      linesAgainst(q, fn(m.answer), '\\frac{dy}{dx}', pts, where)
      expect(String(m.f), where).toMatch(/^log\(\d\*x\*\*\d\)$/)
    }, 30)
  }, 180_000)

  it('ln of a polynomial: the answer is p′/p and every worked line agrees', () => {
    forEachProblem(LN_SKILL_IDS.chain, (p, where) => {
      const m = p.meta ?? {}
      const q = part(p, 'a')
      const pts = pointsFor(q)
      isDerivative(fn(m.answer), fn(m.f), pts, where)
      if (q.answer.kind !== 'expression') throw new Error('expression part expected')
      sameFn(latexFn(q.answer.latex), fn(m.answer), pts, `${where} latex`)
      linesAgainst(q, fn(m.answer), "f'(x)", pts, where)
    }, 30)
  }, 180_000)

  it("quotient: f′ and h′ are right, and every worked line agrees", () => {
    forEachProblem(LN_SKILL_IDS.quotient, (p, where) => {
      const m = p.meta ?? {}
      const a = part(p, 'a')
      const b = part(p, 'b')
      const pts = pointsFor(b)
      isDerivative(fn(m.answer), fn(m.f), pts, where)
      const top = String(m.f).split('/(')[0] as string
      isDerivative(fn(m.f_prime), fn(top), pts, `${where} f'`)
      if (a.answer.kind !== 'expression' || b.answer.kind !== 'expression') throw new Error('expression parts expected')
      sameFn(latexFn(a.answer.latex), fn(m.f_prime), pts, `${where} (a) latex`)
      sameFn(latexFn(b.answer.latex), fn(m.answer), pts, `${where} (b) latex`)
      linesAgainst(a, fn(m.f_prime), "f'(x)", pts, `${where} (a)`)
      linesAgainst(b, fn(m.answer), "h'(x)", pts, `${where} (b)`)
    }, 30)
  }, 180_000)

  it('ln of a product: y′ is right, the right first step is y′, the others are not', () => {
    forEachProblem(LN_SKILL_IDS.productInside, (p, where) => {
      const m = p.meta ?? {}
      const a = part(p, 'a')
      const b = part(p, 'b')
      const pts = pointsFor(b)
      const ans = fn(m.answer)
      isDerivative(ans, fn(m.f), pts, where)
      if (b.answer.kind !== 'expression' || a.answer.kind !== 'choice') throw new Error('choice then expression expected')
      sameFn(latexFn(b.answer.latex), ans, pts, `${where} latex`)
      for (const c of a.answer.choices) {
        const line = /^\$y' = (.+)\$$/.exec(c.label.trim())?.[1] ?? ''
        if (c.correct) sameFn(latexFn(line), ans, pts, `${where} correct choice`)
        else differentFn(latexFn(line), ans, pts, `${where} choice ${c.misconceptionId}`)
      }
      linesAgainst(a, ans, "y'", pts, `${where} (a)`)
      linesAgainst(b, ans, "y'", pts, `${where} (b)`)
      // part (b): forgot-inner is one over the inside alone, forgot-outer is the inside's derivative alone
      const inside: Fn = (x) => Math.exp(fn(m.f)(x))
      const wrongOf = (id: string): Fn => {
        const w = b.misconceptions.find((mm) => mm.id === id)?.wrongAnswer
        if (!w || w.kind !== 'expression') throw new Error(`${where}: no ${id} wrong answer`)
        return latexFn(w.latex)
      }
      sameFn(wrongOf('forgot-inner'), (x) => 1 / inside(x), pts, `${where} forgot-inner`)
      sameFn(wrongOf('forgot-outer'), (x) => inside(x) * ans(x), pts, `${where} forgot-outer`)
    }, 30)
  }, 180_000)

  it('error analysis: the shown work is wrong, recognised in part (b), and "no mistake" maps to it', () => {
    forEachProblem(LN_SKILL_IDS.errorAnalysis, (p, where) => {
      const m = p.meta ?? {}
      const b = part(p, 'b')
      const pts = pointsFor(b)
      isDerivative(fn(m.answer), fn(m.f), pts, where)
      if (b.answer.kind !== 'expression') throw new Error('expression part expected')
      sameFn(latexFn(b.answer.latex), fn(m.answer), pts, `${where} latex`)
      const shown = String(m.shown_wrong)
      differentFn(latexFn(shown), fn(m.answer), pts, `${where} shown answer`)
      const r = checkPart(b, { kind: 'expression', latex: shown })
      expect(r.correct, where).toBe(false)
      expect(r.misconception?.id, `${where}: shown error recognised`).toBe(m.error)
      const a = part(p, 'a').answer
      if (a.kind !== 'choice') throw new Error('part a must be a choice')
      expect(a.choices.find((c) => /no mistake/i.test(c.label))?.misconceptionId).toBe(m.error)
      if (p.targetMisconception) expect(m.error).toBe(p.targetMisconception)
      const lhs = (LHS[b.answer.prefixLatex ?? ''] ?? '') as string
      linesAgainst(b, fn(m.answer), lhs, pts, `${where} (b)`)
    }, 30)
  }, 180_000)

  it('every part ends on a ∴ line, and categories and marks are fixed per skill', () => {
    for (const skill of lnSkills) {
      const kinds = new Set<string>()
      for (const d of DIFFICULTIES) {
        for (let seed = 1; seed <= 40; seed++) {
          const p = gen(skill, seed, d)
          kinds.add(`${p.category}|${p.marks}`)
          for (const q of p.parts) {
            const last = q.steps[q.steps.length - 1]
            expect(last?.math ?? last?.text ?? '', `${skill.id} seed=${seed} d=${d} part ${q.id}`).toMatch(/^\$?\\therefore/)
          }
        }
      }
      expect(kinds.size, skill.id).toBe(1)
      expect(['KU', 'APP', 'TH', 'COM']).toContain([...kinds][0]?.split('|')[0])
    }
  }, 120_000)
})

// ---------------------------------------------------------------------------
// never his examples or the class's functions
// ---------------------------------------------------------------------------

describe('natural-log skills: never his examples or the handout functions', () => {
  const ln = Math.log
  const LISTED: [string, Fn][] = [
    ['board ln 8x', (x) => ln(8 * x)],
    ['board ln(5x³ + 3x + 1)', (x) => ln(5 * x ** 3 + 3 * x + 1)],
    ['board ln(2x³)/x²', (x) => ln(2 * x ** 3) / x ** 2],
    ['board ln(xe^(2x))', (x) => ln(x) + 2 * x],
    ["Example 3's f, ln(2x³)", (x) => ln(2 * x ** 3)],
    ['Day 2 ln(5x)', (x) => ln(5 * x)],
    ['a test parallel ln(7x)', (x) => ln(7 * x)],
    ['Day 2 ln(x² + 5x + 2)', (x) => ln(x * x + 5 * x + 2)],
    ['Day 2 ln(5x³ + 7x)', (x) => ln(5 * x ** 3 + 7 * x)],
    ['test ln(2x⁵ + 7x)', (x) => ln(2 * x ** 5 + 7 * x)],
    ['Day 2 (ln x²)/(3x)', (x) => ln(x * x) / (3 * x)],
    ['test ln(x² + 2x)', (x) => ln(x * x + 2 * x)],
    ['test ln(x² − 1)', (x) => ln(x * x - 1)],
  ]
  const PTS = [1.6, 2.1, 2.7, 3.3]
  it('no generated function equals one of them', () => {
    for (const skill of lnSkills) {
      forEachProblem(
        skill.id,
        (p, where) => {
          const g = fn(p.meta?.f)
          for (const [name, h] of LISTED) {
            const pts = PTS.filter((x) => Number.isFinite(g(x)) && Number.isFinite(h(x)))
            expect(pts.length > 0 && pts.every((x) => close(g(x), h(x), 1e-9)), `${where}: asks ${name}`).toBe(false)
          }
        },
        40,
      )
    }
  }, 180_000)
})

// ---------------------------------------------------------------------------
// student-facing text
// ---------------------------------------------------------------------------

describe('natural-log skills: wording', () => {
  it('no em dashes, course codes, city names or emojis in anything a student reads', () => {
    const bad = /—|MCV4U|mcv4u|Mississauga|Brampton|Toronto|Peel|Ontario|\p{Extended_Pictographic}/u
    const texts = (p: Problem): string[] => [
      p.stem,
      p.hint ?? '',
      p.video?.label ?? '',
      ...p.parts.flatMap((q) => [
        q.prompt,
        ...q.steps.flatMap((s) => [s.text, s.math ?? '']),
        ...q.misconceptions.flatMap((m) => [m.label, m.explanation]),
        ...(q.answer.kind === 'choice' ? q.answer.choices.map((c) => c.label) : []),
      ]),
    ]
    for (const skill of lnSkills) {
      expect(`${skill.title} ${skill.description}`, skill.id).not.toMatch(bad)
      forEachProblem(skill.id, (p, where) => {
        for (const t of texts(p)) expect(t, where).not.toMatch(bad)
      }, 8)
    }
  }, 120_000)

  it('tips that are not in the video say so', () => {
    for (const d of DIFFICULTIES) {
      for (let seed = 1; seed <= 40; seed++) {
        const p = gen(skillById(LN_SKILL_IDS.chain), seed, d)
        for (const s of part(p, 'a').steps) if (/factored form/.test(s.text)) expect(s.text).toMatch(/From us \(not in the video\)/)
      }
    }
  })
})

// ---------------------------------------------------------------------------
// the lesson
// ---------------------------------------------------------------------------

describe('natural-log lesson', () => {
  const skillIds = new Set(lnSkills.map((s) => s.id))
  const est = (skillId: string, d: Difficulty): number => gen(skillById(skillId), 1, d).estSeconds

  it('lists every skill, and its practice only its own; it is a ready extension lesson', () => {
    expect(lesson.id).toBe(LESSON_ID)
    expect(lesson.status).toBe('ready')
    expect(new Set([...lesson.skills, ...(lesson.heldBackSkills ?? [])])).toEqual(skillIds)
    for (const it of lesson.practice?.items ?? []) expect(skillIds.has(it.skillId), it.skillId).toBe(true)
    expect(lesson.extension).toBe(true)
    expect('quiz' in lesson).toBe(false)
  })

  it('practice is about 20 minutes, uses every skill and reaches difficulty 3', () => {
    const slots = (lesson.practice?.items ?? []).flatMap((it) => Array.from({ length: it.count }, () => ({ skillId: it.skillId, d: (it.difficulty ?? 2) as Difficulty })))
    const minutes = slots.reduce((s, x) => s + est(x.skillId, x.d), 0) / 60
    expect(minutes).toBeGreaterThanOrEqual(18)
    expect(minutes).toBeLessThanOrEqual(22)
    expect(new Set(slots.map((s) => s.skillId))).toEqual(new Set(lesson.skills))
    expect(slots.some((s) => s.d === 3)).toBe(true)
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
      for (const m of c.text.matchAll(/\$([^$]+?)\$/g)) expect(() => katex.renderToString(m[1] ?? '', { throwOnError: true, strict: 'ignore' }), c.text).not.toThrow()
      last = c.until
    }
    const ts = (v?.chapters ?? []).map((c) => c.t)
    expect([...ts].sort((a, b) => a - b)).toEqual(ts)
    expect(ts[ts.length - 1] ?? Infinity).toBeLessThan(v?.durationSec ?? 0)
  })

  it('has the callouts the feedback relies on: dy/dx on the left in Example 1, "plus" in Example 4', () => {
    const chapters = lesson.video?.chapters ?? []
    const callouts = lesson.video?.callouts ?? []
    const inChapter = (i: number) => callouts.filter((c) => c.kind === 'correction' && c.t >= (chapters[i]?.t ?? Infinity) && c.t < (chapters[i + 1]?.t ?? Infinity))
    expect(chapters[2]?.title).toMatch(/^Example 1/)
    expect(inChapter(2).some((c) => c.text.includes('\\dfrac{dy}{dx}') && /not \$y\$/.test(c.text))).toBe(true)
    expect(chapters[5]?.title).toMatch(/^Example 4/)
    expect(inChapter(5).some((c) => /\*\*plus\*\*/.test(c.text))).toBe(true)
  })

  it('every rewatch link points inside the video', () => {
    for (const skill of lnSkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        const p = gen(skill, 3, 2, target)
        expect(p.video?.lessonId).toBe(lesson.id)
        expect(p.video?.t ?? -1).toBeGreaterThanOrEqual(0)
        expect(p.video?.t ?? Infinity).toBeLessThan(lesson.video?.durationSec ?? 0)
      }
    }
  })

  it('what students read has no em dashes, course codes, city names or emojis, and no log laws in the summary', () => {
    const bad = /—|MCV4U|mcv4u|Mississauga|Brampton|Toronto|Peel|\p{Extended_Pictographic}/u
    const v = lesson.video
    const visible = [
      lesson.title,
      lesson.summary,
      lesson.notes ?? '',
      ...(lesson.goals ?? []),
      ...(v?.chapters ?? []).map((c) => c.title),
      ...(v?.callouts ?? []).map((c) => c.text),
      JSON.stringify(lesson.notesDoc ?? []),
    ]
    for (const t of visible) expect(t).not.toMatch(bad)
    expect(lesson.summary).not.toMatch(/log law|inverse/i)
    expect(lesson.notes ?? '').toMatch(/From us \(not in the video\)/)
  })
})
