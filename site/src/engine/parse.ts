/**
 * Turns student/author LaTeX (MathLive output or plain typing) into numbers and
 * fast callable functions.
 *
 * Pipeline: `cleanLatex` (MathLive noise, unicode, units) → `stripAnswerPrefix`
 * ("y =", "f'(x) =") → `compileCore` in ./latex (a small purpose-built parser +
 * closure compiler; it replaced @cortex-js/compute-engine, ~1.5 MB gzipped, and
 * reads school notation the same way — see ./latex/parser.ts for the grammar and
 * the few deliberate differences, ./latex/differential.test.ts for the proof).
 *
 * Never throws: every entry point returns a `ParseResult`. Expressions are
 * compiled once (and cached), then evaluated many times.
 */
import { compileCore } from './latex/core'
import { fail, MAX_LENGTH, type ParseResult } from './latex/result'

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export type { ParseFailure, ParseFailureReason, ParseResult } from './latex/result'

/** A compiled expression. `evaluate` returns NaN where the expression is undefined or non-real. */
export interface CompiledExpression {
  /** the cleaned LaTeX that was compiled */
  readonly source: string
  readonly vars: readonly string[]
  evaluate(point: Readonly<Record<string, number>>): number
}

/**
 * Warms up the parser (a few microseconds now; it used to create the Compute
 * Engine). Kept so callers can still invoke it when a practice/quiz page mounts.
 */
export function preloadEngine(): void {
  compileExpression('3x^{2}+\\frac{1}{x}-\\sqrt{x}+\\sin x', ['x'])
  parseNumber('\\frac{3}{4}')
}

// ---------------------------------------------------------------------------
// LaTeX clean-up
// ---------------------------------------------------------------------------

/** Index of the brace that closes the group opening at `open` (s[open] === '{'), or -1. */
function matchBrace(s: string, open: number): number {
  let depth = 0
  for (let i = open; i < s.length; i++) {
    const ch = s[i]
    if (ch === '\\') {
      i++ // skip escaped char such as \{ or \}
      continue
    }
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/**
 * Replace every `\cmd[opt]{arg}` (for any cmd in `names`) by `replace(arg, cmd)`.
 * Unbalanced groups are left alone (the parser will report them).
 */
function replaceCommand(s: string, names: readonly string[], replace: (arg: string, cmd: string) => string): string {
  const re = new RegExp(`\\\\(${names.join('|')})(?![a-zA-Z])`, 'g')
  let out = ''
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(s)) !== null) {
    let i = m.index + m[0].length
    while (s[i] === ' ') i++
    if (s[i] === '[') {
      const close = s.indexOf(']', i)
      if (close === -1) continue
      i = close + 1
      while (s[i] === ' ') i++
    }
    if (s[i] !== '{') continue
    const close = matchBrace(s, i)
    if (close === -1) continue
    out += s.slice(last, m.index) + replace(s.slice(i + 1, close), m[1] ?? '')
    last = close + 1
    re.lastIndex = close + 1
  }
  return out + s.slice(last)
}

/** Units are first replaced by a sentinel; drop it plus any exponent on it (`\mathrm{cm}^{2}`). */
const UNIT = '\uE000' // private-use character: never appears in real input
function dropUnits(s: string): string {
  return s.replace(/\uE000\s*\^\s*(\{[^{}]*\}|\S)/g, '').replace(/\uE000/g, '')
}

const KNOWN_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp',
])
const OPERATOR_ALIASES: Record<string, string> = { cosec: 'csc', cotan: 'cot' }

const TEXT_COMMANDS = ['text', 'textrm', 'textit', 'textbf', 'textnormal', 'textsf', 'mbox', 'hbox']
const FONT_COMMANDS = ['mathrm', 'operatorname', 'mathit', 'mathbf', 'mathsf', 'boldsymbol', 'bm', 'mathnormal']

