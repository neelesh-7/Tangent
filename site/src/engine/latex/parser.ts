/**
 * A small, purpose-built LaTeX → AST parser for the maths students type in
 * MathLive (and authors write in skills). It replaces @cortex-js/compute-engine
 * on the answer-checking path (~1.5 MB gzipped) and mirrors that engine's
 * reading of school notation, so answers are judged the same way:
 *
 *  - numbers `3`, `0.75`, `.5`, `1 000` (digit groups), `2e3` (scientific), `75\%`, `0.\overline{3}`;
 *  - `\frac{a}{b}` (also `\frac12`), `\sqrt{x}`, `\sqrt[n]{x}`, `x^{...}`, `x^2`, `x^-1`, `x^(1/2)`, `x**2`;
 *  - implicit multiplication (`2x`, `3(x+1)`, `x\sqrt{x}`, `2\pi`), which binds tighter than `/`
 *    and `\cdot` (`1/2x` is 1/(2x), as in the Compute Engine);
 *  - `\sin \cos \tan \sec \csc \cot` (+ inverse/hyperbolic), `\ln \log \log_b \exp`, bare `sin(x)`, `sqrt(2)`;
 *    `\sin^2 x` is (sin x)², `\sin^{-1}x` is arcsin x;
 *  - `|x|`, `( )`, `{ }`, `[ ]`, constants `\pi`, `e`, `\infty`; `x!` (gamma), degrees `30^{\circ}`.
 *
 * Deliberate differences from the Compute Engine (documented improvements, see
 * differential.test.ts):
 *  1. `[ ]` group like `( )` (the engine reads `[x+1]` as a list and rejects it).
 *  2. A function written without brackets takes the factors right after it, up to the
 *     next `+ - \cdot \times * / \div` or the next function: `\sin x\cdot e^{x}` is
 *     (sin x)(e^x) and `\ln x\sin x` is (ln x)(sin x) (the engine reads sin(x·e^x), ln(x sin x)).
 *  3. An allowed variable followed by brackets multiplies: `x(3)`, `y(2x+1)` (the engine
 *     reads them as calls of an unknown function unless the brackets contain that letter).
 *  4. A degree sign is a unit outside trig functions (`60^{\circ}` = 60); inside a trig
 *     argument it converts to radians (`\sin 30^{\circ}` = 0.5). The engine always converts.
 *  5. `\degree`, `°`, `\arccot`, `\arcsec`, `\arccsc`, `\sin\sin x` and `2{,}5x` (decimal comma)
 *     are read; the engine rejects them (or reads `2{,}5` as 25).
 *  6. An empty exponent box `x^{}` is a syntax error. The engine skipped it and used whatever
 *     followed as the power: `x^{}-4` was x^{-4}, `x^{}2` was x^2, `x^{}+1` was x.
 *  7. MathLive writes a one-digit script without braces, so an unbraced `\log` base is one digit, as
 *     in TeX: `\log_54x` is log base 5 of 4x (the engine read base 54). Digits in a power that run
 *     into another power end after one digit: `x^22^{x}` is x²·2ˣ (the engine rejected it).
 *
 * The parser never evaluates; see ./evaluate.ts.
 */
import type { ParseFailureReason } from './result'

// ---------------------------------------------------------------------------
// AST
// ---------------------------------------------------------------------------

/** Exact rational [numerator, denominator] (denominator > 0, lowest terms). */
export type Rational = readonly [number, number]

export type FnName =
  | 'sin' | 'cos' | 'tan' | 'sec' | 'csc' | 'cot'
  | 'arcsin' | 'arccos' | 'arctan' | 'arcsec' | 'arccsc' | 'arccot'
  | 'sinh' | 'cosh' | 'tanh' | 'sech' | 'csch' | 'coth' | 'arsinh' | 'arcosh' | 'artanh'
  | 'ln' | 'log10' | 'log2' | 'exp' | 'sqrt' | 'cbrt' | 'abs' | 'fact'

export type Node =
  | { t: 'num'; v: number; q?: Rational; euler?: true }
  | { t: 'sym'; name: string }
  | { t: 'nothing' }
  | { t: 'neg'; a: Node }
  | { t: 'add' | 'sub' | 'mul' | 'div' | 'pow'; a: Node; b: Node }
  | { t: 'root'; a: Node; n: Node }
  | { t: 'fn'; f: FnName; a: Node }
  | { t: 'log'; a: Node; base: Node }

export class LatexError extends Error {
  readonly reason: ParseFailureReason
  constructor(reason: ParseFailureReason, detail: string) {
    super(detail)
    this.reason = reason
  }
}

