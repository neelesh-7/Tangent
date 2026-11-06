/**
 * Lesson-specific checks for the power-rule skills (the generic contract lives in
 * src/engine/skills.contract.test.ts):
 *  - problem.meta (SymPy syntax) is evaluated by a tiny parser here and must equal the
 *    part's answer numerically; converted to LaTeX it must be ACCEPTED by the engine checker;
 *  - the four worksheet-style skills ask three functions (meta f_a/answer_a, …): each part's
 *    answer is the derivative of its function, the prompt shows that function, and every
 *    "=" line in its worked solution equals the function / derivative it claims to (∴ lines
 *    included); the stems use the handouts' wording; f'(a) chains;
 *  - neither the video's board examples nor the handouts' functions are ever asked;
 *  - error analysis shows genuinely wrong work, notation choices match their meaning;
 *  - every final answer ends on a ∴ line with positive exponents (class convention);
 *  - the lesson's practice has the intended length, there is no lesson quiz, and
 *    every video link / callout lies inside the video.
 */
import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { buildPracticeSet, checkPart, createRng, estimateMinutes } from '../../../engine/api'
import { generateWith } from '../../../engine/generate'
import { compileExpression, parseNumber, splitTopLevel } from '../../../engine/parse'
import type { Difficulty, ExpressionAnswer, Problem, ProblemPart } from '../../../engine/types'
import { powerRule as lesson } from '../lessons/power-rule'
import { POWER_RULE_SKILL_IDS as S, isBoardExample, powerRuleSkills } from './power-rule'

const SEEDS = 200
const STEP_SEEDS = 40
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

// ---------------------------------------------------------------------------
// A tiny SymPy-syntax parser: numbers, x, + - * / **, ( ), sqrt(a), root(a, n), Rational(p, q)
// ---------------------------------------------------------------------------

type Node =
  | { k: 'num'; v: number }
  | { k: 'x' }
  | { k: 'neg'; a: Node }
  | { k: 'bin'; op: '+' | '-' | '*' | '/' | '**'; a: Node; b: Node }
  | { k: 'call'; f: 'sqrt' | 'root' | 'Rational'; args: Node[] }

function parseSym(src: string): Node {
  const tokens = src.match(/\d+(?:\.\d+)?|\*\*|[A-Za-z_]+|[-+*/(),]/g) ?? []
  expect(tokens.join(''), `meta "${src}" has unexpected characters`).toBe(src.replace(/\s+/g, ''))
  let i = 0
  const peek = () => tokens[i]
  const eat = (t?: string): string => {
    const tok = tokens[i++]
    if (tok === undefined || (t !== undefined && tok !== t)) throw new Error(`parse error in "${src}" at ${i}: expected ${t}, got ${tok}`)
    return tok
  }
  const expr = (): Node => {
    let n = term()
    while (peek() === '+' || peek() === '-') {
      const op = eat() as '+' | '-'
      n = { k: 'bin', op, a: n, b: term() }
    }
    return n
  }
  const term = (): Node => {
    let n = unary()
    while (peek() === '*' || peek() === '/') {
      const op = eat() as '*' | '/'
      n = { k: 'bin', op, a: n, b: unary() }
    }
    return n
  }
  const unary = (): Node => {
    if (peek() === '-') {
      eat()
      return { k: 'neg', a: unary() }
    }
    if (peek() === '+') {
      eat()
      return unary()
    }
    return power()
  }
  const power = (): Node => {
    const base = atom()
    if (peek() === '**') {
      eat()
      return { k: 'bin', op: '**', a: base, b: unary() }
    }
    return base
  }
  const atom = (): Node => {
    const t = eat()
    if (/^\d/.test(t)) return { k: 'num', v: Number(t) }
    if (t === 'x') return { k: 'x' }
    if (t === '(') {
      const n = expr()
      eat(')')
      return n
    }
    if (t === 'sqrt' || t === 'root' || t === 'Rational') {
      eat('(')
      const args = [expr()]
      while (peek() === ',') {
        eat(',')
        args.push(expr())
      }
      eat(')')
      return { k: 'call', f: t, args }
    }
    throw new Error(`unknown token ${t} in "${src}"`)
  }
  const n = expr()
  expect(i, `trailing tokens in "${src}"`).toBe(tokens.length)
  return n
}

