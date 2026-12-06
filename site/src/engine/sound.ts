/**
 * Is a generated part sound: does the answer checker accept its own answer, and match each
 * misconception's wrong answer to that misconception (not to the answer, not to another mistake)?
 *
 * A generator asks this of every candidate before it uses it (content/mcv4u/skills/derivative-of-b-to-the-x.ts,
 * `firstSound`). Feeding the answers to checkPart (check.ts) would answer it too, but that loads the
 * whole checker and its LaTeX parser into the course bundle that every page loads. So this module reads
 * only the LaTeX the generators write (numbers, x, e, + − ·, implicit products, powers in braces,
 * \frac, \ln, \log and \log_b) the way latex/parser.ts and latex/evaluate.ts read it, and compares
 * at the checker's own sample points with its tolerance (./samples.ts). Anything outside that small
 * language is refused, and a refused part counts as unsound.
 *
 * sound.test.ts holds this to checkPart: the same verdict for every part the generators make, over many
 * seeds and every target, and for broken parts built on purpose.
 */
import { MAX_LENGTH } from './latex/result'
import { evaluatePairs, pairsEqual, type Point } from './samples'
import type { ExpressionAnswer, ProblemPart } from './types'

type Fn = (p: Point) => number
/** Exact rational [numerator, denominator], as the parser keeps it for integer literals. */
type Rational = readonly [number, number]

/** A read expression: its value at a point, its exact value when the parser would know it, and whether it is e itself. */
interface Read {
  f: Fn
  /** the value doesn't depend on the point */
  c: boolean
  q?: Rational
  euler?: true
}

/** Not in the generators' language (or not readable at all): the part is not sound. */
class Refused extends Error {}

const refuse = (): never => {
  throw new Refused()
}

