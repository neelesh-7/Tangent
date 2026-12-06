/**
 * Answer checking (see "Answer checking & feedback" in docs/ARCHITECTURE.md).
 *
 * checkPart never throws: blank input → generic 'blank', unreadable input →
 * generic 'unparseable'. Wrong answers are matched against the part's
 * misconceptions first, then against generic patterns (sign, factor,
 * rounding, partial-set, wrong-order). Expression answers are compared at
 * deterministic, seeded sample points so results are reproducible.
 */
import { lnNumberReadings } from './lnReadings'
import { compileExpression, parseNumber, parseNumberList, splitTupleLatex, cleanLatex, type CompiledExpression } from './parse'
import { powerReadings } from './powerReadings'
import { evaluatePairs as pairsAt, EXPR_TOL, exprClose, MIN_VALID_POINTS, pairsEqual as pairsMatch, samplePoints } from './samples'
import type {
  AnswerSpec,
  ChoiceAnswer,
  ExpressionAnswer,
  GenericMistake,
  Misconception,
  PartResult,
  Problem,
  ProblemPart,
  ProblemResult,
  StudentResponse,
  TupleAnswer,
} from './types'

type FreeAnswer = Exclude<AnswerSpec, ChoiceAnswer>

const DEFAULT_ABS_TOL = 1e-6
const DEFAULT_REL_TOL = 1e-9
/** "close but not right": within 1 % */
const ROUNDING_REL = 0.01

// ---------------------------------------------------------------------------
// Numeric comparison
// ---------------------------------------------------------------------------

/** Equal within `tolerance` absolute (default 1e-6) or 1e-9 relative. */
export function numbersMatch(a: number, b: number, tolerance?: number): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  const diff = Math.abs(a - b)
  return diff <= (tolerance ?? DEFAULT_ABS_TOL) || diff <= DEFAULT_REL_TOL * Math.max(Math.abs(a), Math.abs(b))
}

/**
 * "Close but not right": within 1 % (or 10× the tolerance), or exactly the correct
 * value rounded/truncated to 1–4 decimal places (to 0 places when |correct| >= 1).
 */
const nearlyRounded = (student: number, correct: number, tolerance?: number): boolean => {
  const diff = Math.abs(student - correct)
  if (diff <= ROUNDING_REL * Math.abs(correct) || (tolerance !== undefined && diff <= 10 * tolerance)) return true
  for (let k = Math.abs(correct) >= 1 ? 0 : 1; k <= 4; k++) {
    const scale = 10 ** k
    const rounded = Math.round(correct * scale) / scale
    const truncated = Math.trunc(correct * scale) / scale
    if (rounded === correct) break // correct has <= k decimals: nothing left to round
    if (Math.abs(student - rounded) < 1e-12 || Math.abs(student - truncated) < 1e-12) return true
  }
  return false
}

const NICE_FACTORS = [2, 3, 4, 10, 100, 1000, 1 / 2, 1 / 3, 1 / 4, 1 / 10, 1 / 100, 1 / 1000]