function evalSym(n: Node, x: number): number {
  switch (n.k) {
    case 'num':
      return n.v
    case 'x':
      return x
    case 'neg':
      return -evalSym(n.a, x)
    case 'bin': {
      const a = evalSym(n.a, x)
      const b = evalSym(n.b, x)
      return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : n.op === '/' ? a / b : a ** b
    }
    case 'call': {
      const [a, b] = n.args.map((m) => evalSym(m, x)) as [number, number | undefined]
      if (n.f === 'sqrt') return Math.sqrt(a)
      if (n.f === 'root') return a ** (1 / (b as number))
      return a / (b as number)
    }
  }
}

/** LaTeX a student could type for the same expression (heavily bracketed on purpose). */
function symToLatex(n: Node): string {
  const wrap = (m: Node) => (m.k === 'num' || m.k === 'x' ? symToLatex(m) : `\\left(${symToLatex(m)}\\right)`)
  switch (n.k) {
    case 'num':
      return String(n.v)
    case 'x':
      return 'x'
    case 'neg':
      return `-${wrap(n.a)}`
    case 'bin':
      if (n.op === '+') return `${symToLatex(n.a)} + ${wrap(n.b)}`
      if (n.op === '-') return `${symToLatex(n.a)} - ${wrap(n.b)}`
      if (n.op === '*') return `${wrap(n.a)} \\cdot ${wrap(n.b)}`
      if (n.op === '/') return `\\frac{${symToLatex(n.a)}}{${symToLatex(n.b)}}`
      return `${wrap(n.a)}^{${symToLatex(n.b)}}`
    case 'call':
      if (n.f === 'sqrt') return `\\sqrt{${symToLatex(n.args[0] as Node)}}`
      if (n.f === 'root') return `\\sqrt[${symToLatex(n.args[1] as Node)}]{${symToLatex(n.args[0] as Node)}}`
      return `\\frac{${symToLatex(n.args[0] as Node)}}{${symToLatex(n.args[1] as Node)}}`
  }
}

const symCache = new Map<string, Node>()
function sym(src: unknown): Node {
  expect(typeof src === 'string' || typeof src === 'number', `meta value ${String(src)}`).toBe(true)
  const s = String(src)
  let n = symCache.get(s)
  if (!n) {
    n = parseSym(s)
    symCache.set(s, n)
  }
  return n
}
const fnOf = (src: unknown) => {
  const n = sym(src)
  return (x: number) => evalSym(n, x)
}

// ---------------------------------------------------------------------------
// numeric helpers
// ---------------------------------------------------------------------------

type Fn = (x: number) => number
const close = (a: number, b: number, tol = 1e-7): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

function pointsFor(problem: Problem): number[] {
  return problem.meta?.positive ? [0.55, 0.8, 1.1, 1.35, 1.7, 1.95] : [-2.6, -1.7, -0.9, -0.35, 0.45, 1.25, 1.9, 2.7]
}

function sameFn(f: Fn, g: Fn, pts: number[], where: string, tol = 1e-7): void {
  for (const x of pts) expect(close(f(x), g(x), tol), `${where}: at x = ${x}: ${f(x)} vs ${g(x)}`).toBe(true)
}

function differentFn(f: Fn, g: Fn, pts: number[], where: string): void {
  expect(
    pts.some((x) => !close(f(x), g(x), 1e-6)),
    `${where}: should differ`,
  ).toBe(true)
}

const derivative =
  (f: Fn): Fn =>
  (x) => {
    const h = 1e-5 * Math.max(1, Math.abs(x))
    return (f(x + h) - f(x - h)) / (2 * h)
  }

function compiled(latex: string, where: string): Fn {
  const r = compileExpression(latex, ['x'])
  expect(r.ok, `${where}: cannot compile ${JSON.stringify(latex)}`).toBe(true)
  if (!r.ok) throw new Error('unreachable')
  return (x) => r.value.evaluate({ x })
}

/** "$f(x) = 3x^{2}$" → the expression after the last top-level "=". */
function rhsOfLabel(label: string): string {
  const inner = label.replace(/^\$/, '').replace(/\$$/, '')
  const parts = splitTopLevel(inner, ['='])
  return (parts[parts.length - 1] ?? '').trim()
}

function partById(p: Problem, id: string): ProblemPart {
  const part = p.parts.find((q) => q.id === id)
  expect(part, `${p.skillId}: part ${id}`).toBeDefined()
  return part as ProblemPart
}