const gcd = (a: number, b: number): number => {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

function rational(n: number, d: number): Rational | undefined {
  if (d === 0 || !Number.isSafeInteger(n) || !Number.isSafeInteger(d)) return undefined
  const g = gcd(n, d) || 1
  const s = d < 0 ? -1 : 1
  return [(s * n) / g, (s * d) / g]
}

const constant = (v: number, q?: Rational): Read => (q ? { f: () => v, c: true, q } : { f: () => v, c: true })
/** Folded to a constant when every operand is constant (as latex/evaluate.ts does). */
function fold(parts: readonly Read[], f: Fn, q?: Rational): Read {
  let out: Read
  if (parts.every((p) => p.c)) {
    const v = f({})
    out = { f: () => v, c: true }
  } else out = { f, c: false }
  if (q) out.q = q
  return out
}

/** x^(p/q) for an exact rational exponent: real roots of negatives when q is odd (latex/evaluate.ts). */
function rationalPow(x: number, p: number, q: number): number {
  if (q === 1) return Math.pow(x, p)
  if (q % 2 === 0 || !(x < 0)) {
    if (q === 3 && p === 1) return Math.cbrt(x)
    return Math.pow(x, p / q)
  }
  const r = q === 3 && Math.abs(p) === 1 ? Math.cbrt(-x) ** Math.sign(p) : Math.pow(-x, p / q)
  return p % 2 !== 0 ? -r : r
}

function neg(a: Read): Read {
  const fa = a.f
  return fold([a], (p) => -fa(p), a.q && rational(-a.q[0], a.q[1]))
}

function bin(t: 'add' | 'sub' | 'mul' | 'div', a: Read, b: Read): Read {
  const fa = a.f
  const fb = b.f
  let q: Rational | undefined
  if (a.q && b.q) {
    const [a0, a1] = a.q
    const [b0, b1] = b.q
    if (t === 'add') q = rational(a0 * b1 + b0 * a1, a1 * b1)
    else if (t === 'sub') q = rational(a0 * b1 - b0 * a1, a1 * b1)
    else if (t === 'mul') q = rational(a0 * b0, a1 * b1)
    else q = b0 === 0 ? undefined : rational(a0 * b1, a1 * b0)
  }
  switch (t) {
    case 'add':
      return fold([a, b], (p) => fa(p) + fb(p), q)
    case 'sub':
      return fold([a, b], (p) => fa(p) - fb(p), q)
    case 'mul':
      return fold([a, b], (p) => fa(p) * fb(p), q)
    default:
      return fold([a, b], (p) => fa(p) / fb(p), q)
  }
}

function pow(base: Read, exp: Read): Read {
  const fa = base.f
  let q: Rational | undefined
  if (base.q && exp.q && exp.q[1] === 1 && Math.abs(exp.q[0]) <= 64) {
    const k = exp.q[0]
    const [a0, a1] = base.q
    if (!(k < 0 && a0 === 0)) {
      const top = a0 ** Math.abs(k)
      const bottom = a1 ** Math.abs(k)
      q = k >= 0 ? rational(top, bottom) : rational(bottom * Math.sign(top), Math.abs(top))
    }
  }
  if (exp.q) {
    const [p, d] = exp.q
    if (p === 0 && base.q && base.q[0] === 0) return constant(Number.NaN, q)
    if (base.euler) return constant(Math.exp(p / d))
    if (d === 1) return fold([base], (pt) => Math.pow(fa(pt), p), q)
    if (d === 2 && p === 1) return fold([base], (pt) => Math.sqrt(fa(pt)), q)
    return fold([base], (pt) => rationalPow(fa(pt), p, d), q)
  }
  const fb = exp.f
  if (base.euler) return fold([exp], (pt) => Math.exp(fb(pt)))
  // a power that isn't exact: only a positive constant base, where the parser's real-root rule never applies
  if (!base.c || !(fa({}) > 0)) refuse()
  return fold([base, exp], (pt) => Math.pow(fa(pt), fb(pt)))
}

// --- the parser's vocabulary (latex/parser.ts), enough to stop where it stops -------------------------

const FUNCTION_COMMANDS = new Set([
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'cosec', 'cotan', 'arcsin', 'arccos', 'arctan', 'arcsec', 'arccsc', 'arccot',
  'sinh', 'cosh', 'tanh', 'sech', 'csch', 'coth', 'arsinh', 'arcosh', 'artanh', 'arcsinh', 'arccosh', 'arctanh',
  'ln', 'log', 'lg', 'lb', 'exp',
])
const WORD_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'arcsin', 'arccos', 'arctan', 'arcsec', 'arccsc', 'arccot', 'asin', 'acos', 'atan',
  'sinh', 'cosh', 'tanh', 'sech', 'csch', 'coth', 'arcsinh', 'arccosh', 'arctanh', 'ln', 'log', 'lg', 'lb', 'exp', 'sqrt', 'cbrt', 'abs',
])
const UNSUPPORTED_WORDS = new Set([
  'max', 'min', 'floor', 'ceil', 'sgn', 'sign', 'root', 'mod', 'gcd', 'lcm', 'det', 'erf', 'gamma', 'Gamma', 'arg',
  'cis', 'sinc', 'deg', 'arsinh', 'arcosh', 'artanh',
])
const RELATIONS = ['le', 'leq', 'ge', 'geq', 'ne', 'neq', 'lt', 'gt', 'equiv', 'leqslant', 'geqslant', 'to', 'rightarrow', 'Rightarrow', 'implies', 'iff', 'mapsto', 'gets', 'leftarrow']
const NON_FACTOR_COMMANDS = new Set(['cdot', 'times', 'div', 'pm', 'mp', 'over', '%', 'degree', 'circ', 'prime', ',', ';', ':', '!', '}', 'rangle', 'right', 'mright', ...RELATIONS])
const MIXED = /^(\d+(?:\s+\d+)*)\s*\\frac\s*(?:\{\s*(\d+)\s*\}|(\d))\s*(?:\{\s*(\d+)\s*\}|(\d))/

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9'
const isLetter = (c: string | undefined): boolean => c !== undefined && ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'))
const isSpace = (c: string | undefined): boolean => c === ' ' || c === '\t' || c === '\n' || c === '\r'

function isWordFunction(run: string): boolean {
  if (WORD_FUNCTIONS.has(run)) return true
  const lower = run.toLowerCase()
  return run.length > 1 && run === run[0] + lower.slice(1) && run[0] !== lower[0] && WORD_FUNCTIONS.has(lower)
}