function genericForNumber(student: number, correct: number, tolerance?: number): GenericMistake | undefined {
  if (nearlyRounded(student, correct, tolerance)) return 'rounding'
  if (correct !== 0 && numbersMatch(student, -correct, tolerance)) return 'sign'
  if (correct !== 0 && student !== 0) {
    const ratio = student / correct
    if (NICE_FACTORS.some((f) => Math.abs(ratio - f) <= 1e-9 * f)) return 'factor'
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Expression comparison at sample points (./samples.ts)
// ---------------------------------------------------------------------------

export { samplePoints }

interface FnPairs {
  /** [reference, student] values at points where both are finite */
  pairs: [number, number][]
}

function evaluatePairs(reference: CompiledExpression, student: CompiledExpression, spec: ExpressionAnswer): FnPairs {
  return { pairs: pairsAt((p) => reference.evaluate(p), (p) => student.evaluate(p), spec) }
}

function pairsEqual({ pairs }: FnPairs): boolean {
  return pairsMatch(pairs)
}

function genericForPairs({ pairs }: FnPairs): GenericMistake | undefined {
  if (pairs.length < MIN_VALID_POINTS) return undefined
  const allZero = pairs.every(([a]) => Math.abs(a) < 1e-12)
  if (allZero) return undefined
  if (pairs.every(([a, b]) => Math.abs(a - b) <= ROUNDING_REL * Math.max(Math.abs(a), Math.abs(b)) + 1e-12)) return 'rounding'
  if (pairs.every(([a, b]) => exprClose(-a, b))) return 'sign'
  if (pairs.every(([a]) => Math.abs(a) > 1e-9)) {
    const ratios = pairs.map(([a, b]) => b / a)
    const r0 = ratios[0] as number
    const constant = ratios.every((r) => Math.abs(r - r0) <= EXPR_TOL * Math.max(1, Math.abs(r0)))
    if (constant && Math.abs(r0) > 1e-9 && Math.abs(r0 - 1) > EXPR_TOL && Math.abs(r0 + 1) > EXPR_TOL) return 'factor'
  }
  return undefined
}

function dependentVarFor(spec: ExpressionAnswer): string | undefined {
  const m = /^\s*([a-zA-Z])\s*=\s*$/.exec(spec.prefixLatex ?? '')
  const dep = m?.[1] ?? 'y'
  return spec.vars.includes(dep) ? undefined : dep
}

// ---------------------------------------------------------------------------
// Parsed responses
// ---------------------------------------------------------------------------

type Parsed =
  | { kind: 'numeric'; value: number }
  | { kind: 'expression'; expr: CompiledExpression }
  | { kind: 'tuple'; values: number[] }
  | { kind: 'set'; values: number[] }

type ParseOutcome = { ok: true; parsed: Parsed } | { ok: false; generic: 'blank' | 'unparseable' }

const blank: ParseOutcome = { ok: false, generic: 'blank' }
const unparseable: ParseOutcome = { ok: false, generic: 'unparseable' }

/** Text of a free-response response regardless of its declared kind (lenient about UI mix-ups). */
function responseStrings(response: StudentResponse): string[] | null {
  switch (response.kind) {
    case 'numeric':
    case 'expression':
    case 'set':
      return [response.latex ?? '']
    case 'tuple':
      return Array.isArray(response.latex) ? response.latex.map((s) => s ?? '') : null
    case 'choice':
      return null
  }
}

const isBlank = (latex: string): boolean => cleanLatex(latex) === ''

function tupleSlots(strings: string[], size: number): string[] {
  const filled = strings.filter((s) => !isBlank(s))
  // One box holding the whole tuple: "(2, 3)"
  if (size > 1 && filled.length === 1 && strings.length >= 1) {
    const split = splitTupleLatex(filled[0] as string)
    if (split.length === size) return split
  }
  return strings
}

function parseResponse(spec: FreeAnswer, response: StudentResponse): ParseOutcome {
  const strings = responseStrings(response)
  if (!strings) return unparseable
  if (spec.kind !== 'tuple') {
    const joined = strings.join(', ')
    if (isBlank(joined)) return blank
  }
  switch (spec.kind) {
    case 'numeric': {
      const r = parseNumber(strings.join(', '))
      return r.ok ? { ok: true, parsed: { kind: 'numeric', value: r.value } } : r.reason === 'blank' ? blank : unparseable
    }
    case 'expression': {
      const r = compileExpression(strings.join(', '), spec.vars, { dependentVar: dependentVarFor(spec) })
      return r.ok ? { ok: true, parsed: { kind: 'expression', expr: r.value } } : r.reason === 'blank' ? blank : unparseable
    }
    case 'set': {
      const r = parseNumberList(strings.join(', '))
      return r.ok ? { ok: true, parsed: { kind: 'set', values: r.value } } : r.reason === 'blank' ? blank : unparseable
    }
    case 'tuple': {
      if (strings.every(isBlank)) return blank
      const slots = tupleSlots(strings, spec.values.length)
      if (slots.length !== spec.values.length) return slots.length < spec.values.length ? blank : unparseable
      const values: number[] = []
      for (const slot of slots) {
        if (isBlank(slot)) return blank
        const r = parseNumber(slot)
        if (!r.ok) return unparseable
        values.push(r.value)
      }
      return { ok: true, parsed: { kind: 'tuple', values } }
    }
  }
}

// ---------------------------------------------------------------------------
// Comparing a parsed response with an answer spec
// ---------------------------------------------------------------------------

/** Greedy one-to-one matching; returns how many of `expected` are matched by `got`. */
function matchCount(expected: readonly number[], got: readonly number[], tolerance?: number): number {
  const used = new Set<number>()
  let count = 0
  for (const e of expected) {
    const idx = got.findIndex((g, i) => !used.has(i) && numbersMatch(g, e, tolerance))
    if (idx !== -1) {
      used.add(idx)
      count++
    }
  }
  return count
}

function dedupeNumbers(values: readonly number[], tolerance?: number): number[] {
  const out: number[] = []
  for (const v of values) if (!out.some((o) => numbersMatch(o, v, tolerance))) out.push(v)
  return out
}

function compileSpec(spec: ExpressionAnswer): CompiledExpression | null {
  const r = compileExpression(spec.latex, spec.vars)
  return r.ok ? r.value : null
}

/** Does the parsed response equal this spec (the correct answer or a misconception's wrong answer)? */
function equalsSpec(spec: FreeAnswer, parsed: Parsed): boolean {
  switch (spec.kind) {
    case 'numeric':
      return parsed.kind === 'numeric' && numbersMatch(parsed.value, spec.value, spec.tolerance)
    case 'expression': {
      if (parsed.kind !== 'expression') return false
      const reference = compileSpec(spec)
      return reference !== null && pairsEqual(evaluatePairs(reference, parsed.expr, spec))
    }
    case 'tuple':
      return (
        parsed.kind === 'tuple' &&
        parsed.values.length === spec.values.length &&
        spec.values.every((v, i) => numbersMatch(parsed.values[i] as number, v, spec.tolerance))
      )
    case 'set': {
      if (parsed.kind !== 'set') return false
      const got = dedupeNumbers(parsed.values, spec.tolerance)
      const want = dedupeNumbers(spec.values, spec.tolerance)
      return got.length === want.length && matchCount(want, got, spec.tolerance) === want.length
    }
  }
}

function genericFor(spec: FreeAnswer, parsed: Parsed): GenericMistake | undefined {
  switch (spec.kind) {
    case 'numeric':
      return parsed.kind === 'numeric' ? genericForNumber(parsed.value, spec.value, spec.tolerance) : undefined
    case 'expression': {
      if (parsed.kind !== 'expression') return undefined
      const reference = compileSpec(spec)
      return reference ? genericForPairs(evaluatePairs(reference, parsed.expr, spec)) : undefined
    }
    case 'tuple':
      return parsed.kind === 'tuple' ? genericForTuple(spec, parsed.values) : undefined
    case 'set': {
      if (parsed.kind !== 'set') return undefined
      const got = dedupeNumbers(parsed.values, spec.tolerance)
      const want = spec.values
      if (got.length === want.length) {
        const sorted = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)
        const g = sorted(got)
        const w = sorted(want)
        if (w.some((v) => v !== 0) && w.every((v, i) => nearlyRounded(g[i] as number, v, spec.tolerance))) return 'rounding'
        if (w.some((v) => v !== 0) && matchCount(want.map((v) => -v), got, spec.tolerance) === want.length) return 'sign'
      }
      return matchCount(want, got, spec.tolerance) > 0 ? 'partial-set' : undefined
    }
  }
}

function genericForTuple(spec: TupleAnswer, got: readonly number[]): GenericMistake | undefined {
  const want = spec.values
  if (got.length !== want.length) return undefined
  const tol = spec.tolerance
  if (matchCount(want, got, tol) === want.length) return 'wrong-order'
  const nonZero = want.some((v) => v !== 0)
  if (!nonZero) return undefined
  if (want.every((v, i) => nearlyRounded(got[i] as number, v, tol))) return 'rounding'
  if (want.every((v, i) => numbersMatch(got[i] as number, -v, tol))) return 'sign'
  // parallel vector: a constant multiple of the answer
  const pivot = want.findIndex((v) => v !== 0)
  const k = (got[pivot] as number) / (want[pivot] as number)
  if (Number.isFinite(k) && k !== 0 && Math.abs(k - 1) > 1e-9 && Math.abs(k + 1) > 1e-9) {
    if (want.every((v, i) => numbersMatch(got[i] as number, k * v, tol))) return 'factor'
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

function result(
  partId: string,
  correct: boolean,
  extra: { misconception?: Misconception; generic?: GenericMistake; readAs?: string; lnReadAs?: string } = {},
): PartResult {
  const r: PartResult = { partId, correct }
  if (extra.misconception) r.misconception = extra.misconception
  if (extra.generic) r.generic = extra.generic
  if (extra.readAs) r.readAs = extra.readAs
  if (extra.lnReadAs) r.lnReadAs = extra.lnReadAs
  return r
}

function matchMisconception(part: ProblemPart, answer: FreeAnswer, parsed: Parsed): Misconception | undefined {
  return part.misconceptions.find((m) => m.wrongAnswer && m.wrongAnswer.kind === answer.kind && equalsSpec(m.wrongAnswer, parsed))
}

/** Another way to read what was typed, and what it changed: a power (readAs) or the number after \ln (lnReadAs). */
interface Reading {
  latex: string
  power: boolean
  ln: boolean
}

/** At most this many readings tried per answer. */
const MAX_READINGS = 64

function otherReadings(typed: string): Reading[] {
  const out: Reading[] = []
  const seen = new Set<string>([typed])
  const add = (latex: string, power: boolean, ln: boolean) => {
    if (seen.has(latex) || out.length >= MAX_READINGS) return
    seen.add(latex)
    out.push({ latex, power, ln })
  }
  const lnReadings = lnNumberReadings(typed)
  for (const latex of lnReadings) add(latex, false, true)
  for (const latex of powerReadings(typed)) add(latex, true, false)
  for (const ln of lnReadings) for (const latex of powerReadings(ln)) add(latex, true, true)
  return out
}

const readFields = (r: Reading): { readAs?: string; lnReadAs?: string } => ({
  ...(r.power ? { readAs: r.latex } : {}),
  ...(r.ln ? { lnReadAs: r.latex } : {}),
})

/**
 * The box can end a power too early (3^2x arrives as 3²·x) or too late (e^(3x)(6x+7) with no → puts
 * (6x+7) in the power); see powerReadings.ts. And "\ln 7(…)" is (ln 7)(…) to the course but ln(7(…)) to
 * the parser; see lnReadings.ts. When the answer as typed is wrong, try the other readings: the right
 * answer first, then a known mistake.
 */
function reread(part: ProblemPart, answer: FreeAnswer, response: StudentResponse): PartResult | null {
  if (answer.kind === 'tuple') return null
  const strings = responseStrings(response)
  if (!strings) return null
  const readings = otherReadings(cleanLatex(strings.join(', ')))
  const parsedReadings: { reading: Reading; parsed: Parsed }[] = []
  for (const reading of readings) {
    const outcome = parseResponse(answer, { ...response, latex: reading.latex } as StudentResponse)
    if (!outcome.ok) continue
    if (equalsSpec(answer, outcome.parsed)) return result(part.id, true, readFields(reading))
    parsedReadings.push({ reading, parsed: outcome.parsed })
  }
  for (const { reading, parsed } of parsedReadings) {
    const misconception = matchMisconception(part, answer, parsed)
    if (misconception) return result(part.id, false, { misconception, ...readFields(reading) })
  }
  return null
}

function checkChoice(part: ProblemPart, answer: ChoiceAnswer, response: StudentResponse): PartResult {
  if (response.kind !== 'choice') {
    const text = responseStrings(response)
    return result(part.id, false, { generic: text && text.every(isBlank) ? 'blank' : 'unparseable' })
  }
  if (!response.choiceId) return result(part.id, false, { generic: 'blank' })
  const choice = answer.choices.find((c) => c.id === response.choiceId)
  if (!choice) return result(part.id, false, { generic: 'unparseable' })
  if (choice.correct) return result(part.id, true)
  const misconception = choice.misconceptionId ? part.misconceptions.find((m) => m.id === choice.misconceptionId) : undefined
  return result(part.id, false, { misconception })
}

/** Check one part. Never throws. */
export function checkPart(part: ProblemPart, response: StudentResponse | null): PartResult {
  try {
    if (!response) return result(part.id, false, { generic: 'blank' })
    const answer = part.answer
    if (answer.kind === 'choice') return checkChoice(part, answer, response)
    const outcome = parseResponse(answer, response)
    if (!outcome.ok) return result(part.id, false, { generic: outcome.generic })
    const { parsed } = outcome
    if (equalsSpec(answer, parsed)) return result(part.id, true)
    const misconception = matchMisconception(part, answer, parsed)
    if (misconception) return result(part.id, false, { misconception })
    const other = reread(part, answer, response)
    if (other) return other
    return result(part.id, false, { generic: genericFor(answer, parsed) })
  } catch {
    return result(part.id, false, { generic: 'unparseable' })
  }
}

/** Check every part; `responses` is keyed by part id (missing = blank). */
export function checkProblem(problem: Problem, responses: Record<string, StudentResponse | null>): ProblemResult {
  const parts = problem.parts.map((p) => checkPart(p, responses[p.id] ?? null))
  return { correct: parts.length > 0 && parts.every((p) => p.correct), parts }
}

// ---------------------------------------------------------------------------
// LaTeX for display (mistakes log, solutions)
// ---------------------------------------------------------------------------

const TEXT_ESCAPES: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  $: '\\$',
  '&': '\\&',
  '#': '\\#',
  '^': '\\textasciicircum{}',
  _: '\\_',
  '%': '\\%',
  '~': '\\textasciitilde{}',
}

/** Wrap arbitrary text so KaTeX renders it literally: `textLatex('5 & up')` → "\\text{5 \\& up}". */
export function textLatex(text: string): string {
  return `\\text{${text.replace(/[\\{}$&#^_%~]/g, (ch) => TEXT_ESCAPES[ch] ?? ch)}}`
}

/** Convert a markdown label ("$6x$ only", "**None**") to LaTeX. */
export function markdownToLatex(markdown: string): string {
  const out: string[] = []
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g
  let last = 0
  let m: RegExpExecArray | null
  const pushText = (t: string) => {
    const plain = t.replace(/\*\*|__|\*/g, '')
    if (plain.trim() !== '') out.push(textLatex(plain))
  }
  while ((m = re.exec(markdown)) !== null) {
    pushText(markdown.slice(last, m.index))
    out.push((m[1] ?? m[2] ?? '').trim())
    last = m.index + m[0].length
  }
  pushText(markdown.slice(last))
  return out.join(' ')
}

const withPrefix = (prefix: string | undefined, body: string): string => (prefix ? `${prefix.trim()} ${body}` : body)

const bracket = (style: TupleAnswer['style'], slots: readonly string[]): string =>
  style === 'vector' ? `\\left[${slots.join(', ')}\\right]` : `\\left(${slots.join(', ')}\\right)`

const unitSuffix = (unit: string | undefined): string => (unit ? `\\ ${textLatex(unit)}` : '')

/**
 * Human-readable LaTeX for what the student entered ('' when blank).
 * Unreadable input is shown verbatim inside \text{} so it always renders.
 */
export function responseToLatex(part: ProblemPart, response: StudentResponse | null): string {
  try {
    if (!response) return ''
    const answer = part.answer
    if (response.kind === 'choice') {
      if (answer.kind !== 'choice') return ''
      const choice = answer.choices.find((c) => c.id === response.choiceId)
      return choice ? markdownToLatex(choice.label) : ''
    }
    const strings = responseStrings(response) ?? []
    if (strings.every(isBlank)) return ''
    const show = (latex: string): string => {
      const cleaned = cleanLatex(latex)
      if (cleaned === '') return '?'
      const readable = answer.kind === 'expression' ? compileExpression(latex, answer.vars, { dependentVar: dependentVarFor(answer) }).ok : parseNumberList(latex).ok
      return readable ? cleaned : textLatex(latex)
    }
    if (answer.kind === 'tuple' || response.kind === 'tuple') {
      const style = answer.kind === 'tuple' ? answer.style : 'point'
      const slots = answer.kind === 'tuple' ? tupleSlots(strings, answer.values.length) : strings
      return bracket(style, slots.map(show))
    }
    const text = strings.join(', ')
    const shown = show(text)
    const prefix = answer.kind === 'expression' || answer.kind === 'set' ? answer.prefixLatex : undefined
    const hasOwnLabel = /=/.test(cleanLatex(text))
    const unit = answer.kind === 'numeric' ? unitSuffix(answer.unit) : ''
    return withPrefix(hasOwnLabel ? undefined : prefix, shown) + unit
  } catch {
    return ''
  }
}

/** The correct answer as LaTeX, including its prefix/unit (e.g. "f'(x) = 6x^{2}", "\\left(2, -3\\right)"). */
export function answerToLatex(part: ProblemPart): string {
  return specToLatex(part.answer)
}

/** LaTeX for any answer spec (also used for misconception wrong answers). */
export function specToLatex(spec: AnswerSpec): string {
  switch (spec.kind) {
    case 'numeric':
      return spec.latex + unitSuffix(spec.unit)
    case 'expression':
      return spec.displayLatex ?? withPrefix(spec.prefixLatex, spec.latex)
    case 'choice': {
      const correct = spec.choices.find((c) => c.correct)
      return correct ? markdownToLatex(correct.label) : ''
    }
    case 'tuple':
      return bracket(spec.style, spec.latex)
    case 'set':
      return withPrefix(spec.prefixLatex, spec.latex.join(', '))
  }
}

/** Default student-facing hint for a generic mistake (B2 may override the copy). */
export function genericHint(generic: GenericMistake): string {
  switch (generic) {
    case 'sign':
      return 'Check your signs: your answer is the negative of the correct one.'
    case 'factor':
      return 'Close: your answer is off by a constant factor. Check your coefficients.'
    case 'rounding':
      return 'Very close. Check your rounding, or keep exact values until the last step.'
    case 'unsimplified':
      return 'Your answer is equivalent, but this question asks for a simplified form.'
    case 'unparseable':
      return 'We couldn’t read that answer. Check for missing brackets or symbols.'
    case 'blank':
      return 'Enter an answer in every box.'
    case 'partial-set':
      return 'Some of your values are right, but the list isn’t complete or has extra values.'
    case 'wrong-order':
      return 'Right numbers, wrong order. Check which value goes in each position.'
  }
}