function unicodeToLatex(s: string): string {
  let out = s
    .replace(/[\u2212\u2012\u2013\u2014\uFE63\uFF0D]/g, '-')
    .replace(/[\u00D7\u2715\u2716]/g, '\\times ')
    .replace(/[\u00B7\u22C5\u2219]/g, '\\cdot ')
    .replace(/\u00F7/g, '\\div ')
    .replace(/\u03C0/g, '\\pi ')
    .replace(/\u221E/g, '\\infty ')
    .replace(/[\u2248\u2245]/g, '=')
    .replace(/[\u2032\u2019\u2018]/g, "'")
    .replace(/\u00B9/g, '^{1}')
    .replace(/\u00B2/g, '^{2}')
    .replace(/\u00B3/g, '^{3}')
    .replace(/[\u00A0\u2009\u200A\u202F\u2002\u2003]/g, ' ')
    .replace(/\u200B|\u200C|\u200D|\uFEFF/g, '')
  // √x, √2, √(x+1)
  out = out.replace(/\u221A\s*/g, '\u221A')
  let idx = out.indexOf('\u221A')
  while (idx !== -1) {
    const rest = out.slice(idx + 1)
    let arg = ''
    let consumed = 0
    if (rest.startsWith('(')) {
      let depth = 0
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === '(') depth++
        else if (rest[i] === ')') {
          depth--
          if (depth === 0) {
            arg = rest.slice(1, i)
            consumed = i + 1
            break
          }
        }
      }
    } else {
      const m = /^(\d+(?:\.\d+)?|[a-zA-Z]|\\[a-zA-Z]+|\{[^{}]*\})/.exec(rest)
      if (m) {
        arg = m[0].startsWith('{') ? m[0].slice(1, -1) : m[0]
        consumed = m[0].length
      }
    }
    out = consumed > 0 ? `${out.slice(0, idx)}\\sqrt{${arg}}${rest.slice(consumed)}` : `${out.slice(0, idx)}\\sqrt${rest}`
    idx = out.indexOf('\u221A')
  }
  return out
}

/**
 * Normalise LaTeX from MathLive or a keyboard into something the parser in
 * ./latex reads reliably. Does NOT strip "y =" style prefixes (see
 * `stripAnswerPrefix`). Example: `cleanLatex('\\left(x+1\\right)\\,\\text{cm}')` → `(x+1)`.
 */
export function cleanLatex(input: string): string {
  let s = unicodeToLatex(input)
  // MathLive placeholders: keep any value typed inside them.
  s = replaceCommand(s, ['placeholder'], (arg) => arg)
  // Words ("or"/"and" separate list items; anything else is a unit or a label) and units.
  s = replaceCommand(s, TEXT_COMMANDS, (arg) => (/^\s*(or|and|ou|et)\s*$/i.test(arg) ? ',' : UNIT))
  s = replaceCommand(s, FONT_COMMANDS, (arg, cmd) => {
    const name = arg.replace(/\s+/g, '')
    const alias = OPERATOR_ALIASES[name] ?? name
    if (KNOWN_FUNCTIONS.has(alias)) return `\\${alias} `
    if (/^[a-zA-Z]$/.test(name)) return name // \mathrm{e}, \mathrm{d}, \mathit{x}
    if (/^[0-9.]+$/.test(name)) return name
    if (cmd === 'operatorname') return `\\operatorname{${name}}` // let the parser decide
    return UNIT // a unit such as \mathrm{cm}
  })
  s = dropUnits(s)
  s = s
    .replace(/\\(?:left|right|mleft|mright)\s*\./g, '')
    .replace(/\\(?:left|right|mleft|mright|bigl|bigr|Bigl|Bigr|biggl|biggr|Biggl|Biggr|bigm|Bigm|big|Big|bigg|Bigg|middle)(?![a-zA-Z])/g, '')
    .replace(/\\(?:dfrac|tfrac|cfrac)(?![a-zA-Z])/g, '\\frac')
    .replace(/\\exponentialE(?![a-zA-Z])/g, 'e')
    .replace(/\\imaginaryI(?![a-zA-Z])/g, 'i')
    .replace(/\\differentialD(?![a-zA-Z])/g, 'd')
    .replace(/\\(?:lbrack)(?![a-zA-Z])/g, '[')
    .replace(/\\(?:rbrack)(?![a-zA-Z])/g, ']')
    .replace(/\\(?:lparen)(?![a-zA-Z])/g, '(')
    .replace(/\\(?:rparen)(?![a-zA-Z])/g, ')')
    .replace(/\\(?:lvert|rvert|vert)(?![a-zA-Z])/g, '|')
    .replace(/\\ast(?![a-zA-Z])/g, '\\cdot ')
    .replace(/\\(?:approx|doteq|coloneqq|eqqcolon)(?![a-zA-Z])/g, '=')
    .replace(/:=/g, '=')
    .replace(/\\hspace\s*\{[^{}]*\}/g, ' ')
    .replace(/\\(?:quad|qquad|enspace|thinspace|medspace|thickspace|negthinspace|negmedspace|negthickspace)(?![a-zA-Z])/g, ' ')
    .replace(/\\[,;:!> ]/g, ' ')
    .replace(/~/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return s
}

// ---------------------------------------------------------------------------
// Top-level splitting and "y =" prefixes
// ---------------------------------------------------------------------------

/**
 * Split at separators that are not nested inside {}, (), [] or \{ \}.
 * Example: `splitTopLevel('\\frac{1,2}{3}, 4', [','])` → `['\\frac{1,2}{3}', ' 4']`.
 */
export function splitTopLevel(s: string, separators: readonly string[]): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < s.length; i++) {
    const ch = s[i] as string
    if (ch === '\\') {
      // escaped delimiters such as \{ count as brackets; other commands are skipped whole
      const next = s[i + 1]
      if (next === '{') depth++
      else if (next === '}') depth = Math.max(0, depth - 1)
      i++
      continue
    }
    // note: MathLive's decimal comma "{,}" is nested, so it is never a separator
    if (ch === '{' || ch === '(' || ch === '[') depth++
    else if (ch === '}' || ch === ')' || ch === ']') depth = Math.max(0, depth - 1)
    else if (depth === 0 && separators.includes(ch)) {
      parts.push(s.slice(start, i))
      start = i + 1
    }
  }
  parts.push(s.slice(start))
  return parts
}