function eachProblem(skillId: string, seeds: number, visit: (p: Problem, where: string) => void): void {
  for (const difficulty of DIFFICULTIES) {
    for (let seed = 1; seed <= seeds; seed++) {
      const p = generateWith(skillId, seed, { difficulty })
      visit(p, `${skillId} seed=${seed} d=${difficulty}`)
    }
  }
}

/** meta.answer → numerically the part's answer, and accepted by the checker when typed. */
function metaAnswerMatches(p: Problem, where: string): void {
  const meta = p.meta ?? {}
  const part = partById(p, String(meta.answerPart))
  const node = sym(meta.answer)
  if (part.answer.kind === 'numeric') {
    const v = evalSym(node, 0)
    expect(close(v, part.answer.value), `${where}: meta.answer ${v} vs ${part.answer.value}`).toBe(true)
    expect(checkPart(part, { kind: 'numeric', latex: symToLatex(node) }).correct, `${where}: checker accepts meta answer`).toBe(true)
    return
  }
  expect(part.answer.kind, where).toBe('expression')
  const spec = part.answer as ExpressionAnswer
  sameFn(fnOf(meta.answer), compiled(spec.latex, where), pointsFor(p), `${where}: meta.answer vs part answer`)
  const r = checkPart(part, { kind: 'expression', latex: symToLatex(node) })
  expect(r, `${where}: checker must accept ${symToLatex(node)}`).toEqual({ partId: part.id, correct: true })
  // and the same machinery rejects a slightly different answer (the check is not vacuous)
  expect(checkPart(part, { kind: 'expression', latex: `${symToLatex(node)} + \\frac{1}{2}` }).correct, `${where}: off-by-½ rejected`).toBe(false)
}

