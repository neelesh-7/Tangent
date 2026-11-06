/**
 * DIFFERENTIAL TEST: the purpose-built parser (./core.ts) against the
 * @cortex-js/compute-engine bridge it replaced. The engine stays installed but is
 * imported ONLY here, as the reference.
 *
 * `../check` is loaded twice: once normally, once with `./core` swapped for the
 * old engine bridge (copied verbatim below from the previous src/engine/parse.ts).
 * Everything else — cleanLatex, answer-prefix stripping, number lists, tuples,
 * sampling, misconception matching — is the same code, so any difference in a
 * verdict comes from the parser alone.
 *
 * Inputs: every registered skill × difficulties × seeds × target misconceptions →
 * the correct answers (as a student would type them), every misconception's wrong
 * answer, and seeded mutations of both (sign flips, dropped terms, swapped
 * exponents, garbage tokens, unicode minus, extra spaces/braces, prefixes, ...).
 * The registry is iterated, so lesson skills added later are covered automatically.
 *
 * Acceptance: identical accept/reject decisions from checkPart (and the same
 * matched misconception) for every input, except inputs that use notation listed
 * in IMPROVEMENTS — deliberate, documented differences where the new parser reads
 * the student's maths the way it is taught.
 */
import { ComputeEngine, compile } from '@cortex-js/compute-engine'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { skills } from '../../content/index'
import * as fresh from '../check'
import { cleanLatex, preloadEngine, stripAnswerPrefix } from '../parse'
import { createRng } from '../rng'
import { generateWith } from '../generate'
import type { AnswerSpec, Difficulty, PartResult, Problem, ProblemPart, Rng, StudentResponse } from '../types'
import { compileCore } from './core'
import { fail, MAX_LENGTH, type ParseFailure, type ParseResult, type Runner } from './result'

// ---------------------------------------------------------------------------
// Reference: the Compute Engine bridge, verbatim from the previous parse.ts
// ---------------------------------------------------------------------------

let engine: ComputeEngine | null = null
function getEngine(): ComputeEngine {
  if (!engine) engine = new ComputeEngine()
  return engine
}

type Json = unknown

const ALLOWED_OPERATORS = new Set([
  'Add', 'Subtract', 'Negate', 'Multiply', 'Divide', 'Power', 'Sqrt', 'Root', 'Rational', 'Square', 'Half', 'Exp',
  'Ln', 'Log', 'Lb', 'Lg', 'Abs', 'Sin', 'Cos', 'Tan', 'Sec', 'Csc', 'Cot', 'Arcsin', 'Arccos', 'Arctan', 'Arcsec',
  'Arccsc', 'Arccot', 'Sinh', 'Cosh', 'Tanh', 'Sech', 'Csch', 'Coth', 'Arsinh', 'Arcosh', 'Artanh', 'Factorial',
  'Complex',
])
const ALLOWED_CONSTANTS = new Set(['Pi', 'ExponentialE', 'PositiveInfinity', 'NegativeInfinity', 'ComplexInfinity', 'Indeterminate', 'NaN'])

function validateTree(node: Json, vars: ReadonlySet<string>): ParseFailure | null {
  if (typeof node === 'number') return null
  if (typeof node === 'string') {
    if (node.startsWith("'")) return fail('syntax', `string ${node}`)
    if (vars.has(node) || ALLOWED_CONSTANTS.has(node)) return null
    return fail('unknown-symbol', node)
  }
  if (Array.isArray(node)) {
    const [head, ...args] = node as Json[]
    if (head === 'Error') return fail('syntax', JSON.stringify(node))
    if (typeof head !== 'string' || !ALLOWED_OPERATORS.has(head)) {
      if (typeof head === 'string' && /^[a-zA-Z]$/.test(head) && head !== 'D' && head !== 'N') return fail('unknown-symbol', head)
      return fail('unsupported', JSON.stringify(head))
    }
    for (const a of args) {
      const issue = validateTree(a, vars)
      if (issue) return issue
    }
    return null
  }
  if (node && typeof node === 'object') {
    const obj = node as Record<string, Json>
    if ('num' in obj) return null
    if ('sym' in obj) return validateTree(obj.sym, vars)
    if ('fn' in obj) return validateTree(obj.fn, vars)
    if ('str' in obj) return fail('syntax', 'string')
  }
  return fail('syntax', 'unrecognised node')
}