const gcd = (a: number, b: number): number => {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

/** Exact rational from integers, or undefined when it can't be represented exactly. */
export function rational(n: number, d: number): Rational | undefined {
  if (d === 0 || !Number.isSafeInteger(n) || !Number.isSafeInteger(d)) return undefined
  const g = gcd(n, d) || 1
  const s = d < 0 ? -1 : 1
  return [(s * n) / g, (s * d) / g]
}

const num = (v: number, q?: Rational): Node => (q ? { t: 'num', v, q } : { t: 'num', v })
const int = (v: number): Node => num(v, rational(v, 1))
const PI: Node = { t: 'num', v: Math.PI }
const EULER: Node = { t: 'num', v: Math.E, euler: true }
/** The imaginary unit: never a real answer, so it poisons the value (NaN), as the old engine's toReal did. */
const IMAGINARY: Node = { t: 'num', v: Number.NaN }
const NOTHING: Node = { t: 'nothing' }
const DEG: Node = { t: 'num', v: Math.PI / 180 }
const neg = (a: Node): Node => ({ t: 'neg', a })
const fn = (f: FnName, a: Node): Node => ({ t: 'fn', f, a })
const bin = (t: 'add' | 'sub' | 'mul' | 'div' | 'pow', a: Node, b: Node): Node => ({ t, a, b })

/** Juxtaposition: an empty group `{}` vanishes (`x{}` is x), as in the Compute Engine. */
const juxt = (a: Node, b: Node): Node => (a.t === 'nothing' ? b : b.t === 'nothing' ? a : bin('mul', a, b))

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

const FUNCTION_COMMANDS: Readonly<Record<string, FnName>> = {
  sin: 'sin', cos: 'cos', tan: 'tan', sec: 'sec', csc: 'csc', cot: 'cot', cosec: 'csc', cotan: 'cot',
  arcsin: 'arcsin', arccos: 'arccos', arctan: 'arctan', arcsec: 'arcsec', arccsc: 'arccsc', arccot: 'arccot',
  sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', sech: 'sech', csch: 'csch', coth: 'coth',
  arsinh: 'arsinh', arcosh: 'arcosh', artanh: 'artanh', arcsinh: 'arsinh', arccosh: 'arcosh', arctanh: 'artanh',
  ln: 'ln', log: 'log10', lg: 'log10', lb: 'log2', exp: 'exp',
}

/** Names typed without a backslash (plain keyboard input: `sin(x)`, `sqrt 2`). */
const WORD_FUNCTIONS: Readonly<Record<string, FnName>> = {
  sin: 'sin', cos: 'cos', tan: 'tan', sec: 'sec', csc: 'csc', cot: 'cot',
  arcsin: 'arcsin', arccos: 'arccos', arctan: 'arctan', arcsec: 'arcsec', arccsc: 'arccsc', arccot: 'arccot',
  asin: 'arcsin', acos: 'arccos', atan: 'arctan',
  sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', sech: 'sech', csch: 'csch', coth: 'coth',
  arcsinh: 'arsinh', arccosh: 'arcosh', arctanh: 'artanh',
  ln: 'ln', log: 'log10', lg: 'log10', lb: 'log2', exp: 'exp', sqrt: 'sqrt', cbrt: 'cbrt', abs: 'abs',
}

/** Words the engine knew as functions we don't accept in an answer. */
const UNSUPPORTED_WORDS = new Set([
  'max', 'min', 'floor', 'ceil', 'sgn', 'sign', 'root', 'mod', 'gcd', 'lcm', 'det', 'erf', 'gamma', 'Gamma', 'arg',
  'cis', 'sinc', 'deg', 'arsinh', 'arcosh', 'artanh',
])

const TRIG = new Set<FnName>(['sin', 'cos', 'tan', 'sec', 'csc', 'cot'])
/** Functions the engine parses as trig (a bracket after a space is still their argument). */
const TRIG_FAMILY = new Set<FnName>([
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'arcsin', 'arccos', 'arctan', 'arcsec', 'arccsc', 'arccot',
  'sinh', 'cosh', 'tanh', 'sech', 'csch', 'coth', 'arsinh', 'arcosh', 'artanh',
])

/** `f^{-1}` is the inverse function (as in the engine): `\sin^{-1}` = arcsin, `\arctan^{-1}` = tan, `\ln^{-1}` = exp. */
const INVERSE: Partial<Record<FnName, FnName>> = {
  sin: 'arcsin', cos: 'arccos', tan: 'arctan', sec: 'arcsec', csc: 'arccsc', cot: 'arccot',
  arcsin: 'sin', arccos: 'cos', arctan: 'tan', arcsec: 'sec', arccsc: 'csc', arccot: 'cot',
  sinh: 'arsinh', cosh: 'arcosh', tanh: 'artanh', arsinh: 'sinh', arcosh: 'cosh', artanh: 'tanh',
  ln: 'exp', exp: 'ln',
}

const GREEK = new Set([
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta', 'vartheta', 'iota', 'kappa',
  'lambda', 'mu', 'nu', 'xi', 'omicron', 'rho', 'varrho', 'sigma', 'varsigma', 'tau', 'upsilon', 'phi', 'varphi',
  'chi', 'psi', 'omega', 'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega',
])

/** Notation that is maths, but not an acceptable answer (it would do the work for the student, or isn't a real number). */
const UNSUPPORTED_COMMANDS = new Set([
  'int', 'iint', 'iiint', 'oint', 'sum', 'prod', 'lim', 'limsup', 'liminf', 'partial', 'nabla', 'binom', 'choose',
  'displaystyle', 'textstyle', 'scriptstyle', 'color', 'textcolor', 'overline', 'underline', 'vec', 'overrightarrow',
  'bar', 'hat', 'tilde', 'dot', 'ddot', 'mathbb', 'mathcal', 'mathfrak', 'max', 'min', 'sup', 'inf', 'det', 'gcd',
  'deg', 'arg', 'dim', 'ker', 'Pr', 'exp_', 'cdots', 'ldots', 'dots', 'vdots', 'ddots', 'langle', 'rangle', 'lfloor',
  'rfloor', 'lceil', 'rceil', 'floor', 'ceil', 'mod', 'bmod', 'pmod', 'land', 'lor', 'neg', 'lnot', 'forall', 'exists',
  'in', 'notin', 'subset', 'subseteq', 'cup', 'cap', 'setminus', 'emptyset', 'varnothing', 'prime', 'Re', 'Im', 'wp',
  'aleph', 'hbar', 'ell', 'angle', 'triangle', 'perp', 'parallel', 'cong', 'sim', 'simeq', 'propto', 'cross', 'wedge',
  'otimes', 'oplus', 'circ', 'bullet', 'star', 'overset', 'underset', 'stackrel', 'boxed', 'cancel', 'not', '|',
])

const RELATIONS = new Set(['le', 'leq', 'ge', 'geq', 'ne', 'neq', 'lt', 'gt', 'equiv', 'leqslant', 'geqslant', 'to', 'rightarrow', 'Rightarrow', 'implies', 'iff', 'mapsto', 'gets', 'leftarrow'])

/** Commands that can never begin a factor (operators, closers, postfix marks). */
const NON_FACTOR_COMMANDS = new Set(['cdot', 'times', 'div', 'pm', 'mp', 'over', '%', 'degree', 'circ', 'prime', ',', ';', ':', '!', '}', 'rangle', 'right', 'mright', ...RELATIONS])

/** an integer, then \frac with digit-only numerator and denominator: a mixed-number candidate */
const MIXED = /^(\d+(?:\s+\d+)*)\s*\\frac\s*(?:\{\s*(\d+)\s*\}|(\d))\s*(?:\{\s*(\d+)\s*\}|(\d))/

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9'
const isLetter = (c: string | undefined): boolean => c !== undefined && ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'))
const isSpace = (c: string | undefined): boolean => c === ' ' || c === '\t' || c === '\n' || c === '\r'

const MAX_DEPTH = 150

/** A superscript that was `^{\circ}`: the degree sign, not a power. */
const DEGREES = Symbol('degrees')
type Script = Node | typeof DEGREES

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

class Parser {
  private i = 0
  private depth = 0
  private absDepth = 0
  private trigDepth = 0
  /** first piece of notation we parse but refuse (reported unless there is a syntax error) */
  private unsupported: string | null = null
  /** first symbol that isn't one of the allowed variables */
  private unknown: string | null = null
  private readonly s: string
  private readonly vars: ReadonlySet<string>

  constructor(s: string, vars: ReadonlySet<string>) {
    this.s = s
    this.vars = vars
  }

  parse(): Node {
    const node = this.parseBody(null)
    if (this.unsupported) throw new LatexError('unsupported', this.unsupported)
    if (this.unknown) throw new LatexError('unknown-symbol', this.unknown)
    if (containsNothing(node)) throw new LatexError('unknown-symbol', 'empty group')
    return node
  }

  // --- helpers --------------------------------------------------------------

  /**
   * Skip what the engine treats as blank: spaces, an empty group `{}` (`1{}7` is 17,
   * `x^{}2` is x^2) and a backslash before a space or at the end (`\\ ` after clean-up).
   * \frac / \sqrt arguments are read with `spaces()` instead, so `\sqrt{}` stays an error.
   */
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

  private spaces(): void {
    while (isSpace(this.s[this.i])) this.i++
  }

  private cmdAt(at: number): { name: string; end: number } | null {
    const s = this.s
    if (s[at] !== '\\') return null
    let j = at + 1
    if (isLetter(s[j])) while (isLetter(s[j])) j++
    else if (j < s.length) j++
    return { name: s.slice(at + 1, j), end: j }
  }

  private syntax(detail: string): never {
    throw new LatexError('syntax', detail)
  }

  private refuse(what: string): never {
    throw new LatexError('unsupported', what)
  }

  private flag(what: string): void {
    if (this.unsupported === null) this.unsupported = what
  }

  private enter(): void {
    if (++this.depth > MAX_DEPTH) throw new LatexError('syntax', 'nested too deeply')
  }

  private exit(): void {
    this.depth--
  }

  private symbol(name: string): Node {
    if (name === 'e') return EULER
    if (name === 'i') return IMAGINARY
    if (this.vars.has(name) || this.vars.has(`\\${name}`)) return { t: 'sym', name: this.vars.has(name) ? name : `\\${name}` }
    if (this.unknown === null) this.unknown = name
    return { t: 'sym', name }
  }

  /** `+-` / `-+` written together is the engine's ± sign. */
  private checkPlusMinus(): void {
    const c = this.s[this.i]
    const n = this.s[this.i + 1]
    if ((c === '+' && n === '-') || (c === '-' && n === '+')) this.flag('PlusMinus')
  }

  // --- sums, products, juxtaposition ---------------------------------------

  /** A sum (with `a \over b`), then a check that the next thing is `closer` (null = end of input). */
  private parseBody(closer: string | null): Node {
    this.enter()
    let node = this.parseSum()
    this.ws()
    const over = this.cmdAt(this.i)
    if (over?.name === 'over') {
      this.i = over.end
      node = bin('div', node, this.parseSum())
      this.ws()
    }
    this.expectEnd(closer)
    this.exit()
    return node
  }

  private expectEnd(closer: string | null): void {
    const c = this.s[this.i]
    if (c === undefined) {
      if (closer !== null) this.syntax(`missing ${closer}`)
      return
    }
    if (c === closer) return
    if (c === ',' || c === ';') this.refuse('Tuple')
    if (c === '=' || c === '<' || c === '>') this.refuse('Relation')
    if (c === ':') this.refuse('Colon')
    const cmd = this.cmdAt(this.i)
    if (cmd && (RELATIONS.has(cmd.name) || cmd.name === 'approx')) this.refuse('Relation')
    if (cmd && cmd.name === '}') this.refuse('Set')
    if (cmd && (cmd.name === ',' || cmd.name === ';')) this.refuse('Tuple')
    this.syntax(`unexpected ${cmd ? `\\${cmd.name}` : c}`)
  }

  private parseSum(): Node {
    let left = this.parseSigned()
    for (;;) {
      this.ws()
      const c = this.s[this.i]
      if (c === '+' || c === '-') {
        this.checkPlusMinus()
        this.i++
        left = bin(c === '+' ? 'add' : 'sub', left, this.parseSigned())
        continue
      }
      const cmd = this.cmdAt(this.i)
      if (cmd && (cmd.name === 'pm' || cmd.name === 'mp')) {
        this.flag('PlusMinus')
        this.i = cmd.end
        left = bin('add', left, this.parseSigned())
        continue
      }
      return left
    }
  }

  /** Leading signs: `-x`, `--x`, `+x`. Then a product. */
  private parseSigned(): Node {
    let negative = false
    for (;;) {
      this.ws()
      const c = this.s[this.i]
      if (c === '-' || c === '+') {
        this.checkPlusMinus()
        if (c === '-') negative = !negative
        this.i++
        continue
      }
      const cmd = this.cmdAt(this.i)
      if (cmd && (cmd.name === 'pm' || cmd.name === 'mp')) {
        this.flag('PlusMinus')
        this.i = cmd.end
        continue
      }
      break
    }
    const node = this.parseProduct()
    return negative ? neg(node) : node
  }

  /** Explicit `\cdot \times * / \div`, left to right, each side a juxtaposition chain. */
  private parseProduct(): Node {
    let left = this.parseImplicit(false)
    for (;;) {
      this.ws()
      const op = this.explicitOp()
      if (op === null) return left
      left = bin(op, left, this.parseSignedChain())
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

  /** After `\cdot` or `/` a sign may follow: `2\cdot-3`, `x/-2`. */
  private parseSignedChain(): Node {
    let negative = false
    for (;;) {
      this.ws()
      const c = this.s[this.i]
      if (c !== '-' && c !== '+') break
      this.checkPlusMinus()
      if (c === '-') negative = !negative
      this.i++
    }
    const node = this.parseImplicit(false)
    return negative ? neg(node) : node
  }

  /**
   * Factors written side by side: `2x\sqrt{x}`, `3(x+1)`. With `stopAtFunction`
   * (a function's implicit argument) the chain also ends before another function.
   */
  private parseImplicit(stopAtFunction: boolean): Node {
    let node = this.parseMixedNumber() ?? this.parseFactor()
    for (;;) {
      this.ws()
      if (!this.canStartFactor()) return node
      if (stopAtFunction && this.atFunction()) return node
      node = juxt(node, this.parseFactor())
    }
  }

  /**
   * `2\frac{1}{2}` is the mixed number 2 1/2 (as in the engine) when it starts a product and
   * nothing multiplies onto it: `2\frac{1}{2}x` is still 2 * 1/2 * x.
   */
  private parseMixedNumber(): Node | null {
    this.ws()
    const m = MIXED.exec(this.s.slice(this.i))
    if (!m) return null
    const whole = Number((m[1] as string).replace(/\s+/g, ''))
    const top = Number(m[2] ?? m[3])
    const bottom = Number(m[4] ?? m[5])
    if (!(top >= 1 && bottom >= 2) || !Number.isSafeInteger(whole)) return null
    const save = this.i
    this.i += m[0].length
    const k = this.skipBlank(this.i)
    const next = this.s[k]
    const cmd = this.cmdAt(k)
    const saveI = this.i
    this.i = k
    const continues = this.canStartFactor() || next === '^' || next === '!' || next === "'" || next === '_' || next === '°' || cmd?.name === '%' || cmd?.name === 'degree'
    this.i = saveI
    if (continues) {
      this.i = save
      return null
    }
    const q = rational(whole * bottom + top, bottom)
    return num(whole + top / bottom, q)
  }

  private canStartFactor(): boolean {
    const c = this.s[this.i]
    if (c === undefined) return false
    if (isDigit(c) || c === '.' || isLetter(c)) return true
    if (c === '(' || c === '[' || c === '{') return true
    if (c === '|') return this.absDepth === 0
    if (c === '\\') {
      const cmd = this.cmdAt(this.i)
      return cmd !== null && cmd.name !== '' && !NON_FACTOR_COMMANDS.has(cmd.name)
    }
    return false
  }

  /** Is the next token a function name (`\cos`, `\operatorname{sec}`, or a bare word `cos`)? */
  private atFunction(): boolean {
    const s = this.s
    const cmd = this.cmdAt(this.i)
    if (cmd) {
      if (cmd.name in FUNCTION_COMMANDS) return true
      if (cmd.name === 'operatorname') {
        const m = /^\s*\{\s*([a-zA-Z]+)\s*\}/.exec(s.slice(cmd.end))
        return !!m && (m[1] as string) in FUNCTION_COMMANDS
      }
      return false
    }
    if (!isLetter(s[this.i]) || isLetter(s[this.i - 1])) return false
    return this.wordFunction(this.letterRun(this.i)) !== undefined
  }

  private letterRun(at: number): string {
    let j = at
    while (isLetter(this.s[j])) j++
    return this.s.slice(at, j)
  }

  private wordFunction(run: string): FnName | undefined {
    if (Object.hasOwn(WORD_FUNCTIONS, run)) return WORD_FUNCTIONS[run]
    // "Sin(x)" is read like "sin(x)"; "SIN" is not
    const lower = run.toLowerCase()
    if (run.length > 1 && run === run[0] + lower.slice(1) && run[0] !== lower[0] && Object.hasOwn(WORD_FUNCTIONS, lower)) return WORD_FUNCTIONS[lower]
    return undefined
  }

  // --- factors and postfix ----------------------------------------------------

  /** A primary with its postfix marks: `x^{2}`, `3!`, `x'`, `30^{\circ}`. */
  private parseFactor(): Node {
    this.enter()
    let base = this.parsePrimary()
    let hadPower = false
    for (;;) {
      const save = this.i
      this.ws()
      const c = this.s[this.i]
      if (c === '^' || (c === '*' && this.s[this.i + 1] === '*')) {
        if (hadPower) this.syntax('double superscript')
        this.i += c === '^' ? 1 : 2
        const sup = this.parseSuperscript()
        hadPower = true
        base = sup === DEGREES ? this.degrees(base) : bin('pow', base, sup)
        continue
      }
      if (c === '!') {
        if (this.s[this.i + 1] === '!') this.flag('Factorial2')
        this.i += this.s[this.i + 1] === '!' ? 2 : 1
        base = fn('fact', base)
        continue
      }
      if (c === "'") {
        this.flag('Prime')
        this.i++
        continue
      }
      if (c === '°') {
        this.i++
        base = this.degrees(base)
        continue
      }
      if (c === '_') {
        // subscripts only name symbols (x_1); anything else is notation we don't read
        this.i++
        if (this.parseSubscriptName() !== '') this.flag('Subscript')
        continue
      }
      const cmd = this.cmdAt(this.i)
      if (cmd?.name === 'degree') {
        this.i = cmd.end
        base = this.degrees(base)
        continue
      }
      if (cmd?.name === 'prime') {
        this.flag('Prime')
        this.i = cmd.end
        continue
      }
      this.i = save
      break
    }
    this.exit()
    return base
  }

  private degrees(base: Node): Node {
    // inside a trig function's argument the degree sign converts to radians; elsewhere it is a unit
    return this.trigDepth > 0 ? bin('mul', base, DEG) : base
  }

  private parsePrimary(): Node {
    this.ws()
    const c = this.s[this.i]
    if (c === undefined) this.syntax('missing operand')
    if (isDigit(c) || c === '.') return this.parseNumber()
    if (isLetter(c)) return this.parseLetter()
    if (c === '(') return this.parseGroup(')')
    if (c === '[') return this.parseGroup(']')
    if (c === '{') return this.parseBrace()
    if (c === '|') return this.parseAbs()
    if (c === '\\') return this.parseCommand()
    return this.syntax(`unexpected ${c}`)
  }

  private parseGroup(close: string): Node {
    this.i++ // the opening bracket
    this.ws()
    if (this.s[this.i] === close) {
      this.i++
      this.flag('Tuple') // "()" is an empty tuple to the engine
      return IMAGINARY
    }
    const saved = this.absDepth
    this.absDepth = 0
    const inner = this.parseBody(close)
    this.absDepth = saved
    this.i++ // the closing bracket
    return inner
  }

  private parseBrace(): Node {
    this.i++
    this.ws()
    if (this.s[this.i] === '}') {
      this.i++
      return NOTHING
    }
    const saved = this.absDepth
    this.absDepth = 0
    const inner = this.parseBody('}')
    this.absDepth = saved
    this.i++
    return inner
  }

  private parseAbs(): Node {
    // ||x|| is a norm to the engine (but ||x|-1| is |(|x|-1)|)
    if (this.s[this.i + 1] === '|' && this.s.indexOf('||', this.i + 2) !== -1) this.refuse('Norm')
    this.i++
    this.absDepth++
    const inner = this.parseBody('|')
    this.absDepth--
    this.i++
    return fn('abs', inner)
  }

  // --- numbers ----------------------------------------------------------------

  private readDigits(): string {
    let d = ''
    while (isDigit(this.s[this.i])) d += this.s[this.i++]
    return d
  }

  /** Digit groups separated by spaces join up ("1 000" → 1000), as in the engine. */
  private readDigitGroups(first: string): string {
    let out = first
    for (;;) {
      const k = this.skipBlank(this.i)
      if (k === this.i || !isDigit(this.s[k])) return out
      this.i = k
      out += this.readDigits()
    }
  }

  private parseNumber(): Node {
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
      else if (s[this.i] === '{' && s[this.i + 1] === ',' && s[this.i + 2] === '}') this.syntax('decimal point and comma')
    } else if (whole !== '' && s[this.i] === '{' && s[this.i + 1] === ',' && s[this.i + 2] === '}' && isDigit(s[this.i + 3])) {
      // MathLive's decimal comma: 2{,}5
      this.i += 3
      hasDot = true
      frac = this.readDigitGroups(this.readDigits())
    }
    if (whole === '' && frac === '') this.syntax('lone decimal point')
    if (hasDot && frac === '' && isLetter(s[this.i])) this.syntax('number ends in "." before a letter')
    let value = 0
    let q: Rational | undefined
    let repeating = false
    if (hasDot) {
      const over = this.cmdAt(this.i)
      if (over?.name === 'overline') {
        // repeating decimal 0.\overline{3} = 1/3
        let j = over.end
        while (isSpace(s[j])) j++
        const m = /^\{\s*(\d+)\s*\}/.exec(s.slice(j))
        if (!m) this.refuse('overline')
        const rep = m[1] as string
        this.i = j + m[0].length
        const nonRep = Number(`${whole || '0'}${frac}`)
        const all = Number(`${whole || '0'}${frac}${rep}`)
        const den = 10 ** frac.length * (10 ** rep.length - 1)
        q = rational(all - nonRep, den)
        value = (all - nonRep) / den
        repeating = true
      }
    }
    if (!repeating) {
      const text = `${whole || '0'}${hasDot && frac !== '' ? `.${frac}` : ''}`
      value = Number(text)
      // scientific notation directly after the digits: 2e3, 1.5E-2
      const e = s[this.i]
      if (!(hasDot && frac === '') && (e === 'e' || e === 'E')) {
        const sign = s[this.i + 1]
        const at = sign === '+' || sign === '-' ? this.i + 2 : this.i + 1
        if (isDigit(s[at])) {
          this.i = at
          const exp = this.readDigits()
          value = Number(`${text}e${sign === '-' ? '-' : ''}${exp}`)
          hasDot = true // not an exact integer literal
        }
      }
      if (!hasDot) q = rational(value, 1)
    }
    if (s[this.i] === '.') this.syntax('second decimal point')
    if (hasDot && frac !== '') {
      const k3 = this.skipBlank(this.i)
      if (k3 > this.i && s[k3] === '.' && isDigit(s[k3 + 1])) this.syntax('second decimal point') // "0.5 .5"
    }
    // 75\% → 0.75
    let k2 = this.i
    while (isSpace(s[k2])) k2++
    const pct = this.cmdAt(k2)
    if (pct?.name === '%') {
      this.i = pct.end
      const pq = q ? rational(q[0], q[1] * 100) : undefined
      return num(value / 100, pq)
    }
    return num(value, q)
  }

  // --- letters, words and symbols ---------------------------------------------

  private parseLetter(): Node {
    const s = this.s
    const start = this.i
    const runStart = !isLetter(s[start - 1])
    if (runStart) {
      const run = this.letterRun(start)
      const f = this.wordFunction(run)
      if (f !== undefined) {
        this.i = start + run.length
        return this.parseFunction(f, f === 'log10' && run.toLowerCase() === 'log', true)
      }
      if (UNSUPPORTED_WORDS.has(run)) {
        this.i = start + run.length
        this.refuse(run)
      }
    }
    // "pi" (also inside a run, "2pix") is π, as in the engine
    if (s[start] === 'p' && s[start + 1] === 'i') {
      this.i = start + 2
      return this.constantOrSubscript(PI, 'Pi', false)
    }
    const ch = s[start] as string
    this.i = start + 1
    // a letter followed by digits is a subscripted name to the engine: x2 → x_2
    if (isDigit(s[this.i])) return this.symbol(`${ch}_${this.readDigits()}`)
    if (s[this.i] === '_') {
      this.i++
      const sub = this.parseSubscriptName()
      return this.symbol(sub === '' ? ch : `${ch}_${sub}`)
    }
    return this.symbol(ch)
  }

  /** `\pi2` (or `\pi 2`) is a subscripted name to the engine, so it is unknown. */
  private constantOrSubscript(value: Node, name: string, skipSpace: boolean): Node {
    let k = this.i
    if (skipSpace) while (isSpace(this.s[k])) k++
    if (isDigit(this.s[k])) {
      this.i = k
      return this.symbol(`${name}_${this.readDigits()}`)
    }
    if (this.s[k] === '_') {
      this.i = k + 1
      const sub = this.parseSubscriptName()
      if (sub !== '') return this.symbol(`${name}_${sub}`)
    }
    return value
  }

  /** The text of a subscript: `_1`, `_{12}`, `_n`, `_{\tan}`; '' for an empty `_{}` (ignored, as in the engine). */
  private parseSubscriptName(): string {
    this.spaces()
    const s = this.s
    const c = s[this.i]
    if (c === '{') {
      const close = matchBrace(s, this.i)
      if (close === -1) this.syntax('unclosed subscript')
      const text = s.slice(this.i + 1, close).replace(/\s+/g, '')
      this.i = close + 1
      return text
    }
    if (isDigit(c)) return this.readDigits()
    if (isLetter(c)) {
      this.i++
      return c as string
    }
    const cmd = this.cmdAt(this.i)
    if (cmd && cmd.name !== '') {
      this.i = cmd.end
      return cmd.name
    }
    return this.syntax('missing subscript')
  }

  // --- commands -----------------------------------------------------------------

  private parseCommand(): Node {
    const cmd = this.cmdAt(this.i)
    if (!cmd || cmd.name === '') return this.syntax('lone backslash')
    const name = cmd.name
    this.i = cmd.end
    if (Object.hasOwn(FUNCTION_COMMANDS, name)) return this.parseFunction(FUNCTION_COMMANDS[name] as FnName, name === 'log')
    switch (name) {
      case 'frac':
        return this.parseFrac()
      case 'sqrt':
        return this.parseSqrt()
      case 'pi':
        return this.constantOrSubscript(PI, 'Pi', true)
      case 'infty':
        return num(Number.POSITIVE_INFINITY)
      case 'operatorname': {
        this.ws()
        const m = /^\{\s*([a-zA-Z]+)\s*\}/.exec(this.s.slice(this.i))
        if (!m) return this.syntax('bad \\operatorname')
        this.i += m[0].length
        const fname = m[1] as string
        if (Object.hasOwn(FUNCTION_COMMANDS, fname)) return this.parseFunction(FUNCTION_COMMANDS[fname] as FnName, fname === 'log')
        if (Object.hasOwn(WORD_FUNCTIONS, fname)) return this.parseFunction(WORD_FUNCTIONS[fname] as FnName, false)
        return this.refuse(`operatorname ${fname}`)
      }
      case '{':
        return this.refuse('Set')
      case '%':
        return this.syntax('stray %')
    }
    if (GREEK.has(name)) return this.constantOrSubscript(this.symbol(name), name, true)
    if (UNSUPPORTED_COMMANDS.has(name)) return this.refuse(name)
    return this.syntax(`unknown command \\${name}`)
  }

  /**
   * A function name has been read; now its decorations and argument:
   * `\sin^2 x`, `\sin^{-1}(x)`, `\log_2 8`, `\ln(x)`, `\cos 3x`.
   * `word` is true for names typed without a backslash (`sin(x)`).
   */
  private parseFunction(f: FnName, allowBase: boolean, word = false): Node {
    const s = this.s
    let name = f
    let power: Node | null = null
    let base: Node | null = null
    let inverseLog: Node | null = null
    for (;;) {
      this.ws()
      const c = s[this.i]
      if (c === '^' && power === null) {
        this.i++
        this.noEmptyExponent()
        this.ws()
        // \log^(x): the engine ignores a caret that isn't followed by an exponent
        if (!word && s[this.i] === '(') continue
        const start = this.i
        // \tan^22x is tan²(2x): a command's unbraced exponent is one digit (a typed word takes a digit run)
        const sup = this.parseSuperscript(word ? 'run' : 'one')
        if (sup === DEGREES) this.syntax('degree sign on a function')
        // only a literal -1 means "inverse" (\sin^{- 1}x is 1/sin x to the engine)
        const literalMinusOne = s.slice(start, this.i).replace(/^\{(.*)\}$/, '$1') === '-1'
        if (literalMinusOne && isMinusOne(sup) && INVERSE[name]) {
          name = INVERSE[name] as FnName
          continue // \sec^{-1}^2 x = (arcsec x)^2
        }
        if (literalMinusOne && isMinusOne(sup) && (name === 'log10' || name === 'log2')) {
          inverseLog = int(name === 'log2' ? 2 : 10) // \log^{-1}x = 10^x, \log_2^{-1}x = 2^x
          continue
        }
        power = sup
        continue
      }
      if (c === '_' && base === null) {
        this.i++
        // MathLive writes a one-digit base without braces (\log_54x is log base 5 of 4x), so a command's
        // unbraced base is one digit, as in TeX; a typed word takes a digit run (log_10 x)
        base = this.parseScriptOperand(word ? 'run' : 'one')
        continue
      }
      if (c === "'") {
        this.flag('Derivative')
        this.i++
        continue
      }
      break
    }
    if (base !== null && !allowBase) this.flag('Subscript')
    if (inverseLog && base !== null) inverseLog = base
    // typed "sqrt[3](x)" means a cube root to the student, not sqrt(3)·x: unreadable, as in the engine
    if (word && (name === 'sqrt' || name === 'cbrt') && this.typedRootIndex()) this.syntax('typed root index')
    const trig = TRIG.has(name)
    if (trig) this.trigDepth++
    let arg: Node
    try {
      const before = this.i
      this.ws()
      const c = s[this.i]
      // the engine reads "\ln^2 (x) y" as ln²(xy): with an exponent, a space before the bracket
      // makes ln/log/exp take an implicit argument (trig functions still take the bracket)
      const spacedAfterPower = power !== null && !word && this.i > before && !TRIG_FAMILY.has(name)
      if ((c === '(' || c === '[') && !spacedAfterPower) arg = this.parseGroup(c === '(' ? ')' : ']')
      else arg = this.parseImplicitArgument()
    } finally {
      if (trig) this.trigDepth--
    }
    let node: Node = inverseLog ? bin('pow', inverseLog, arg) : base !== null && allowBase ? { t: 'log', a: arg, base } : fn(name, arg)
    if (power !== null) node = bin('pow', node, power)
    return node
  }

  /** At `[...]` directly followed by `(` or `{` — "sqrt[3](x)"? */
  private typedRootIndex(): boolean {
    const s = this.s
    const k = this.skipBlank(this.i)
    if (s[k] !== '[') return false
    const close = s.indexOf(']', k)
    if (close === -1) return false
    let j = close + 1
    while (isSpace(s[j])) j++
    return s[j] === '(' || s[j] === '{'
  }

  /** `\sin 2x`, `\sin -x`, `\ln x^2`: signs, then factors side by side up to an operator or another function. */
  private parseImplicitArgument(): Node {
    let negative = false
    for (;;) {
      this.ws()
      const c = this.s[this.i]
      if (c !== '-' && c !== '+') break
      this.checkPlusMinus()
      if (c === '-') negative = !negative
      this.i++
    }
    if (!this.canStartFactor()) throw new LatexError('unknown-symbol', 'function without an argument')
    if (this.s[this.i] === '.') this.syntax('function argument starts with "."') // \sin.5, as in the engine
    const node = this.parseImplicit(true)
    return negative ? neg(node) : node
  }

  /** One argument of \frac or \sqrt: `{...}`, a single digit or letter, or a command (`\frac\pi2`). */
  private parseMacroArg(forSqrt: boolean): { node: Node; raw: string } {
    this.spaces()
    const s = this.s
    const c = s[this.i]
    if (c === '{') {
      const close = matchBrace(s, this.i)
      const raw = close === -1 ? '' : s.slice(this.i + 1, close)
      this.i++
      this.ws()
      if (s[this.i] === '}') this.syntax('empty argument')
      const saved = this.absDepth
      this.absDepth = 0
      const node = this.parseBody('}')
      this.absDepth = saved
      this.i++
      return { node, raw }
    }
    if (isDigit(c)) {
      this.i++
      return { node: int(Number(c)), raw: c as string }
    }
    if (isLetter(c)) {
      this.i++
      return { node: this.symbol(c as string), raw: c as string }
    }
    if (c === '\\') {
      const cmd = this.cmdAt(this.i)
      if (cmd && Object.hasOwn(FUNCTION_COMMANDS, cmd.name) && !forSqrt) this.syntax('function as a \\frac argument')
      if (cmd && (cmd.name === '' || NON_FACTOR_COMMANDS.has(cmd.name))) this.syntax('missing argument')
      const start = this.i
      const node = this.parseCommand()
      return { node, raw: s.slice(start, this.i) }
    }
    return this.syntax('missing argument')
  }

  private parseFrac(): Node {
    const top = this.parseMacroArg(false)
    const bottom = this.parseMacroArg(false)
    if (isDerivative(top.raw, bottom.raw)) this.refuse('D')
    return bin('div', top.node, bottom.node)
  }

  private parseSqrt(): Node {
    this.spaces()
    let index: Node | null = null
    if (this.s[this.i] === '[') {
      this.i++
      this.ws()
      if (this.s[this.i] === ']') this.i++
      else {
        const saved = this.absDepth
        this.absDepth = 0
        index = this.parseBody(']')
        this.absDepth = saved
        this.i++
      }
    }
    // \sqrt(x+1) is read like \sqrt{x+1}, as in the engine
    this.spaces()
    const node = this.s[this.i] === '(' ? this.parseGroup(')') : this.parseMacroArg(true).node
    return index ? { t: 'root', a: node, n: index } : fn('sqrt', node)
  }

  // --- scripts --------------------------------------------------------------------

  /** After `^`: `{...}`, `(...)`, a number (`x^23`, `x^2.5`), `-` + token (`x^-2`), a letter or a command. */
  /**
   * An empty exponent box (`x^{}`, i.e. MathLive's `x^{\placeholder{}}`) is unreadable. The engine
   * skipped it and took whatever came next as the power (`x^{}-4` = x^{-4}, `x^{}2` = x^2).
   */
  private noEmptyExponent(): void {
    this.spaces()
    if (this.s[this.i] !== '{') return
    let j = this.i + 1
    while (isSpace(this.s[j])) j++
    if (this.s[j] === '}') this.syntax('empty superscript')
  }

  private parseSuperscript(digits: 'number' | 'one' | 'run' = 'number'): Script {
    this.noEmptyExponent()
    this.ws()
    const s = this.s
    const c = s[this.i]
    if (digits !== 'number' && isDigit(c)) {
      if (digits === 'one') {
        this.i++
        return int(Number(c))
      }
      return int(Number(this.readDigits()))
    }
    if (c === '{') {
      const close = matchBrace(s, this.i)
      if (close !== -1) {
        const raw = s.slice(this.i + 1, close).trim()
        if (raw === '\\circ') {
          this.i = close + 1
          return DEGREES
        }
        if (/^(?:\\prime\s*|')+$/.test(raw)) {
          this.i = close + 1
          this.flag('Prime')
          return int(1)
        }
      }
      this.i++
      this.ws()
      if (s[this.i] === '}') this.syntax('empty superscript')
      const saved = this.absDepth
      this.absDepth = 0
      const node = this.parseBody('}')
      this.absDepth = saved
      this.i++
      return node
    }
    if (c === '-' || c === '+') {
      this.checkPlusMinus()
      this.i++
      const t = this.parseScriptOperand('number')
      return c === '-' ? neg(t) : t
    }
    const cmd = this.cmdAt(this.i)
    if (cmd?.name === 'circ') {
      this.i = cmd.end
      return DEGREES
    }
    if (cmd?.name === 'prime') {
      this.i = cmd.end
      this.flag('Prime')
      return int(1)
    }
    return this.parseScriptOperand('number')
  }

  /**
   * A single script token: a number, letter, group or command. `digits` says how much of an unbraced
   * number it takes: 'number' a number literal (x^23, x^2.5: the box leaves a power after its first
   * digit, so x^10 arrives as "x^10"), 'one' a single digit (a log base, \log_54x, as in TeX), 'run' a
   * run of digits (a typed log_10 x).
   */
  private parseScriptOperand(digits: 'number' | 'one' | 'run'): Node {
    this.ws()
    const s = this.s
    const c = s[this.i]
    if (c === undefined) this.syntax('missing script')
    if (isDigit(c) || c === '.') {
      const start = this.i
      if (digits === 'one' && isDigit(c)) {
        this.i++
        return int(Number(c))
      }
      let text = this.readDigits()
      if (digits === 'number' && s[this.i] === '.' && isDigit(s[this.i + 1])) {
        this.i++
        text += `.${this.readDigits()}`
      }
      if (text === '') this.syntax('lone decimal point')
      // "x^22^{x}" is x²·2ˣ (MathLive writes x^2 then 2^x that way): when the digits run into another
      // power, the power is one digit, as in TeX, and the rest is the next base (read as a whole it
      // would be a double superscript)
      if (digits === 'number' && text.length > 1 && !text.includes('.') && s[this.skipBlank(this.i)] === '^') {
        this.i = start + 1
        return int(Number(c))
      }
      const v = Number(text)
      return text.includes('.') ? num(v) : int(v)
    }
    if (isLetter(c)) {
      this.i++
      return this.symbol(c as string)
    }
    if (c === '{') {
      this.i++
      this.ws()
      if (s[this.i] === '}') this.syntax('empty script')
      const saved = this.absDepth
      this.absDepth = 0
      const node = this.parseBody('}')
      this.absDepth = saved
      this.i++
      return node
    }
    if (c === '(') return this.parseGroup(')')
    if (c === '\\') {
      const cmd = this.cmdAt(this.i)
      if (cmd && (cmd.name === '' || NON_FACTOR_COMMANDS.has(cmd.name))) this.syntax('missing script')
      return this.parseCommand()
    }
    return this.syntax('missing script')
  }
}

function isMinusOne(n: Node): boolean {
  if (n.t === 'num') return n.v === -1
  return n.t === 'neg' && n.a.t === 'num' && n.a.v === 1
}

function containsNothing(n: Node): boolean {
  switch (n.t) {
    case 'nothing':
      return true
    case 'num':
    case 'sym':
      return false
    case 'neg':
    case 'fn':
      return containsNothing(n.a)
    case 'root':
      return containsNothing(n.a) || containsNothing(n.n)
    case 'log':
      return containsNothing(n.a) || containsNothing(n.base)
    default:
      return containsNothing(n.a) || containsNothing(n.b)
  }
}

/** Index of the brace closing the group opened at `open`, or -1. */
function matchBrace(s: string, open: number): number {
  let depth = 0
  for (let i = open; i < s.length; i++) {
    const ch = s[i]
    if (ch === '\\') {
      i++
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

/** `\frac{d}{dx}`, `\frac{dy}{dx}`, `\frac{d^{2}y}{dx^{2}}`: a derivative operator, never an answer. */
function isDerivative(top: string, bottom: string): boolean {
  const t = top.replace(/\s+/g, '')
  const b = bottom.replace(/\s+/g, '')
  return /^d(?:\^(?:\{\d+\}|\d))?(?:[a-zA-Z]|\\[a-zA-Z]+|\(|\{|$)/.test(t) && /^d[a-zA-Z](?:\^(?:\{\d+\}|\d))?$/.test(b)
}

/**
 * Parse cleaned LaTeX (see `cleanLatex`, no top-level "=") into an AST.
 * Throws LatexError with the failure reason.
 */
export function parseLatex(latex: string, vars: readonly string[]): Node {
  // a full stop typed at the end ("2x.") is ignored, as in the engine
  const text = latex.replace(/\.\s*$/, '')
  return new Parser(text, new Set(vars)).parse()
}