/** Every "=" line of the worked solution equals what it claims (f or the derivative). */
function stepsConsistent(p: Problem, part: ProblemPart, f: Fn, df: Fn, where: string): void {
  const pts = pointsFor(p)
  let current: 'f' | 'df' | null = null
  for (const [i, st] of part.steps.entries()) {
    if (!st.math) continue
    const m = st.math.trim().replace(/^\\therefore\s*/, '')
    if (/^[fghy]'(\(x\))?\s*=/.test(m)) current = 'df'
    else if (/^([fgh]\(x\)|y)\s*=/.test(m)) current = 'f'
    else if (!m.startsWith('=')) continue // a sub-step such as \frac{6}{x^{2}} = 6x^{-2}
    if (current === null) continue
    const target = current === 'f' ? f : df
    for (const seg of splitTopLevel(m, ['=']).slice(1)) {
      if (seg.trim() === '') continue
      sameFn(target, compiled(seg, `${where} step ${i}`), pts, `${where} step ${i} "${seg.trim()}"`, 1e-6)
    }
  }
}

// ---------------------------------------------------------------------------
// tests
// ---------------------------------------------------------------------------

/** The four worksheet-style skills: three parts, one function each (Day 3 #5 and #6, test Q5). */
const WORKSHEET = [S.basicPolynomial, S.negativeExponents, S.roots, S.mixed]

/** meta.f_<part> and meta.answer_<part> for every part of a worksheet-style problem. */
function partMeta(p: Problem, part: ProblemPart, where: string): { f: Fn; df: Fn; answer: unknown } {
  const meta = p.meta ?? {}
  expect(String(meta.parts).split(','), `${where}: meta.parts`).toContain(part.id)
  return { f: fnOf(meta[`f_${part.id}`]), df: fnOf(meta[`answer_${part.id}`]), answer: meta[`answer_${part.id}`] }
}

describe('power-rule skills: meta, checker and worked solutions agree', () => {
  for (const id of WORKSHEET) {
    it(`${id}: three parts; each part's meta answer is f'(x) and is accepted by the checker`, () => {
      eachProblem(id, SEEDS, (p, where) => {
        expect(p.parts.map((q) => q.id), where).toEqual(['a', 'b', 'c'])
        const pts = pointsFor(p)
        for (const part of p.parts) {
          const w = `${where} part ${part.id}`
          const { f, df, answer } = partMeta(p, part, w)
          sameFn(derivative(f), df, pts, `${w}: meta answer is the derivative of meta f`, 1e-5)
          expect(part.answer.kind, w).toBe('expression')
          const spec = part.answer as ExpressionAnswer
          sameFn(df, compiled(spec.latex, w), pts, `${w}: meta answer vs part answer`)
          const node = sym(answer)
          expect(checkPart(part, { kind: 'expression', latex: symToLatex(node) }), `${w}: checker must accept ${symToLatex(node)}`).toEqual({ partId: part.id, correct: true })
          // and the same machinery rejects a slightly different answer (the check is not vacuous)
          expect(checkPart(part, { kind: 'expression', latex: `${symToLatex(node)} + \\frac{1}{2}` }).correct, `${w}: off-by-½ rejected`).toBe(false)
          // the part asks about one function, written as the handout writes it: "f(x) = …"
          expect(part.prompt, w).toMatch(/^\$([fgh]\(x\)|y) = .+\$$/)
          sameFn(f, compiled(rhsOfLabel(part.prompt), w), pts, `${w}: prompt = meta f`)
        }
      })
    }, 120_000)

    it(`${id}: every line of the worked solution is equal to f or f'`, () => {
      eachProblem(id, STEP_SEEDS, (p, where) => {
        for (const part of p.parts) {
          const { f, df } = partMeta(p, part, `${where} part ${part.id}`)
          stepsConsistent(p, part, f, df, `${where} part ${part.id}`)
        }
      })
    }, 120_000)
  }

  it('the stems use the handouts’ wording, and answers asked with positive exponents have none', () => {
    const stems: Record<string, RegExp> = {
      [S.basicPolynomial]: /^Differentiate using the differentiation rules\.$/,
      [S.negativeExponents]: /^Differentiate\. Write final answers with positive exponents\.$/,
      [S.roots]: /^Differentiate\. Write final answers with positive exponents\.$/,
      [S.mixed]: /^Differentiate, using the basic differentiation rules\. Simplify your answers\. Express final answers with positive exponents\.$/,
    }
    for (const id of WORKSHEET) {
      eachProblem(id, 60, (p, where) => {
        expect(p.stem, where).toMatch(stems[id] as RegExp)
        for (const part of p.parts) {
          expect(part.answer.kind === 'expression' && !/\^\{-/.test(part.answer.latex), `${where} part ${part.id}: positive exponents in ${JSON.stringify(part.answer)}`).toBe(true)
        }
      })
    }
  }, 120_000)

  it(`${S.derivativeAtPoint}: one part, the answer is f'(a), and no tangent line is asked for`, () => {
    eachProblem(S.derivativeAtPoint, SEEDS, (p, where) => {
      const meta = p.meta ?? {}
      const f = fnOf(meta.f)
      const a = Number(meta.a)
      const m = Number(meta.value)
      expect(close(derivative(f)(a), m, 1e-5), `${where}: f'(a)`).toBe(true)
      expect(close(fnOf(meta.fprime)(a), m), `${where}: meta.fprime(a)`).toBe(true)
      expect(close(f(a), Number(meta.fa)), `${where}: f(a)`).toBe(true)
      expect(p.parts.length, `${where}: one part`).toBe(1)
      const pa = partById(p, 'a')
      expect(pa.answer.kind === 'numeric' && close(pa.answer.value, m), `${where}: part a value`).toBe(true)
      expect(JSON.stringify({ stem: p.stem, parts: p.parts, hint: p.hint }), `${where}: no tangent line`).not.toMatch(/tangent|y = mx/)
      metaAnswerMatches(p, where)
      // numeric chains in the steps (∴ line included): f'(a) = ... = m
      let chains = 0
      for (const st of pa.steps) {
        if (!st.math) continue
        const segs = splitTopLevel(st.math.replace(/^\\therefore\s*/, ''), ['=']).map((s) => s.trim())
        const head = segs[0] ?? ''
        if (!(head.startsWith("f'(") && head !== "f'(x)")) continue
        chains++
        for (const seg of segs.slice(1)) {
          const r = parseNumber(seg)
          expect(r.ok && close(r.value, m, 1e-9), `${where}: "${st.math}" segment "${seg}"`).toBe(true)
        }
      }
      expect(chains, `${where}: substitution line and ∴ line`).toBe(2)
      expect(pa.steps[pa.steps.length - 1]?.math, where).toMatch(/^\\therefore f'\(-?\d+\) = /)
    })
  }, 120_000)

  it('every final derivative ends on a ∴ line with positive exponents', () => {
    for (const id of [S.basicPolynomial, S.negativeExponents, S.roots, S.mixed, S.errorAnalysis]) {
      eachProblem(id, 60, (p, where) => {
        for (const part of p.parts) {
          const last = part.steps[part.steps.length - 1]
          // a ∴ line in maths, or (for "which statement" choices) a ∴ sentence
          expect(last?.math ?? last?.text ?? '', `${where} part ${part.id}: ∴ line`).toMatch(/^\$?\\therefore/)
          if (part.answer.kind === 'expression') expect(last?.math ?? '', `${where} part ${part.id}: positive exponents`).not.toMatch(/\^\{-/)
        }
      })
    }
  }, 120_000)

  it(`${S.errorAnalysis}: the shown work is wrong, the fix is right`, () => {
    eachProblem(S.errorAnalysis, SEEDS, (p, where) => {
      const meta = p.meta ?? {}
      const f = fnOf(meta.f)
      const pts = pointsFor(p)
      sameFn(derivative(f), fnOf(meta.correct), pts, `${where}: correct derivative`, 1e-5)
      differentFn(fnOf(meta.correct), fnOf(meta.shownWrong), pts, `${where}: student's answer`)
      metaAnswerMatches(p, where)
      const b = partById(p, 'b')
      const shown = b.misconceptions.find((m) => m.id === meta.error)
      expect(shown?.wrongAnswer?.kind, `${where}: student's answer is a catalogued misconception`).toBe('expression')
      const shownLatex = shown?.wrongAnswer?.kind === 'expression' ? shown.wrongAnswer.latex : ''
      sameFn(fnOf(meta.shownWrong), compiled(shownLatex, where), pts, `${where}: shownWrong`)
      // the student's last line is the wrong answer shown in meta
      const lines = p.stem.split('\n\n').filter((l) => l.startsWith('**Line'))
      const last = lines[lines.length - 1] ?? ''
      sameFn(fnOf(meta.shownWrong), compiled(rhsOfLabel(last.replace(/^\*\*Line \d+:\*\* /, '')), where), pts, `${where}: last line`)
      const a = partById(p, 'a')
      expect(a.answer.kind === 'choice' && a.answer.choices.length === 4, where).toBe(true)
    })
  }, 120_000)

  it(`${S.notation}: the correct notation and rewrite choices mean what they say`, () => {
    eachProblem(S.notation, SEEDS, (p, where) => {
      const meta = p.meta ?? {}
      const pts = [0.55, 0.8, 1.1, 1.35, 1.7, 1.95]
      sameFn(derivative(fnOf(meta.f)), fnOf(meta.fprime), pts, `${where}: fprime`, 1e-5)
      sameFn(fnOf(meta.expr), fnOf(meta.back), pts, `${where}: back`)
      const a = partById(p, 'a')
      const b = partById(p, 'b')
      if (a.answer.kind !== 'choice' || b.answer.kind !== 'choice') throw new Error(`${where}: choice parts`)
      const right = a.answer.choices.find((c) => c.correct)
      // his notation only: y' (Example 2) or f'(x)-style (Example 1), never dy/dx
      expect(right?.label, where).toMatch(p.difficulty === 3 ? /^\$[fgh]'\(x\) = / : /^\$y' = /)
      sameFn(fnOf(meta.fprime), compiled(rhsOfLabel(right?.label ?? ''), where), pts, `${where}: notation answer`)
      for (const c of b.answer.choices) {
        const g = compiled(rhsOfLabel(c.label), `${where} choice ${c.id}`)
        if (c.correct) {
          sameFn(fnOf(meta.expr), g, pts, `${where}: correct rewrite-back`)
          expect(c.label, `${where}: no negative exponents`).not.toMatch(/\^\{-/)
        } else differentFn(fnOf(meta.expr), g, pts, `${where}: distractor ${c.label}`)
      }
      // "Made the term negative" only describes a positive term; a negative one had its minus dropped
      const sign = b.misconceptions.find((m) => m.id === 'rewrite-back-sign')
      const negative = fnOf(meta.expr)(1) < 0
      expect(sign?.label === 'Made the term negative', `${where}: rewrite-back-sign label for ${String(meta.expr)}`).toBe(!negative)
    })
  }, 120_000)
})

describe('power-rule skills: the video’s board examples and the handouts’ functions are never asked', () => {
  const key = (f: string) => f.split(' + ').map((t) => t.trim()).sort().join(' + ')
  const board = [
    '(1)*x**3 + (-1)*x**2 + (1)*x**1', // Example 1
    '(3)*x**2 + (5)*x**1 + (12)', // Example 2
    '(6)/x**2 + (-4)/x**3', // Example 3
    '(3)*sqrt(x) + (2)/sqrt(x)', // Example 4
    '(9)*(x**4)**3 + (9)/root(x**2, 3) + (13)', // Example 5
  ].map(key)
  /** Day 3 #1, #2, #5, #6, the Day 1 homework, unit test Q5 and the other years' Q5/Q4, as numbers at sample points. */
  const handout: [string, Fn][] = [
    ['3', () => 3],
    ['-1', () => -1],
    ['2/3', () => 2 / 3],
    ['11', () => 11],
    ['x^2', (x) => x ** 2],
    ['x^3', (x) => x ** 3],
    ['x^4', (x) => x ** 4],
    ['x^24', (x) => x ** 24],
    ['5x^2', (x) => 5 * x ** 2],
    ['4x^3 - x + 9', (x) => 4 * x ** 3 - x + 9],
    ['5x^3 - 3x^2 + 7x + 8', (x) => 5 * x ** 3 - 3 * x ** 2 + 7 * x + 8],
    ['x^2 - 4', (x) => x ** 2 - 4],
    ['x^2 + 3x - 1', (x) => x ** 2 + 3 * x - 1],
    ['3x^2 - 2x + 1', (x) => 3 * x ** 2 - 2 * x + 1],
    ['2x - x^2', (x) => 2 * x - x ** 2],
    ['2x^-3 + 8x - 7', (x) => 2 * x ** -3 + 8 * x - 7],
    ['8 4th-root(x)', (x) => 8 * x ** 0.25],
    ['sqrt(x^3)', (x) => x ** 1.5],
    ['1/x', (x) => 1 / x],
    ['7x^2 - 4 sqrt(x)', (x) => 7 * x ** 2 - 4 * Math.sqrt(x)],
    ['4/x^3', (x) => 4 / x ** 3],
    ['-4/sqrt(x)', (x) => -4 / Math.sqrt(x)],
    ['(3x^5)^4', (x) => 81 * x ** 20],
    ['(3x + 2)^2', (x) => (3 * x + 2) ** 2],
    ['16x^-5/4', (x) => 16 * x ** -1.25],
    ['-4 sqrt(19)', () => -4 * Math.sqrt(19)],
    ['cbrt(x^8) - 5/x^4', (x) => Math.cbrt(x ** 8) - 5 / x ** 4],
    ['sqrt(2)', () => Math.SQRT2],
    ['3/x', (x) => 3 / x],
    ['x/5 - 6/cbrt(x)', (x) => x / 5 - 6 / Math.cbrt(x)],
    ['6 cbrt(x^2) + 8/x^3 - 4', (x) => 6 * Math.cbrt(x ** 2) + 8 / x ** 3 - 4],
  ]
  const PTS = [0.55, 0.8, 1.1, 1.35, 1.7, 1.95]
  const functionsOf = (p: Problem): string[] => {
    const meta = p.meta ?? {}
    return meta.parts ? String(meta.parts).split(',').map((id) => String(meta[`f_${id}`])) : [String(meta.f ?? '')]
  }

  it('in any term order, at any difficulty', () => {
    expect(isBoardExample([])).toBe(false)
    const handoutValues = handout.map(([name, h]) => [name, PTS.map(h)] as const)
    for (const skill of powerRuleSkills) {
      for (const difficulty of DIFFICULTIES) {
        for (let seed = 1; seed <= 400; seed++) {
          const p = generateWith(skill.id, seed, { difficulty })
          for (const f of functionsOf(p)) {
            const where = `${skill.id} d=${difficulty} seed=${seed}: ${f}`
            expect(board, where).not.toContain(key(f))
            const g = fnOf(f)
            const values = PTS.map(g)
            for (const [name, hv] of handoutValues) expect(values.every((v, i) => close(v, hv[i] as number, 1e-9)), `${where} is the handout's ${name}`).toBe(false)
          }
        }
      }
    }
  }, 120_000)
})

describe('power-rule skills: fidelity guards (verifier findings)', () => {
  const all = (visit: (p: Problem, where: string) => void, seeds = 60) => {
    for (const skill of powerRuleSkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (const difficulty of DIFFICULTIES) {
          for (let seed = 1; seed <= (target ? 10 : seeds); seed++) {
            const p = generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
            visit(p, `${skill.id} seed=${seed} d=${difficulty} t=${target}`)
          }
        }
      }
    }
  }

  it('uses only his notation: no dy/dx or d/dx anywhere', () => {
    all((p, where) => {
      const text = JSON.stringify(p)
      expect(text.includes('frac{d}{dx}') || text.includes('frac{dy}{dx}'), where).toBe(false)
    })
  }, 120_000)

  it('"(two negatives cancel out)" follows a product of two negatives', () => {
    let seen = 0
    all((p, where) => {
      for (const part of p.parts) {
        for (const st of part.steps) {
          for (const m of st.text.matchAll(/\$([^$]*)\$ \(two negatives cancel out\)/g)) {
            seen++
            expect(m[1], `${where}: "${st.text}"`).toMatch(/^-[^ ]* \\times \\left\(-/)
          }
        }
      }
    })
    expect(seen).toBeGreaterThan(0)
  }, 120_000)

  it('rewriting back with whole powers does not talk about roots', () => {
    all((p, where) => {
      for (const part of p.parts) {
        const last = part.steps[part.steps.length - 1]
        if (!last?.text.includes('If you want')) continue
        if (!/\\sqrt/.test(last.math ?? '')) expect(last.text, where).not.toMatch(/root/)
      }
    })
  }, 120_000)

  it(`${S.errorAnalysis}: the student's work fits exactly one of the statements`, () => {
    all((p, where) => {
      if (p.skillId !== S.errorAnalysis) return
      const meta = p.meta ?? {}
      const pts = pointsFor(p)
      const alts = Object.keys(meta).filter((k) => k.startsWith('if:'))
      expect(alts.length, where).toBe(3)
      for (const k of alts) differentFn(fnOf(meta.shownWrong), fnOf(meta[k]), pts, `${where}: work also fits "${k}"`)
    }, 120)
  }, 120_000)

  it(`${S.derivativeAtPoint}: at least two terms and two-digit numbers`, () => {
    all((p, where) => {
      if (p.skillId !== S.derivativeAtPoint) return
      const meta = p.meta ?? {}
      expect(String(meta.f), `${where}: ${String(meta.f)}`).toContain(' + ')
      for (const k of ['fa', 'value']) if (meta[k] !== undefined) expect(Math.abs(Number(meta[k])), `${where}: ${k}`).toBeLessThanOrEqual(100)
    }, 200)
  }, 120_000)

  it(`${S.mixed}: difficulty 3 has a power of a power, many (x^p)^q pairs, p·q at most 12 and never p + q`, () => {
    const used = new Set<string>()
    for (let seed = 1; seed <= 200; seed++) {
      const p = generateWith(S.mixed, seed, { difficulty: 3 })
      const m = String(p.meta?.f).match(/\(x\*\*(\d+)\)\*\*(\d+)/)
      expect(m, String(p.meta?.f)).not.toBeNull()
      const [pp, qq] = [Number(m?.[1]), Number(m?.[2])]
      expect(pp * qq).toBeLessThanOrEqual(12)
      expect(pp * qq).not.toBe(pp + qq)
      used.add(`${pp},${qq}`)
    }
    expect(used.size).toBeGreaterThanOrEqual(8)
  }, 120_000)

  it('every skill rarely repeats a question', () => {
    for (const id of WORKSHEET) {
      for (const difficulty of DIFFICULTIES) {
        const asked = new Set<string>()
        for (let seed = 1; seed <= 120; seed++) asked.add(generateWith(id, seed, { difficulty }).parts.map((q) => q.prompt).join(' | '))
        expect(asked.size, `${id} d=${difficulty}`).toBeGreaterThanOrEqual(110)
      }
    }
  }, 120_000)
})

describe('power-rule skills: problem metadata', () => {
  it('category, marks, estSeconds and video links', () => {
    const expected: Record<string, string> = {
      [S.basicPolynomial]: 'KU',
      [S.negativeExponents]: 'KU',
      [S.roots]: 'KU',
      [S.mixed]: 'KU',
      [S.derivativeAtPoint]: 'APP',
      [S.errorAnalysis]: 'TH',
      [S.notation]: 'COM',
    }
    for (const skill of powerRuleSkills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (const difficulty of DIFFICULTIES) {
          for (let seed = 1; seed <= 20; seed++) {
            const p = generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
            const where = `${skill.id} seed=${seed} d=${difficulty} t=${target}`
            expect(p.category, where).toBe(expected[skill.id])
            expect(p.marks, where).toBeGreaterThanOrEqual(p.parts.length)
            expect(p.marks, where).toBeLessThanOrEqual(4)
            expect(p.estSeconds, where).toBeGreaterThanOrEqual(45)
            expect(p.estSeconds, where).toBeLessThanOrEqual(240)
            expect(p.video?.lessonId, where).toBe(lesson.id)
            expect(p.video?.t ?? -1, where).toBeGreaterThanOrEqual(0)
            expect(p.video?.t ?? 1e9, where).toBeLessThan(lesson.video?.durationSec ?? 0)
          }
        }
      }
    }
  })

  it('every skill is used by the lesson, or deliberately held back until a video teaches it', () => {
    const ids = powerRuleSkills.map((s) => s.id)
    const held = lesson.heldBackSkills ?? []
    expect([...lesson.skills, ...held].sort()).toEqual([...ids].sort())
    for (const id of lesson.skills) expect(lesson.practice?.items.some((i) => i.skillId === id), `practice uses ${id}`).toBe(true)
    for (const id of held) expect(lesson.practice?.items.some((i) => i.skillId === id), `practice never uses held-back ${id}`).toBe(false)
  })
})

describe('power-rule lesson: practice and video', () => {
  const secondsOf = (items: { skillId: string; count: number; difficulty?: Difficulty }[]) =>
    items.reduce((sum, it) => sum + it.count * generateWith(it.skillId, 1, { difficulty: it.difficulty ?? 2 }).estSeconds, 0)

  it('practice is about 18–22 minutes, easy → hard', () => {
    const items = lesson.practice?.items ?? []
    const minutes = secondsOf(items) / 60
    expect(minutes).toBeGreaterThanOrEqual(18)
    expect(minutes).toBeLessThanOrEqual(22)
    expect(lesson.practice?.targetMinutes).toBe(20)
  })

  it('practice builds land near 20 minutes, and there is no lesson quiz', () => {
    let total = 0
    const builds = 40
    for (let b = 0; b < builds; b++) total += estimateMinutes(buildPracticeSet(lesson, { rng: createRng(2000 + b) }))
    const avg = total / builds
    expect(avg).toBeGreaterThan(18)
    expect(avg).toBeLessThan(22)
    // owner decision: no lesson quizzes (unit tests and the course exam replace them)
    expect('quiz' in lesson).toBe(false)
  })

  it('notes and callouts render with KaTeX', () => {
    const texts = [lesson.notes ?? '', ...(lesson.video?.callouts ?? []).map((c) => c.text)]
    for (const text of texts) {
      const stray = text.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, '')
      expect(stray.includes('$'), `unbalanced $ in ${text}`).toBe(false)
      for (const m of text.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g)) {
        expect(() => katex.renderToString(m[1] ?? m[2] ?? '', { throwOnError: true, strict: 'ignore' }), text).not.toThrow()
      }
    }
    expect((lesson.notes ?? '').split('\n\n').length).toBeGreaterThanOrEqual(6)
  })

  it('callouts sit inside the video, do not overlap and are short', () => {
    const v = lesson.video
    const callouts = [...(v?.callouts ?? [])].sort((a, b) => a.t - b.t)
    expect(callouts.length).toBeGreaterThan(0)
    for (const [i, c] of callouts.entries()) {
      expect(c.until, `${c.t}`).toBeGreaterThan(c.t)
      expect(c.until, `${c.t}`).toBeLessThanOrEqual(v?.durationSec ?? 0)
      expect(c.until - c.t, `${c.t}: 4–8 s unless the slip lasts longer`).toBeGreaterThanOrEqual(4)
      if (c.kind !== 'correction') expect(c.until - c.t, `${c.t}`).toBeLessThanOrEqual(12)
      expect(c.text.split('\n\n').length, `${c.t}: one or two lines`).toBeLessThanOrEqual(2)
      const next = callouts[i + 1]
      if (next) expect(next.t, `${c.t} overlaps ${next.t}`).toBeGreaterThanOrEqual(c.until)
    }
  })
})