const GREEK = 'alpha|beta|gamma|delta|epsilon|theta|lambda|mu|rho|sigma|tau|phi|omega'

/** True if `lhs` is a name for the answer (y, f'(x), dy/dx, m_{tan}, ...) rather than maths to evaluate. */
export function isAnswerLabel(lhs: string): boolean {
  let s = lhs.replace(/\s+/g, '')
  if (s === '') return true
  s = s
    .replace(/\^\{((?:\\prime)+)\}/g, (_m, p: string) => "'".repeat(p.length / 6))
    .replace(/\^\\prime/g, "'")
    .replace(/\\prime/g, "'")
    .replace(/\^\{('+)\}/g, '$1')
    .replace(/\^\{?\(\d+\)\}?/g, "'")
  const name = `(?:[a-zA-Z]|\\\\(?:${GREEK}))`
  const sub = `(?:_(?:\\{[^{}]*\\}|[a-zA-Z0-9]))?`
  const args = `(?:\\([^()=]*\\))?`
  if (new RegExp(`^${name}${sub}'*${args}$`).test(s)) return true
  // a word such as "slope" or "answer" (typed letter by letter in MathLive)
  if (/^[a-zA-Z]{2,12}$/.test(s)) return true
  // Leibniz: \frac{dy}{dx}, \frac{d^{2}y}{dx^{2}}, \frac{d}{dx}(...)
  if (/^\\frac\{d(?:\^\{?\d+\}?)?[a-zA-Z]?\}\{d[a-zA-Z](?:\^\{?\d+\}?)?\}/.test(s)) return true
  if (/^d[a-zA-Z]\/d[a-zA-Z]$/.test(s)) return true
  return false
}

export type Stripped = { kind: 'value'; latex: string } | { kind: 'equation'; lhs: string; rhs: string }

/**
 * Remove a leading answer label: `stripAnswerPrefix("f'(x) = 6x")` → `{ kind: 'value', latex: '6x' }`.
 * A genuine equation such as `y - 3 = 2(x - 1)` is returned as `{ kind: 'equation' }`.
 * With a chain (`y = 2(x+1) = 2x + 2`) the last expression wins.
 */
export function stripAnswerPrefix(latex: string): Stripped {
  const segments = splitTopLevel(latex, ['='])
  if (segments.length === 1) return { kind: 'value', latex: latex.trim() }
  const first = (segments[0] ?? '').trim()
  const last = (segments[segments.length - 1] ?? '').trim()
  if (isAnswerLabel(first)) return { kind: 'value', latex: last }
  return { kind: 'equation', lhs: first, rhs: last }
}

// ---------------------------------------------------------------------------
// Compiled expressions
// ---------------------------------------------------------------------------

// Small LRU so the correct answer / misconception answers compile once per problem.
const CACHE_LIMIT = 400
const cache = new Map<string, ParseResult<CompiledExpression>>()

function cached(key: string, build: () => ParseResult<CompiledExpression>): ParseResult<CompiledExpression> {
  const hit = cache.get(key)
  if (hit) {
    cache.delete(key)
    cache.set(key, hit)
    return hit
  }
  const value = build()
  cache.set(key, value)
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  return value
}

export interface CompileOptions {
  /**
   * A variable the student may solve for implicitly, e.g. "y" so that
   * `y - 3 = 2(x - 1)` is read as `y = 2(x - 1) + 3`. Must not be in `vars`.
   */
  dependentVar?: string
}

/**
 * Compile an expression in `vars` once; evaluate it many times.
 * Example: `compileExpression('3x^{2}', ['x'])` → ok, `.evaluate({ x: 2 })` === 12.
 * Accepts and strips answer labels (`y =`, `f'(x) =`, `\frac{dy}{dx} =`).
 */
export function compileExpression(latex: string, vars: readonly string[], opts: CompileOptions = {}): ParseResult<CompiledExpression> {
  const varList = [...vars]
  const key = `${varList.join(',')}|${opts.dependentVar ?? ''}|${latex}`
  return cached(key, () => {
    try {
      const cleaned = cleanLatex(latex)
      if (cleaned === '') return fail('blank')
      if (cleaned.length > MAX_LENGTH) return fail('too-long')
      const stripped = stripAnswerPrefix(cleaned)
      if (stripped.kind === 'value') {
        const run = compileCore(stripped.latex, varList)
        if (!run.ok) return run
        return { ok: true, value: { source: stripped.latex, vars: varList, evaluate: (p) => run.value({ ...p }) } }
      }
      const dep = opts.dependentVar
      if (!dep || varList.includes(dep)) return fail('syntax', 'unexpected equation')
      const withDep = [...varList, dep]
      const lhs = compileCore(stripped.lhs, withDep)
      if (!lhs.ok) return lhs
      const rhs = compileCore(stripped.rhs, withDep)
      if (!rhs.ok) return rhs
      const F = (p: Readonly<Record<string, number>>, y: number) => lhs.value({ ...p, [dep]: y }) - rhs.value({ ...p, [dep]: y })
      // Solve F(point, y) = 0 for y, assuming F is linear in y (true for any line/explicit relation).
      const evaluate = (p: Readonly<Record<string, number>>): number => {
        const f0 = F(p, 0)
        const f1 = F(p, 1)
        const slope = f1 - f0
        if (!Number.isFinite(slope) || Math.abs(slope) < 1e-12) return Number.NaN
        const y = -f0 / slope
        const check = F(p, 2)
        if (!(Math.abs(check - (f0 + 2 * slope)) <= 1e-7 * Math.max(1, Math.abs(check)))) return Number.NaN
        return y
      }
      return { ok: true, value: { source: `${stripped.lhs}=${stripped.rhs}`, vars: varList, evaluate } }
    } catch (e) {
      return fail('syntax', e instanceof Error ? e.message : String(e))
    }
  })
}

// ---------------------------------------------------------------------------
// Numbers and lists of numbers
// ---------------------------------------------------------------------------

/** Resolve comma decimals / thousands separators in a plain numeral, or flag it as ambiguous. */
function resolveCommas(s: string, allowCommaDecimal: boolean): ParseResult<string> {
  let out = s.replace(/(\d)\{,\}(\d)/g, '$1.$2') // MathLive's explicit decimal comma
  if (!out.includes(',')) return { ok: true, value: out }
  const trimmed = out.trim()
  // 1,000,000 (two or more groups) is unambiguously a thousands separator
  if (/^[+-]?\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(trimmed)) return { ok: true, value: trimmed.replace(/,/g, '') }
  // "2,5" with no spaces may be a decimal comma; "2, 5" is a list
  const single = /^([+-]?)(\d+),(\d+)$/.exec(trimmed)
  if (single && allowCommaDecimal) {
    const [, sign, whole, frac] = single as unknown as [string, string, string, string]
    const zeroWhole = /^0+$/.test(whole)
    if (frac.length === 3 && !zeroWhole) return fail('ambiguous', `"${s}" could be a decimal comma or a thousands separator`)
    out = `${sign}${whole}.${frac}`
    return { ok: true, value: out }
  }
  return { ok: true, value: out }
}

export interface NumberOptions {
  /** accept "2,5" as 2.5 (only when it can't be a list or a thousands separator) */
  allowCommaDecimal?: boolean
}

/**
 * Read one real number: `parseNumber('\\frac{3}{4}')` → `{ ok: true, value: 0.75 }`.
 * Accepts decimals, fractions, roots, π, e, trig of constants, "x = 3" style prefixes.
 */
export function parseNumber(latex: string, opts: NumberOptions = {}): ParseResult<number> {
  try {
    const cleaned = cleanLatex(latex)
    if (cleaned === '') return fail('blank')
    if (cleaned.length > MAX_LENGTH) return fail('too-long')
    const stripped = stripAnswerPrefix(cleaned)
    if (stripped.kind === 'equation') return fail('not-a-number', 'equation')
    if (stripped.latex === '') return fail('blank')
    const commas = resolveCommas(stripped.latex, opts.allowCommaDecimal ?? true)
    if (!commas.ok) return commas
    if (splitTopLevel(commas.value, [',', ';']).length > 1) return fail('not-a-number', 'list')
    // Fast path for plain numerals.
    const plain = commas.value.replace(/\s+/g, '')
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(plain)) return { ok: true, value: Number(plain) }
    const run = compileCore(commas.value, [])
    if (!run.ok) return run.reason === 'unknown-symbol' ? fail('not-a-number', run.detail) : run
    const value = run.value({})
    if (!Number.isFinite(value)) return fail('not-a-number', String(value))
    return { ok: true, value }
  } catch (e) {
    return fail('syntax', e instanceof Error ? e.message : String(e))
  }
}

const BRACKET_PAIRS: readonly (readonly [string, string])[] = [
  ['(', ')'],
  ['[', ']'],
  ['\\{', '\\}'],
  ['\\langle', '\\rangle'],
  ['{', '}'],
]

/**
 * Remove one pair of wrapping brackets if they enclose everything:
 * `unwrapBrackets('(2, 3)')` → `'2, 3'`, but `unwrapBrackets('(1)+(2)')` is unchanged.
 */
export function unwrapBrackets(s: string): string {
  const t = s.trim()
  for (const [open, close] of BRACKET_PAIRS) {
    if (t.length >= open.length + close.length && t.startsWith(open) && t.endsWith(close)) {
      const inner = t.slice(open.length, t.length - close.length)
      // a balanced interior means the outer pair really belong together
      if (balanced(inner)) return inner.trim()
    }
  }
  return t
}

function balanced(s: string): boolean {
  let depth = 0
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === '\\') {
      i++
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') {
      depth--
      if (depth < 0) return false
    }
  }
  return depth === 0
}