/** The answer box's clean-up (parse.ts cleanLatex) for plain ASCII maths with no words or units. */
function clean(latex: string): string {
  if (/[^\x20-\x7e]/.test(latex) || /\\(?:text|math|operatorname|placeholder|mbox|hbox|bm|boldsymbol|exponentialE|imaginaryI|differentialD|l(?:brack|paren|vert)|r(?:brack|paren|vert)|vert|ast|approx|doteq|coloneqq|eqqcolon|hspace)/.test(latex)) refuse()
  const s = latex
    .replace(/\\(?:left|right|mleft|mright)\s*\./g, '')
    .replace(/\\(?:left|right|mleft|mright|bigl|bigr|Bigl|Bigr|biggl|biggr|Biggl|Biggr|bigm|Bigm|big|Big|bigg|Bigg|middle)(?![a-zA-Z])/g, '')
    .replace(/\\(?:dfrac|tfrac|cfrac)(?![a-zA-Z])/g, '\\frac')
    .replace(/\\(?:quad|qquad|enspace|thinspace|medspace|thickspace|negthinspace|negmedspace|negthickspace)(?![a-zA-Z])/g, ' ')
    .replace(/\\[,;:!> ]/g, ' ')
    .replace(/~/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (s === '' || s.length > MAX_LENGTH || /[=<>,;:|!'%]/.test(s) || s.includes(':=')) refuse()
  // a full stop at the end is ignored (parseLatex)
  return s.replace(/\.\s*$/, '')
}

/** Reads the generators' LaTeX into a function, the way latex/parser.ts and latex/evaluate.ts would. */
class Reader {
  private i = 0
  private readonly s: string
  private readonly vars: ReadonlySet<string>

  constructor(s: string, vars: readonly string[]) {
    this.s = s
    this.vars = new Set(vars)
  }

  read(): Fn {
    return this.body(null).f
  }

  private skipBlank(from: number): number {
    const s = this.s
    let k = from
    for (;;) {
      const c = s[k]
      if (isSpace(c)) k++
      else if (c === '\\' && (k + 1 >= s.length || isSpace(s[k + 1]))) k++
      else if (c === '{') {
        let j = k + 1
        while (isSpace(s[j])) j++
        if (s[j] !== '}') return k
        k = j + 1
      } else return k
    }
  }

  private ws(): void {
    this.i = this.skipBlank(this.i)
  }

  private cmdAt(at: number): { name: string; end: number } | null {
    const s = this.s
    if (s[at] !== '\\') return null
    let j = at + 1
    if (isLetter(s[j])) while (isLetter(s[j])) j++
    else if (j < s.length) j++
    return { name: s.slice(at + 1, j), end: j }
  }

  /** `+-` together is ± to the parser, which it refuses. */
  private noPlusMinus(): void {
    const c = this.s[this.i]
    const n = this.s[this.i + 1]
    if ((c === '+' && n === '-') || (c === '-' && n === '+')) refuse()
  }

  private body(closer: string | null): Read {
    const node = this.sum()
    this.ws()
    const c = this.s[this.i]
    if (closer === null ? c !== undefined : c !== closer) refuse()
    return node
  }

  private sum(): Read {
    let left = this.signed()
    for (;;) {
      this.ws()
      const c = this.s[this.i]
      if (c === '+' || c === '-') {
        this.noPlusMinus()
        this.i++
        left = bin(c === '+' ? 'add' : 'sub', left, this.signed())
        continue
      }
      const cmd = this.cmdAt(this.i)
      if (cmd && (cmd.name === 'pm' || cmd.name === 'mp' || cmd.name === 'over')) refuse()
      return left
    }
  }

  /** Leading signs, then a product (and the same after `\cdot`). */
  private signed(chain = false): Read {
    let negative = false
    for (;;) {
      this.ws()
      const c = this.s[this.i]
      if (c !== '-' && c !== '+') break
      this.noPlusMinus()
      if (c === '-') negative = !negative
      this.i++
    }
    const node = chain ? this.implicit(false) : this.product()
    return negative ? neg(node) : node
  }

  private product(): Read {
    let left = this.implicit(false)
    for (;;) {
      this.ws()
      const op = this.explicitOp()
      if (op === null) return left
      left = bin(op, left, this.signed(true))
    }
  }

  private explicitOp(): 'mul' | 'div' | null {
    const c = this.s[this.i]
    if (c === '*' && this.s[this.i + 1] !== '*') {
      this.i++
      return 'mul'
    }
    if (c === '/') {
      this.i++
      return 'div'
    }
    const cmd = this.cmdAt(this.i)
    if (cmd && (cmd.name === 'cdot' || cmd.name === 'times' || cmd.name === 'div')) {
      this.i = cmd.end
      return cmd.name === 'div' ? 'div' : 'mul'
    }
    return null
  }

  /** Factors side by side; a function's argument also ends before the next function. */
  private implicit(stopAtFunction: boolean): Read {
    this.ws()
    this.noMixedNumber()
    let node = this.factor()
    for (;;) {
      this.ws()
      if (!this.canStartFactor()) return node
      if (stopAtFunction && this.atFunction()) return node
      node = bin('mul', node, this.factor())
    }
  }

  /** `2\frac{1}{2}` alone is a mixed number to the parser: never written by a generator, so refused. */
  private noMixedNumber(): void {
    const m = MIXED.exec(this.s.slice(this.i))
    if (!m) return
    const whole = Number((m[1] as string).replace(/\s+/g, ''))
    const top = Number(m[2] ?? m[3])
    const bottom = Number(m[4] ?? m[5])
    if (!(top >= 1 && bottom >= 2) || !Number.isSafeInteger(whole)) return
    const save = this.i
    const k = this.skipBlank(this.i + m[0].length)
    this.i = k
    const next = this.s[k]
    const cmd = this.cmdAt(k)
    const continues = this.canStartFactor() || next === '^' || next === '!' || next === "'" || next === '_' || cmd?.name === '%' || cmd?.name === 'degree'
    this.i = save
    if (!continues) refuse()
  }

  private canStartFactor(): boolean {
    const c = this.s[this.i]
    if (c === undefined) return false
    if (isDigit(c) || c === '.' || isLetter(c)) return true
    if (c === '(' || c === '[' || c === '{' || c === '|') return true
    if (c === '\\') {
      const cmd = this.cmdAt(this.i)
      return cmd !== null && cmd.name !== '' && !NON_FACTOR_COMMANDS.has(cmd.name)
    }
    return false
  }

  private atFunction(): boolean {
    const cmd = this.cmdAt(this.i)
    if (cmd) return FUNCTION_COMMANDS.has(cmd.name) || cmd.name === 'operatorname'
    const s = this.s
    if (!isLetter(s[this.i]) || isLetter(s[this.i - 1])) return false
    return isWordFunction(this.letterRun(this.i))
  }

  private letterRun(at: number): string {
    let j = at
    while (isLetter(this.s[j])) j++
    return this.s.slice(at, j)
  }

  /** A primary with at most one power after it. */
  private factor(): Read {
    let base = this.primary()
    let hadPower = false
    for (;;) {
      const save = this.i
      this.ws()
      const c = this.s[this.i]
      if (c === '^' || (c === '*' && this.s[this.i + 1] === '*')) {
        if (hadPower) refuse()
        this.i += c === '^' ? 1 : 2
        base = pow(base, this.superscript())
        hadPower = true
        continue
      }
      if (c === '_' || c === '!' || c === "'") refuse()
      const cmd = this.cmdAt(this.i)
      if (cmd?.name === 'degree' || cmd?.name === 'prime') refuse()
      this.i = save
      return base
    }
  }

  private primary(): Read {
    this.ws()
    const c = this.s[this.i]
    if (c === undefined) return refuse()
    if (isDigit(c) || c === '.') return this.number()
    if (isLetter(c)) return this.letter()
    if (c === '(') return this.group(')')
    if (c === '[') return this.group(']')
    if (c === '{') return this.group('}')
    if (c === '\\') return this.command()
    return refuse()
  }

  private group(close: string): Read {
    this.i++
    this.ws()
    if (this.s[this.i] === close) refuse()
    const inner = this.body(close)
    this.i++
    return inner
  }

  private readDigits(): string {
    let d = ''
    while (isDigit(this.s[this.i])) d += this.s[this.i++]
    return d
  }

  /** Digit groups separated by spaces join up ("1 000" is 1000). */
  private readDigitGroups(first: string): string {
    let out = first
    for (;;) {
      const k = this.skipBlank(this.i)
      if (k === this.i || !isDigit(this.s[k])) return out
      this.i = k
      out += this.readDigits()
    }
  }

  private number(): Read {
    const s = this.s
    let whole = this.readDigits()
    if (whole !== '') whole = this.readDigitGroups(whole)
    let frac = ''
    let hasDot = false
    const k = this.skipBlank(this.i)
    if (s[this.i] === '.' || (k > this.i && whole !== '' && s[k] === '.' && isDigit(s[k + 1]))) {
      this.i = (s[this.i] === '.' ? this.i : k) + 1
      hasDot = true
      frac = this.readDigits()
      if (frac !== '') frac = this.readDigitGroups(frac)
    }
    if (s[this.i] === '{' && s[this.i + 1] === ',') refuse()
    if (whole === '' && frac === '') refuse()
    if (hasDot && frac === '' && isLetter(s[this.i])) refuse()
    if (hasDot && this.cmdAt(this.i)?.name === 'overline') refuse()
    const text = `${whole || '0'}${hasDot && frac !== '' ? `.${frac}` : ''}`
    let value = Number(text)
    // scientific notation straight after the digits: 2e3
    const e = s[this.i]
    if (!(hasDot && frac === '') && (e === 'e' || e === 'E')) {
      const sign = s[this.i + 1]
      const at = sign === '+' || sign === '-' ? this.i + 2 : this.i + 1
      if (isDigit(s[at])) {
        this.i = at
        value = Number(`${text}e${sign === '-' ? '-' : ''}${this.readDigits()}`)
        hasDot = true
      }
    }
    if (s[this.i] === '.') refuse()
    if (hasDot && frac !== '') {
      const k3 = this.skipBlank(this.i)
      if (k3 > this.i && s[k3] === '.' && isDigit(s[k3 + 1])) refuse()
    }
    return constant(value, hasDot ? undefined : rational(value, 1))
  }

  private letter(): Read {
    const s = this.s
    const start = this.i
    if (!isLetter(s[start - 1])) {
      const run = this.letterRun(start)
      // a word typed for a function, or a word the parser refuses: never written by a generator
      if (isWordFunction(run) || UNSUPPORTED_WORDS.has(run)) refuse()
    }
    // "pi" is π, a letter then digits is a subscripted name, and x_1 is too
    if (s[start] === 'p' && s[start + 1] === 'i') refuse()
    const ch = s[start] as string
    this.i = start + 1
    if (isDigit(s[this.i]) || s[this.i] === '_') refuse()
    return this.symbol(ch)
  }

  private symbol(name: string): Read {
    if (name === 'e') return { f: () => Math.E, c: true, euler: true }
    if (!this.vars.has(name)) refuse()
    return {
      f: (p) => {
        const v = p[name]
        return typeof v === 'number' ? v : Number.NaN
      },
      c: false,
    }
  }

  private command(): Read {
    const cmd = this.cmdAt(this.i)
    if (!cmd || cmd.name === '') return refuse()
    this.i = cmd.end
    if (cmd.name === 'ln') return this.fn(false)
    if (cmd.name === 'log') return this.fn(true)
    if (cmd.name === 'frac') return this.frac()
    return refuse()
  }

  /** \ln or \log (base 10, or \log_b): its argument in brackets, or the factors after it. */
  private fn(log: boolean): Read {
    let base: Read | null = null
    for (;;) {
      this.ws()
      const c = this.s[this.i]
      if (c === '_' && log && base === null) {
        this.i++
        base = this.scriptOperand('one')
        continue
      }
      if (c === '^' || c === '_' || c === "'") refuse()
      break
    }
    this.ws()
    const c = this.s[this.i]
    const arg = c === '(' || c === '[' ? this.group(c === '(' ? ')' : ']') : this.implicitArgument()
    const fa = arg.f
    if (!log) return fold([arg], (p) => Math.log(fa(p)))
    if (base === null) return fold([arg], (p) => Math.log10(fa(p)))
    const b = base.q
    if (b && b[1] === 1 && b[0] === 10) return fold([arg], (p) => Math.log10(fa(p)))
    if (b && b[1] === 1 && b[0] === 2) return fold([arg], (p) => Math.log2(fa(p)))
    const fb = base.f
    return fold([arg, base], (p) => Math.log(fa(p)) / Math.log(fb(p)))
  }

  private implicitArgument(): Read {
    let negative = false
    for (;;) {
      this.ws()
      const c = this.s[this.i]
      if (c !== '-' && c !== '+') break
      this.noPlusMinus()
      if (c === '-') negative = !negative
      this.i++
    }
    if (!this.canStartFactor() || this.s[this.i] === '.') refuse()
    const node = this.implicit(true)
    return negative ? neg(node) : node
  }

  private frac(): Read {
    const top = this.macroArg()
    const bottom = this.macroArg()
    // \frac{d}{dx} is a derivative operator, never an answer
    const t = top.raw.replace(/\s+/g, '')
    const b = bottom.raw.replace(/\s+/g, '')
    if (/^d(?:\^(?:\{\d+\}|\d))?(?:[a-zA-Z]|\\[a-zA-Z]+|\(|\{|$)/.test(t) && /^d[a-zA-Z](?:\^(?:\{\d+\}|\d))?$/.test(b)) refuse()
    return bin('div', top.node, bottom.node)
  }

  private macroArg(): { node: Read; raw: string } {
    while (isSpace(this.s[this.i])) this.i++
    const s = this.s
    const c = s[this.i]
    if (c === '{') {
      const start = this.i + 1
      this.i++
      this.ws()
      if (s[this.i] === '}') refuse()
      const node = this.body('}')
      const raw = s.slice(start, this.i)
      this.i++
      return { node, raw }
    }
    if (isDigit(c)) {
      this.i++
      return { node: constant(Number(c), rational(Number(c), 1)), raw: c as string }
    }
    if (isLetter(c)) {
      this.i++
      return { node: this.symbol(c as string), raw: c as string }
    }
    return refuse()
  }

  /** After `^`: `{...}`, a sign and a token, or one token (a number literal, a letter). */
  private superscript(): Read {
    while (isSpace(this.s[this.i])) this.i++
    if (this.s[this.i] === '{') {
      let j = this.i + 1
      while (isSpace(this.s[j])) j++
      if (this.s[j] === '}') refuse()
    }
    this.ws()
    const c = this.s[this.i]
    if (c === '{') {
      if (/^\{\s*(?:\\circ|\\prime|')/.test(this.s.slice(this.i))) refuse()
      return this.group('}')
    }
    if (c === '-' || c === '+') {
      this.noPlusMinus()
      this.i++
      const t = this.scriptOperand('number')
      return c === '-' ? neg(t) : t
    }
    return this.scriptOperand('number')
  }

  /** One script token: 'number' a number literal, 'one' a single digit (an unbraced log base). */
  private scriptOperand(digits: 'number' | 'one'): Read {
    this.ws()
    const s = this.s
    const c = s[this.i]
    if (c === undefined) return refuse()
    if (isDigit(c) || c === '.') {
      const start = this.i
      if (digits === 'one' && isDigit(c)) {
        this.i++
        return constant(Number(c), rational(Number(c), 1))
      }
      let text = this.readDigits()
      if (digits === 'number' && s[this.i] === '.' && isDigit(s[this.i + 1])) {
        this.i++
        text += `.${this.readDigits()}`
      }
      if (text === '') refuse()
      if (digits === 'number' && text.length > 1 && !text.includes('.') && s[this.skipBlank(this.i)] === '^') {
        this.i = start + 1
        return constant(Number(c), rational(Number(c), 1))
      }
      const v = Number(text)
      return constant(v, text.includes('.') ? undefined : rational(v, 1))
    }
    if (isLetter(c)) {
      this.i++
      return this.symbol(c as string)
    }
    if (c === '{') return this.group('}')
    if (c === '(') return this.group(')')
    return refuse()
  }
}

/**
 * The value of generated LaTeX at a point, as the checker would compute it; null when it is outside
 * the generators' language or can't be read.
 */
export function generatedFormula(latex: string, vars: readonly string[]): Fn | null {
  try {
    return new Reader(clean(latex), vars).read()
  } catch (e) {
    if (e instanceof Refused) return null
    throw e
  }
}

/** What the student types to give exactly this answer, without the label in front ("y' =" is read as a label). */
const typedLatex = (spec: ExpressionAnswer): string => spec.displayLatex ?? spec.latex

/**
 * The verdict checkPart gives every expression answer of the part, read without the checker: the
 * answer must be accepted, and each misconception's wrong answer must be wrong and matched to it.
 * Parts with no expression answer are sound.
 */
export function soundPart(part: ProblemPart): boolean {
  const answer = part.answer
  if (answer.kind !== 'expression') return true
  const reference = generatedFormula(answer.latex, answer.vars)
  const typed = generatedFormula(typedLatex(answer), answer.vars)
  if (!reference || !typed || !pairsEqual(evaluatePairs(reference, typed, answer))) return false
  // each misconception's own wrong answer, read once, in order (the checker takes the first match)
  const mistakes: { id: string; spec: ExpressionAnswer; f: Fn | null }[] = []
  for (const m of part.misconceptions) {
    const w = m.wrongAnswer
    if (w && w.kind === 'expression') mistakes.push({ id: m.id, spec: w, f: generatedFormula(w.latex, w.vars) })
  }
  return mistakes.every(({ id, spec }) => {
    const student = generatedFormula(typedLatex(spec), answer.vars)
    if (!student) return false
    if (pairsEqual(evaluatePairs(reference, student, answer))) return false
    const first = mistakes.find((o) => o.f !== null && pairsEqual(evaluatePairs(o.f, student, o.spec)))
    // no match at all: the checker would only try other readings of generated LaTeX, never sound here
    return first?.id === id
  })
}