function toReal(value: unknown): number {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 're' in value && 'im' in value) {
    const c = value as { re: unknown; im: unknown }
    if (typeof c.re === 'number' && typeof c.im === 'number' && Math.abs(c.im) < 1e-12) return c.re
  }
  return Number.NaN
}

function ceCompileCore(latex: string, vars: readonly string[]): ParseResult<Runner> {
  if (latex.trim() === '') return fail('blank')
  if (latex.length > MAX_LENGTH) return fail('too-long')
  let ce: ComputeEngine
  try {
    ce = getEngine()
  } catch (e) {
    return fail('unsupported', `engine unavailable: ${String(e)}`)
  }
  let pushed = false
  try {
    ce.pushScope()
    pushed = true
    const expr = ce.parse(latex, { strict: false })
    if (!expr.isValid) return fail('syntax', JSON.stringify(expr.json))
    const issue = validateTree(expr.json, new Set(vars))
    if (issue) return issue
    const result = compile(expr, { fallback: false, mode: 'strict' })
    const run = result.run
    if (!result.success || typeof run !== 'function') return fail('unsupported', result.error)
    const runner: Runner = (point) => {
      try {
        return toReal(run(point as Record<string, number>))
      } catch {
        return Number.NaN
      }
    }
    return { ok: true, value: runner }
  } catch (e) {
    return fail('syntax', e instanceof Error ? e.message : String(e))
  } finally {
    if (pushed) {
      try {
        ce.popScope()
      } catch {
        // scope stack already unwound
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Documented, intentional improvements (see ./parser.ts header)
// ---------------------------------------------------------------------------

const FN_CMD = String.raw`\\(?:sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|arcsec|arccsc|arccot|sinh|cosh|tanh|sech|csch|coth|ln|log|lg|lb|exp)(?![a-zA-Z])`
const FN_WORD = String.raw`(?<![a-zA-Z\\])(?:sin|cos|tan|sec|csc|cot|ln|log|exp|sqrt|abs)(?![a-zA-Z])`
const FN_ANY = `(?:${FN_CMD}|${FN_WORD})`
const FN_SCRIPT = String.raw`(?:\s*[\^_]\s*(?:\{[^{}]*\}|-?\w))*`
/** a function written without brackets, then (before any + - = ,) an explicit ·×/÷ or another function */
const FUNCTION_ARGUMENT = new RegExp(String.raw`${FN_ANY}${FN_SCRIPT}(?!\s*[(\[])[^+\-=,]*?(?:\\cdot|\\times|\*|/|\\div|${FN_ANY})`)

interface Improvement {
  id: string
  why: string
  applies: (cleaned: string, vars: readonly string[]) => boolean
}

const IMPROVEMENTS: Improvement[] = [
  {
    id: 'square-brackets',
    why: '[ ] group like ( ). The engine read [x+1] as a list and rejected it.',
    applies: (s) => /[[\]]/.test(s),
  },
  {
    id: 'function-argument',
    why: 'A function without brackets takes the factors after it up to the next ·, ×, /, ÷ or function: \\sin x\\cdot e^{x} = (sin x)(e^x). The engine read sin(x·e^x).',
    applies: (s) => FUNCTION_ARGUMENT.test(s),
  },
  {
    id: 'variable-call',
    why: 'An allowed variable before brackets multiplies (x(3) = 3x). The engine read it as a call of an unknown function unless the brackets contained that letter.',
    applies: (s, vars) => vars.some((v) => /^[a-zA-Z]$/.test(v) && new RegExp(String.raw`(?<![a-zA-Z\\])${v}\s*[([]`).test(s)),
  },
  {
    id: 'degrees',
    why: 'A degree sign is a unit outside trig functions (60° = 60). The engine always converted to radians.',
    applies: (s) => /\\circ|\u00B0|\\degree/.test(s),
  },
  {
    id: 'empty-exponent',
    why: 'An empty exponent box x^{} is unreadable (unparseable). The engine skipped it and took what followed as the power (x^{}-4 = x^{-4}, x^{}2 = x^2, x^{}+1 = x).',
    applies: (s) => /\^\s*\{\s*\}/.test(s),
  },
  {
    id: 'bare-log',
    why: 'log typed as plain letters (2^{x} log 2, log_(4) x), as a physical keyboard gives it, is read as the log function; the engine rejected it as unreadable.',
    applies: (s) => /(?<![\\a-zA-Z])log(?![a-zA-Z])/.test(s),
  },
  {
    id: 'extra-notation',
    why: '\\arccot, \\arcsec, \\arccsc, \\sin\\sin x and the decimal comma 2{,}5 are read; the engine rejected them (or read 2{,}5 as 25).',
    applies: (s) => /\\arc(?:cot|sec|csc)|\{,\}/.test(s) || new RegExp(`${FN_CMD}\\s*${FN_CMD}`).test(s),
  },
]

function improvementFor(raw: string, vars: readonly string[]): Improvement | undefined {
  const cleaned = cleanLatex(raw)
  return IMPROVEMENTS.find((imp) => imp.applies(cleaned, vars))
}

// ---------------------------------------------------------------------------
// Input generation
// ---------------------------------------------------------------------------

const GARBAGE = [
  ')', '(', '}', '{', '^', '\\frac', 'x', '2', '!', ',', '=', '\\cdot', '+', '-', '\\sqrt', '|', '.', 'q', '\\pi', 'e',
  '\\,', ' ', '\\left(', '\\right)', '*', '/', '_', "'", '\\%', '^{2}', '{}', '\\placeholder{}', '\\text{cm}', '0', '9',
  '\\times', 'y', 't', '\\ln', '\\sin', '[', ']', '\\infty', '\\pm', ';', '\\\\', '\\left|', '\\right|', '1.5', '\\{',
]

/** Indices of + / - that separate top-level terms (not a leading sign, not inside a group, not an exponent sign). */
function topLevelSigns(s: string): number[] {
  const out: number[] = []
  let depth = 0
  for (let i = 0; i < s.length; i++) {
    const ch = s[i] as string
    if (ch === '\\') {
      i++
      continue
    }
    if ('({['.includes(ch)) depth++
    else if (')}]'.includes(ch)) depth--
    else if ((ch === '+' || ch === '-') && depth === 0 && i > 0 && s[i - 1] !== '^' && s.slice(0, i).trim() !== '') out.push(i)
  }
  return out
}

type Mutation = (s: string, rng: Rng) => string

const MUTATIONS: Record<string, Mutation> = {
  signFlip: (s, rng) => {
    const idx = [...s].map((c, i) => (c === '+' || c === '-' ? i : -1)).filter((i) => i >= 0)
    if (idx.length === 0 || rng.bool(0.2)) return s.trimStart().startsWith('-') ? s.trimStart().slice(1) : `-${s}`
    const i = rng.pick(idx)
    return s.slice(0, i) + (s[i] === '+' ? '-' : '+') + s.slice(i + 1)
  },
  dropTerm: (s, rng) => {
    const signs = topLevelSigns(s)
    if (signs.length === 0) return s
    const cuts = [0, ...signs, s.length]
    const k = rng.int(0, cuts.length - 2)
    const out = s.slice(0, cuts[k]) + s.slice(cuts[k + 1])
    return out.trim() === '' ? s : out
  },
  swapExponents: (s, rng) => {
    const re = /\^(\{[^{}]*\}|[0-9a-z])/g
    const found = [...s.matchAll(re)]
    if (found.length >= 2) {
      const [a, b] = rng.shuffle(found).slice(0, 2) as [RegExpExecArray, RegExpExecArray]
      const [first, second] = (a.index as number) < (b.index as number) ? [a, b] : [b, a]
      const i1 = first.index as number
      const i2 = second.index as number
      return s.slice(0, i1) + second[0] + s.slice(i1 + first[0].length, i2) + first[0] + s.slice(i2 + second[0].length)
    }
    if (found.length === 1) {
      const m = found[0] as RegExpExecArray
      const i = m.index as number
      return `${s.slice(0, i)}^{${rng.pick(['2', '3', '-1', '\\frac{1}{2}', '-2', '0'])}}${s.slice(i + m[0].length)}`
    }
    const xi = s.indexOf('x')
    return xi >= 0 ? `${s.slice(0, xi + 1)}^{2}${s.slice(xi + 1)}` : s
  },
  garbage: (s, rng) => {
    const i = rng.int(0, s.length)
    return s.slice(0, i) + rng.pick(GARBAGE) + s.slice(i)
  },
  unicodeMinus: (s) => s.replace(/-/g, '\u2212'),
  extraSpaces: (s, rng) => {
    let out = s
    for (let k = 0; k < 3; k++) {
      const i = rng.int(0, out.length)
      out = `${out.slice(0, i)} ${out.slice(i)}`
    }
    return out
  },
  extraBraces: (s, rng) => {
    if (rng.bool(0.3)) return `{${s}}`
    const m = [...s.matchAll(/\d+|[a-z]|\\[a-zA-Z]+\{[^{}]*\}/g)]
    if (m.length === 0) return `{${s}}`
    const pick = rng.pick(m)
    const i = pick.index as number
    return `${s.slice(0, i)}{${pick[0]}}${s.slice(i + pick[0].length)}`
  },
  prefix: (s, rng) => `${rng.pick(['y = ', "f'(x)=", 'f^{\\prime}\\left(x\\right)=', '\\frac{dy}{dx}=', 'x=', 'm = ', 'y=2+'])}${s}`,
  deleteChar: (s, rng) => {
    if (s.length < 2) return s
    const i = rng.int(0, s.length - 1)
    return s.slice(0, i) + s.slice(i + 1)
  },
  digit: (s, rng) => {
    const idx = [...s].map((c, i) => (/\d/.test(c) ? i : -1)).filter((i) => i >= 0)
    if (idx.length === 0) return `2${s}`
    const i = rng.pick(idx)
    return s.slice(0, i) + String(rng.int(0, 9)) + s.slice(i + 1)
  },
  explicitTimes: (s, rng) => s.replace(/(\d)([a-z\\(])/, `$1${rng.pick(['\\cdot ', '\\times ', '*'])}$2`),
  fracToSlash: (s) => s.replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/, '($1)/($2)'),
  sqrtToPower: (s) => s.replace(/\\sqrt\{([^{}]*)\}/, '\\left($1\\right)^{\\frac{1}{2}}'),
  mathlive: (s) => s.replace(/\\frac/g, '\\dfrac').replace(/\(/g, '\\left(').replace(/\)/g, '\\right)'),
  plainAscii: (s) => s.replace(/\\left|\\right/g, '').replace(/\{/g, '(').replace(/\}/g, ')').replace(/\\frac\(/g, '(').replace(/\\cdot/g, '*').replace(/\\/g, ''),
  bracketsSquare: (s) => s.replace('(', '[').replace(')', ']'),
}

const MUTATION_NAMES = Object.keys(MUTATIONS)

function mutate(s: string, rng: Rng): string {
  let out = s
  const n = rng.bool(0.7) ? 1 : 2
  for (let k = 0; k < n; k++) out = (MUTATIONS[rng.pick(MUTATION_NAMES)] as Mutation)(out, rng)
  return out
}

/** What a student would enter to give exactly this answer (same as the skills contract test). */
function responseFor(spec: AnswerSpec): StudentResponse | null {
  switch (spec.kind) {
    case 'numeric':
    case 'expression':
    case 'set':
      return { kind: spec.kind, latex: fresh.specToLatex(spec) }
    case 'tuple':
      return { kind: 'tuple', latex: [...spec.latex] }
    case 'choice':
      return null
  }
}

function mutateResponse(r: StudentResponse, rng: Rng): StudentResponse {
  if (r.kind === 'tuple') {
    const slots = [...r.latex]
    if (slots.length > 1 && rng.bool(0.25)) return { kind: 'tuple', latex: [mutate(`(${slots.join(', ')})`, rng)] }
    const i = rng.int(0, slots.length - 1)
    slots[i] = mutate(slots[i] ?? '', rng)
    return { kind: 'tuple', latex: slots }
  }
  if (r.kind === 'choice') return r
  return { ...r, latex: mutate(r.latex, rng) }
}

interface Case {
  where: string
  part: ProblemPart
  response: StudentResponse
  /** how the input was made */
  origin: 'correct' | 'misconception' | 'mutation'
}

const MUTATIONS_PER_BASE = 5
const MIN_INPUTS = 3000
/** total inputs to aim for across the registry (each skill gets an equal share) */
const TARGET_INPUTS = 9000

function buildCases(): Case[] {
  const all = Object.values(skills)
  const perSkill = Math.max(150, Math.ceil(TARGET_INPUTS / Math.max(1, all.length)))
  const cases: Case[] = []
  for (const skill of all) {
    const rng = createRng(0x5eed ^ skill.id.length * 7919)
    const start = cases.length
    const targets: (string | undefined)[] = [undefined, ...skill.misconceptionIds]
    for (let seed = 1; seed <= 400 && cases.length - start < perSkill; seed++) {
      const difficulty = (((seed - 1) % 3) + 1) as Difficulty
      const target = targets[seed % targets.length]
      let problem: Problem
      try {
        problem = generateWith(skill.id, seed * 7 + 3, { difficulty, targetMisconception: target })
      } catch {
        continue // generator bugs are the contract test's business
      }
      for (const part of problem.parts) {
        if (part.answer.kind === 'choice') continue
        const where = `${skill.id} seed=${seed * 7 + 3} d=${difficulty}${target ? ` target=${target}` : ''} part ${part.id}`
        const bases: { r: StudentResponse; origin: Case['origin'] }[] = []
        const correct = responseFor(part.answer)
        if (correct) bases.push({ r: correct, origin: 'correct' })
        for (const m of part.misconceptions) {
          if (!m.wrongAnswer || m.wrongAnswer.kind !== part.answer.kind) continue
          const r = responseFor(m.wrongAnswer)
          if (r) bases.push({ r, origin: 'misconception' })
        }
        for (const b of bases) {
          cases.push({ where, part, response: b.r, origin: b.origin })
          for (let k = 0; k < MUTATIONS_PER_BASE; k++) cases.push({ where, part, response: mutateResponse(b.r, rng), origin: 'mutation' })
        }
      }
    }
  }
  return cases
}

/** "p50 0.05 ms, p99 0.4 ms, max 2.1 ms" */
function timing(times: readonly number[]): string {
  const sorted = [...times].sort((x, y) => x - y)
  const at = (q: number): string => (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0).toFixed(2)
  return `p50 ${at(0.5)} ms, p99 ${at(0.99)} ms, max ${at(1)} ms`
}

const responseText = (r: StudentResponse): string => (r.kind === 'tuple' ? r.latex.join(', ') : r.kind === 'choice' ? '' : r.latex)
const varsOf = (part: ProblemPart): readonly string[] => (part.answer.kind === 'expression' ? part.answer.vars : [])
const summary = (r: PartResult): string => `${r.correct ? 'ACCEPT' : 'reject'}${r.misconception ? ` [${r.misconception.id}]` : ''}${r.generic ? ` (${r.generic})` : ''}`

// ---------------------------------------------------------------------------
// The tests
// ---------------------------------------------------------------------------

let reference: typeof fresh

beforeAll(async () => {
  vi.resetModules()
  vi.doMock('./core', () => ({ compileCore: ceCompileCore }))
  reference = await import('../check')
  vi.doUnmock('./core')
  vi.resetModules()
}, 60_000)

describe('differential: new parser vs Compute Engine', () => {
  it(`checkPart gives the same verdicts on ≥ ${MIN_INPUTS} generated answers`, () => {
    const cases = buildCases()
    expect(cases.length, 'not enough generated inputs — are skills registered?').toBeGreaterThanOrEqual(MIN_INPUTS)

    const verdictDiffs: string[] = []
    const misconceptionDiffs: string[] = []
    const improved = new Map<string, string[]>()
    const genericDiffs: string[] = []
    let accepted = 0
    const byOrigin = { correct: 0, misconception: 0, mutation: 0 }
    const times: number[] = []
    preloadEngine() // what the practice/quiz pages do on mount
    for (const c of cases) {
      byOrigin[c.origin]++
      const t0 = performance.now()
      const a = fresh.checkPart(c.part, c.response)
      times.push(performance.now() - t0)
      const b = reference.checkPart(c.part, c.response)
      if (a.correct) accepted++
      const sameVerdict = a.correct === b.correct
      const sameMisconception = a.misconception?.id === b.misconception?.id
      if (sameVerdict && sameMisconception) {
        if (a.generic !== b.generic) genericDiffs.push(`${c.where}: ${JSON.stringify(responseText(c.response))} → new ${summary(a)}, engine ${summary(b)}`)
        continue
      }
      const text = responseText(c.response)
      const line = `${c.where}: ${JSON.stringify(text)} → new ${summary(a)}, engine ${summary(b)} (answer ${fresh.specToLatex(c.part.answer)})`
      const imp = improvementFor(text, varsOf(c.part))
      if (imp) {
        improved.set(imp.id, [...(improved.get(imp.id) ?? []), line])
        continue
      }
      if (!sameVerdict) verdictDiffs.push(line)
      else misconceptionDiffs.push(line)
    }

    const report = [
      `differential: ${cases.length} inputs (${byOrigin.correct} correct answers, ${byOrigin.misconception} misconception answers, ${byOrigin.mutation} mutations) over ${Object.keys(skills).length} skills`,
      `  accepted by the new parser: ${accepted}; new checkPart time: ${timing(times)}`,
      `  verdict disagreements outside documented improvements: ${verdictDiffs.length}; misconception-match disagreements: ${misconceptionDiffs.length}`,
      `  generic-hint-only differences (same verdict and misconception): ${genericDiffs.length}`,
      ...genericDiffs.slice(0, 5).map((l) => `    e.g. ${l}`),
      ...IMPROVEMENTS.map((imp) => `  improvement ${imp.id}: ${improved.get(imp.id)?.length ?? 0} — ${imp.why}`),
      ...[...improved.values()].flat().slice(0, 12).map((l) => `    e.g. ${l}`),
    ]
    console.info(report.join('\n'))
    expect(verdictDiffs, verdictDiffs.slice(0, 20).join('\n')).toEqual([])
    expect(misconceptionDiffs, misconceptionDiffs.slice(0, 20).join('\n')).toEqual([])
  }, 300_000)

  it('the correct answer of every generated part is accepted by both parsers', () => {
    // a direct restatement of the contract test under both parsers, on fresh seeds
    for (const skill of Object.values(skills)) {
      for (let seed = 1000; seed < 1030; seed++) {
        let problem: Problem
        try {
          problem = generateWith(skill.id, seed, { difficulty: ((seed % 3) + 1) as Difficulty })
        } catch {
          continue
        }
        for (const part of problem.parts) {
          const r = responseFor(part.answer)
          if (!r) continue
          expect(fresh.checkPart(part, r).correct, `${skill.id} ${seed} ${part.id}: ${responseText(r)}`).toBe(true)
          // the engine misreads the documented cases (e.g. \ln 5\cdot(2x - 6) as ln(5(2x - 6))): skip it there
          if (!improvementFor(responseText(r), varsOf(part))) {
            expect(reference.checkPart(part, r).correct, `engine: ${skill.id} ${seed} ${part.id}: ${responseText(r)}`).toBe(true)
          }
        }
      }
    }
  }, 120_000)
})

// ---------------------------------------------------------------------------
// Core level: hand-picked notation students type, compared value by value
// ---------------------------------------------------------------------------

/** [input, vars] — plain typing, MathLive output and odd corners of the engine's grammar. */
const CURATED: readonly string[] = [
  '3x^{2}+2x', '3x^2+2x', '3(x+1)', 'x\\sin x', '\\sin^2 x', '\\sin^{2}\\left(x\\right)', '\\sec x', '\\csc x', '\\cot x',
  '\\ln x', '\\log x', 'e^{x}', '\\exp(x)', '2e^{3x}', 'xe^{x}', '\\pi x', '\\sqrt[3]{x}', 'x^{\\frac{1}{2}}', 'x^{-2}',
  '\\dfrac{1}{x^{2}}', '\\left(x+1\\right)^{2}', '2\\times x', 'sqrt(x)', 'sin(x)', '(x+1)/(x-1)', 'x^(1/2)', '|x-3|',
  'x\u00B2+1', '\u221Ax', '3x\u22122', '\\operatorname{sec}x', '\\mathrm{e}^{x}', 'x^{1/3}', 'x^{2/3}', 'x^{-1/3}',
  'x^{0.333}', 'x^{3/5}', 'x^23', 'x2', '75\\%', '2--3', '+-2', '++2', 'x^{}', '2x^', '\\frac{1}{2}{3}', 'x!', '\\log_2 x',
  '|x|', 'i', '\\infty', '1.5e3', '1.2.3', '()', '\\sin', 'ee', '(-8)^{1/3}', '\\sqrt{-1}', '\\ln|x|', '\\sin x^2',
  '\\sin 2x', '\\sin x\\cos x', '\\frac12', 'xy', 'h(2+h)', 'x(x+1)', '2 3', '(2)(3)', '1/2x', '1/2\\pi', '2^3x', '-x^2',
  '-2^2', '2^-1', 'x^-2', 'x^-2x', 'e^-x', 'e^-2x', 'x^\\frac12', 'x^{2}^{3}', 'x^{2}3', '{x+1}^2', '2{x+1}', 'x, 2',
  '\\pm x', '{x=2}', 'x<2', "x'", '\\theta', 'sinx', 'sin x', 'ln x', 'lnx', 'log(x)', 'exp(x)', 'pi', 'sqrtx', 'sqrt x',
  'x*2', 'x**2', '2\\div x', '\\sin^{-1}x', '\\arcsin x', '\\cos^{2}x+\\sin^{2}x', '2x(x+1)', 'x(2x)', '\\sin xy',
  '\\sin 2\\pi x', '\\sin\\frac{x}{2}', '\\sin x\\sqrt{x}', '\\sin -x', '\\ln 2x', '\\ln x^2', '\\ln(x)^2', '\\sin(x)^2',
  '\\ln e^{x}', '\\sin x2', '\\sin x+1', '\\sin{x}', '\\sin{x}^2', '\\cos 3x^2', '\\sin(2x)(3)', '\\sin x(x+1)',
  '\\sin(x)(x+1)', '\\sqrt{x}(x+1)', 'x\\ln x', 'e^{x}\\sin x', '\\sin x e^{x}', '\\tan^2 x', '\\sin (x) y',
  '\\sin(x+1)/2', '\\sin x|x|', '\\sin x!', '\\cos x\\sec x', '\\sin^{3}2x', '\\sin^{-2}x', '\\ln^2 x', '\\log_{2}^{2}x',
  '\\sqrt\\sin x', '1/2\\cdot x', 'x\\div 2x', 'x/2/2', 'x/2\\cdot 3', '2\\cdot 3/4x', '2/3x+1', 'x^2/2x', '2e-3x',
  '2e-x', 'xe-3', '2e3.5', '2.e3', '2 + -3', '2-+3', '2- -3', '2\\cdot-3', '2 .5', '2. 5', '1 000', '2x 3', 'x 2',
  '2^2 3', '---x', '3x\\cdot-2', '2^+3', '2.', '2.x', '3.\\pi', '\\pi2', '(x+1)2', 'e^{x}2', 'x22', '\\{1\\}', '{1\\over 2}',
  '\\frac1x', '\\frac x2', '\\frac 1 2', '\\sqrt2x', '\\sqrt x', '\\sqrt[3]8', '\\sqrt[]{x}', '\\frac{dy}{dx}',
  '\\frac{d}{dx}x^{3}', '\\sum x', 'x_1', 'x^2.5', 'x^05', 'x^-23', 'e^x2', 'e^xy', 'x^\\pi', 'e^\\ln x', '2.5 3',
  'Sin(x)', 'Pi', 'E', 'sin2x', '{}', 'x{}', '{}{}', '(x+1', 'x+1)', '[x', '|x', '||x|-1|', '|x||y|', '|x|y|', '(1,2)',
  'e(x+1)', '\\pi(x+1)', '2^^3', '\\frac{1}{2}^{2}', '\\sqrt{x}^{\\frac12}', '3!', '0!', 'x!!', 'x^2!', '5\\%', 'x\\%',
  '50\\%x', '\\sqrt2^2', '(x^2)^{1/2}', '\\sqrt{x}^2', '(x^{3})^{1/3}', 'x^{6/3}', '0^0', '\\sqrt[4]{x}',
  '\\tan\\frac{\\pi}{2}', '\\csc\\pi', '0.\\overline{3}', '\\log_{x} 8', '\\ln^{-1}x', '\\log_{e}x', '\\lb 8',
  '\\log_{\\frac12}4', 'pix', 'xpi', '2pi', 'abs x', 'exp x+1', 'x sin x', '-2/x^3 + 1/(2sqrt(x))', 'x(\\sin x + 2)',
  // documented improvements (excused below)
  '[x+1]^2', '2[x+1]', '\\sin x\\cdot e^{x}', '\\ln x/x', '\\sin x\\ln x', '\\ln x\\sin x', 'x(3)', 'y(2x+1)', '60^{\\circ}',
  '\\sin 30^{\\circ}', '\\arccot x', '\\sin\\sin x', '2{,}5x', 'x^{}2', 'x^{}-4', 'x^{}+1', '\\sin^{}x',
]

describe('core: curated notation agrees with the Compute Engine', () => {
  it('same success/failure and the same values at sample points', () => {
    const vars = ['x', 'y', 'h']
    const points = [-2.3, -0.7, 0.4, 1.3, 2.9].map((x) => ({ x, y: x + 0.37, h: x - 0.21 }))
    const same = (a: number, b: number): boolean =>
      (Number.isNaN(a) && Number.isNaN(b)) || a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))
    const diffs: string[] = []
    let excused = 0
    for (const raw of CURATED) {
      const st = stripAnswerPrefix(cleanLatex(raw))
      const latex = st.kind === 'value' ? st.latex : `${st.lhs}=${st.rhs}`
      const a = compileCore(latex, vars)
      const b = ceCompileCore(latex, vars)
      let diff: string | null = null
      if (a.ok !== b.ok) diff = `${JSON.stringify(raw)}: new ${a.ok ? 'ok' : a.reason}, engine ${b.ok ? 'ok' : b.reason}`
      else if (a.ok && b.ok) {
        const va = points.map((p) => a.value(p))
        const vb = points.map((p) => b.value(p))
        if (!va.every((v, i) => same(v, vb[i] as number))) diff = `${JSON.stringify(raw)}: new ${va.map((v) => v.toPrecision(6))}, engine ${vb.map((v) => v.toPrecision(6))}`
      }
      if (diff === null) continue
      if (improvementFor(raw, vars)) excused++
      else diffs.push(diff)
    }
    expect(diffs, diffs.join('\n')).toEqual([])
    expect(excused).toBeGreaterThan(0) // the improvements really are different
  })
})