/** Expand a single "\pm" into its two values: "x = \pm 2" → ["2", "-2"]. */
function expandPlusMinus(item: string): string[] {
  if (!/\\(pm|mp)(?![a-zA-Z])/.test(item)) return [item]
  return [item.replace(/\\(pm|mp)(?![a-zA-Z])/, '+'), item.replace(/\\(pm|mp)(?![a-zA-Z])/, '-')]
}

/**
 * Read a list of numbers separated by commas/semicolons/"or":
 * `parseNumberList('x = 2, x = -3')` → `{ ok: true, value: [2, -3] }`. Supports \pm and {braces}.
 */
export function parseNumberList(latex: string): ParseResult<number[]> {
  try {
    const cleaned = cleanLatex(latex)
    if (cleaned === '') return fail('blank')
    if (cleaned.length > MAX_LENGTH) return fail('too-long')
    let body = cleaned
    // A single top-level item may be a wrapped list: "x = \{2, -3\}" or "(2, 3)".
    // Otherwise each item strips its own label ("x = 2, x = -3").
    if (splitTopLevel(body, [',', ';']).length === 1) {
      const stripped = stripAnswerPrefix(body)
      if (stripped.kind === 'value') body = unwrapBrackets(stripped.latex)
    }
    const items = splitTopLevel(body, [',', ';'])
      .map((x) => x.trim())
      .filter((x) => x !== '')
      .flatMap(expandPlusMinus)
    if (items.length === 0) return fail('blank')
    const values: number[] = []
    for (const item of items) {
      const n = parseNumber(item, { allowCommaDecimal: false })
      if (!n.ok) return n
      values.push(n.value)
    }
    return { ok: true, value: values }
  } catch (e) {
    return fail('syntax', e instanceof Error ? e.message : String(e))
  }
}

/** Split a "(2, 3)" / "[1, -2, 4]" / "P(2, 3)" string into its slot strings. */
export function splitTupleLatex(latex: string): string[] {
  let s = cleanLatex(latex)
  const stripped = stripAnswerPrefix(s)
  if (stripped.kind === 'value') s = stripped.latex
  s = s.replace(/^[A-Z](?:_\{?[A-Za-z0-9]+\}?)?\s*(?=\()/, '') // "P(2, 3)" -> "(2, 3)"
  s = s.replace(/^\\vec\s*\{?[a-zA-Z]+\}?\s*/, '')
  return splitTopLevel(unwrapBrackets(s), [',', ';']).map((x) => x.trim())
}
