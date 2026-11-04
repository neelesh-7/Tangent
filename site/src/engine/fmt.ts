/**
 * Formatting and maths helpers for skill (problem generator) authors.
 *
 * Everything returns plain LaTeX strings (no surrounding `$`), uses `^{...}`
 * braces for every exponent, and never produces "+ -", "1x", "x^{1}" or "-0".
 */
import type { Choice, Rng } from './types'

// ---------------------------------------------------------------------------
// Integers
// ---------------------------------------------------------------------------

/** Greatest common divisor (always >= 0): `gcd(12, -18)` → 6, `gcd(0, 5)` → 5. */
export function gcd(a: number, b: number): number {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y) {
    const t = x % y
    x = y
    y = t
  }
  return x
}

/** Least common multiple (always >= 0): `lcm(4, 6)` → 12, `lcm(0, 3)` → 0. */
export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return Math.abs((a / gcd(a, b)) * b)
}

// ---------------------------------------------------------------------------
// Fractions
// ---------------------------------------------------------------------------

/** A number that formatting helpers accept: a JS number or an exact Fraction. */
export type Rational = number | Fraction

const assertSafe = (n: number, what: string): void => {
  if (!Number.isSafeInteger(n)) throw new RangeError(`Fraction: ${what} ${n} is not a safe integer`)
}

/**
 * Exact rational number, always reduced with a positive denominator.
 * `new Fraction(6, -8).toLatex()` → `"-\\frac{3}{4}"`; `new Fraction(4, 2).toLatex()` → `"2"`.
 */
export class Fraction {
  readonly num: number
  readonly den: number

  constructor(numerator: number, denominator = 1) {
    assertSafe(numerator, 'numerator')
    assertSafe(denominator, 'denominator')
    if (denominator === 0) throw new RangeError('Fraction: denominator is 0')
    const g = gcd(numerator, denominator) || 1
    const s = denominator < 0 ? -1 : 1
    this.num = (s * numerator) / g + 0 // "+ 0" turns -0 into 0
    this.den = Math.abs(denominator) / g
  }

  /**
   * Exact conversion: `Fraction.of(0.75)` → 3/4, `Fraction.of(1 / 3)` → 1/3.
   * Throws for values with no small-denominator form (e.g. Math.PI).
   */
  static of(value: Rational, maxDen = 100000): Fraction {
    if (value instanceof Fraction) return value
    // tight tolerance: only float noise (0.1 + 0.2) is absorbed, never a real approximation of π
    const f = Fraction.approx(value, maxDen, 1e-12)
    if (!f) throw new RangeError(`Fraction.of(${value}): not a rational with denominator <= ${maxDen}`)
    return f
  }

  /** Best rational approximation within `tol` (continued fractions): `Fraction.approx(0.125)` → 1/8, `Fraction.approx(Math.PI)` → null. */
  static approx(value: number, maxDen = 10000, tol = 1e-9): Fraction | null {
    if (!Number.isFinite(value)) return null
    if (Number.isInteger(value)) return Number.isSafeInteger(value) ? new Fraction(value) : null
    let h0 = 0
    let h1 = 1
    let k0 = 1
    let k1 = 0
    let x = Math.abs(value)
    for (let i = 0; i < 64; i++) {
      const a = Math.floor(x)
      const h2 = a * h1 + h0
      const k2 = a * k1 + k0
      if (k2 > maxDen || !Number.isSafeInteger(h2)) break
      h0 = h1
      h1 = h2
      k0 = k1
      k1 = k2
      if (Math.abs(h1 / k1 - Math.abs(value)) <= tol * Math.max(1, Math.abs(value))) {
        return new Fraction(Math.sign(value) * h1, k1)
      }
      const rest = x - a
      if (rest < 1e-15) break
      x = 1 / rest
    }
    return null
  }

  add(other: Rational): Fraction {
    const o = Fraction.of(other)
    const d = lcm(this.den, o.den)
    return new Fraction(this.num * (d / this.den) + o.num * (d / o.den), d)
  }

  sub(other: Rational): Fraction {
    return this.add(Fraction.of(other).neg())
  }

  mul(other: Rational): Fraction {
    const o = Fraction.of(other)
    // cross-reduce first to keep numbers small
    const g1 = gcd(this.num, o.den) || 1
    const g2 = gcd(o.num, this.den) || 1
    return new Fraction((this.num / g1) * (o.num / g2), (this.den / g2) * (o.den / g1))
  }

  div(other: Rational): Fraction {
    return this.mul(Fraction.of(other).inv())
  }

  neg(): Fraction {
    return new Fraction(-this.num, this.den)
  }

  abs(): Fraction {
    return new Fraction(Math.abs(this.num), this.den)
  }

  /** Reciprocal; throws for 0. */
  inv(): Fraction {
    if (this.num === 0) throw new RangeError('Fraction: reciprocal of 0')
    return new Fraction(this.den, this.num)
  }

  /** Integer powers only: `new Fraction(2, 3).pow(-2)` → 9/4. */
  pow(k: number): Fraction {
    if (!Number.isInteger(k)) throw new RangeError('Fraction.pow: integer exponents only')
    const base = k < 0 ? this.inv() : this
    const e = Math.abs(k)
    return new Fraction(base.num ** e, base.den ** e)
  }

  equals(other: Rational): boolean {
    if (typeof other === 'number' && !Number.isFinite(other)) return false
    const o = other instanceof Fraction ? other : Fraction.approx(other)
    return o !== null && o.num === this.num && o.den === this.den
  }

  /** -1, 0 or 1 */
  compare(other: Rational): -1 | 0 | 1 {
    const diff = this.sub(other).num
    return diff < 0 ? -1 : diff > 0 ? 1 : 0
  }

  isInteger(): boolean {
    return this.den === 1
  }

  isZero(): boolean {
    return this.num === 0
  }

  sign(): -1 | 0 | 1 {
    return this.num < 0 ? -1 : this.num > 0 ? 1 : 0
  }

  toNumber(): number {
    return this.num / this.den
  }

  /** "3/4", "-2", "0" — plain text, also valid ASCII input for the parser. */
  toString(): string {
    return this.den === 1 ? String(this.num) : `${this.num}/${this.den}`
  }

  /** `"\\frac{3}{4}"`, `"-\\frac{3}{4}"`, `"5"`; pass `{ dfrac: true }` for display-size fractions. */
  toLatex(opts: { dfrac?: boolean } = {}): string {
    if (this.den === 1) return String(this.num)
    const cmd = opts.dfrac ? '\\dfrac' : '\\frac'
    const body = `${cmd}{${Math.abs(this.num)}}{${this.den}}`
    return this.num < 0 ? `-${body}` : body
  }
}

/** Shorthand constructor: `frac(3, 4)` is `new Fraction(3, 4)`. */
export function frac(numerator: number, denominator = 1): Fraction {
  return new Fraction(numerator, denominator)
}

/** Value of a Rational as a JS number: `toNumber(frac(1, 4))` → 0.25. */
export function toNumber(value: Rational): number {
  return value instanceof Fraction ? value.toNumber() : value
}

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

const roundTo = (n: number, places: number): number => {
  const r = Number(n.toFixed(places))
  return r === 0 ? 0 : r
}

/** Decimal without trailing zeros or float noise: `decimal(0.1 + 0.2)` → "0.3", `decimal(2.50, 2)` → "2.5". */
export function decimal(n: number, maxPlaces = 6): string {
  if (!Number.isFinite(n)) throw new RangeError(`decimal(${n}): not finite`)
  const r = roundTo(n, maxPlaces)
  let text = Math.abs(r) >= 1e21 ? r.toExponential() : r.toFixed(maxPlaces)
  if (!text.includes('e') && text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '')
  if (text.includes('e')) {
    const [mantissa, exp] = text.split('e') as [string, string]
    return `${mantissa}\\times 10^{${Number(exp)}}`
  }
  return text === '-0' ? '0' : text
}

export interface NumOptions {
  /** 'auto' (default): integers, short decimals (<= 4 places) as decimals, other rationals as fractions */
  style?: 'auto' | 'fraction' | 'decimal'
  /** decimal places for 'decimal' style and for irrational values (default 4) */
  places?: number
  dfrac?: boolean
}

/**
 * Nice LaTeX for a number: `num(3)` → "3", `num(-0)` → "0", `num(0.1 + 0.2)` → "0.3",
 * `num(1 / 3)` → "\\frac{1}{3}", `num(frac(-6, 8))` → "-\\frac{3}{4}", `num(2.5, { style: 'fraction' })` → "\\frac{5}{2}".
 */
export function num(value: Rational, opts: NumOptions = {}): string {
  const style = opts.style ?? 'auto'
  const places = opts.places ?? 4
  if (value instanceof Fraction) {
    if (value.isInteger()) return String(value.num)
    return style === 'decimal' ? decimal(value.toNumber(), places) : value.toLatex({ dfrac: opts.dfrac })
  }
  if (Number.isNaN(value)) throw new RangeError('num(NaN)')
  if (value === Infinity) return '\\infty'
  if (value === -Infinity) return '-\\infty'
  const nearest = Math.round(value)
  if (Math.abs(value - nearest) <= 1e-9 * Math.max(1, Math.abs(value))) return String(nearest === 0 ? 0 : nearest)
  if (style === 'decimal') return decimal(value, places)
  if (style === 'auto') {
    for (let k = 1; k <= 4; k++) {
      const scaled = value * 10 ** k
      if (Math.abs(scaled - Math.round(scaled)) <= 1e-7) return decimal(value, k)
    }
  }
  const f = Fraction.approx(value, style === 'fraction' ? 100000 : 1000)
  return f ? f.toLatex({ dfrac: opts.dfrac }) : decimal(value, places)
}

/** `num` wrapped in brackets when negative, for substituting: `3${numParen(-2)}^{2}` → "3(-2)^{2}". */
export function numParen(value: Rational, opts: NumOptions = {}): string {
  const text = num(value, opts)
  return text.startsWith('-') ? `(${text})` : text
}

/**
 * A signed join: `signed(3)` → " + 3", `signed(-3)` → " - 3", `signed('-\\frac{1}{2}x')` → " - \\frac{1}{2}x".
 * Example: `` `x^{2}${signed(-5)}` `` → "x^{2} - 5".
 */
export function signed(value: Rational | string, opts: NumOptions = {}): string {
  const text = typeof value === 'string' ? value.trim() : num(value, opts)
  return text.startsWith('-') ? ` - ${text.slice(1)}` : ` + ${text.replace(/^\+\s*/, '')}`
}

/**
 * Join LaTeX terms with correct signs, dropping zero/empty terms:
 * `joinTerms(['3x^{2}', '-2x', '0', '1'])` → "3x^{2} - 2x + 1"; all-zero → "0".
 */
export function joinTerms(terms: readonly string[]): string {
  const kept = terms.map((t) => t.trim()).filter((t) => t !== '' && t !== '0' && t !== '+0' && t !== '-0')
  if (kept.length === 0) return '0'
  const [first, ...rest] = kept as [string, ...string[]]
  return first.replace(/^\+\s*/, '') + rest.map((t) => signed(t)).join('')
}

// ---------------------------------------------------------------------------
// Brackets
// ---------------------------------------------------------------------------

/** `paren('x + 1')` → "\\left(x + 1\\right)". */
export function paren(latex: string): string {
  return `\\left(${latex}\\right)`
}

/** True if the LaTeX has a + or - outside any brackets (after its first character). */
function hasTopLevelSum(latex: string): boolean {
  let depth = 0
  for (let i = 0; i < latex.length; i++) {
    const ch = latex[i]
    if (ch === '\\') {
      // skip a command name; a following bracket (\left( or \{) is counted next iteration
      while (i + 1 < latex.length && /[a-zA-Z]/.test(latex[i + 1] as string)) i++
      continue
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++
    else if (ch === '}' || ch === ')' || ch === ']') depth--
    else if ((ch === '+' || ch === '-') && depth === 0 && i > 0) return true
  }
  return false
}

/** Wrap only when needed (leading minus or a top-level sum): `parenIfNeeded('-3')` → "\\left(-3\\right)", `parenIfNeeded('2x')` → "2x". */
export function parenIfNeeded(latex: string): string {
  const t = latex.trim()
  return t.startsWith('-') || hasTopLevelSum(t) ? paren(t) : t
}

// ---------------------------------------------------------------------------
// Terms and polynomials
// ---------------------------------------------------------------------------

/** One term of a polynomial-like expression, e.g. { coef: 3, pow: 2 } is 3x^2 and { coef: frac(1, 2), pow: frac(-1, 2) } is ½x^(-1/2). */
export interface Term {
  coef: Rational
  pow: Rational
}

const ATOMIC_BASE = /^(?:[a-zA-Z]|\\[a-zA-Z]+)(?:_(?:\{[^{}]*\}|[a-zA-Z0-9]))?$/

/** Exponent LaTeX: `exponent(2)` → "^{2}", `exponent(1)` → "", `exponent(frac(-1, 2))` → "^{-\\frac{1}{2}}". */
export function exponent(power: Rational): string {
  const p = Fraction.of(power)
  if (p.num === 1 && p.den === 1) return ''
  return `^{${p.toLatex()}}`
}

/**
 * One term: `term(3, 'x', 2)` → "3x^{2}", `term(-1, 'x', 1)` → "-x", `term(1, 'x', 0)` → "1",
 * `term(frac(3, 4), 'x', 2)` → "\\frac{3}{4}x^{2}", `term(2, 'x', frac(1, 2))` → "2x^{\\frac{1}{2}}",
 * `term(0, 'x', 5)` → "0", `term(3, 'x+1', 2)` → "3\\left(x+1\\right)^{2}".
 */
export function term(coef: Rational, variable = 'x', power: Rational = 1): string {
  const c = Fraction.of(coef)
  const p = Fraction.of(power)
  if (c.isZero()) return '0'
  if (p.isZero() || variable === '') return c.toLatex()
  const isOne = p.num === 1 && p.den === 1
  // A compound base needs brackets under a power, or after a coefficient when it is a sum,
  // starts with a sign, or starts with a digit ("3" times "2x" must not become "32x").
  const compoundAfterCoef = !c.equals(1) && (hasTopLevelSum(variable) || /^[-+\d.]/.test(variable))
  const needsParens = !ATOMIC_BASE.test(variable) && (!isOne || compoundAfterCoef)
  const base = needsParens ? paren(variable) : variable
  const body = `${base}${exponent(p)}`
  if (c.equals(1)) return body
  if (c.equals(-1)) return `-${body}`
  return `${c.toLatex()}${body}`
}

function isTermList(items: readonly (Rational | Term)[]): items is readonly Term[] {
  const first = items[0]
  return typeof first === 'object' && first !== null && !(first instanceof Fraction) && 'coef' in first
}

/**
 * Polynomial LaTeX from coefficients high→low, or from a Term list (kept in the given order):
 * `poly([3, 0, 0, -2, 1])` → "3x^{4} - 2x + 1", `poly([0, 0])` → "0",
 * `poly([{ coef: 4, pow: 3 }, { coef: -2, pow: -2 }])` → "4x^{3} - 2x^{-2}".
 */
export function poly(coeffs: readonly Rational[] | readonly Term[], variable = 'x'): string {
  if (coeffs.length === 0) return '0'
  if (isTermList(coeffs)) return joinTerms(coeffs.map((t) => term(t.coef, variable, t.pow)))
  const list = coeffs as readonly Rational[]
  const degree = list.length - 1
  return joinTerms(list.map((c, i) => term(c, variable, degree - i)))
}

/** Evaluate coefficients high→low (Horner) or a Term list: `polyEval([1, 0, -4], 3)` → 5. */
export function polyEval(coeffs: readonly Rational[] | readonly Term[], x: number): number {
  if (isTermList(coeffs)) return coeffs.reduce((sum, t) => sum + toNumber(t.coef) * x ** toNumber(t.pow), 0)
  return (coeffs as readonly Rational[]).reduce<number>((acc, c) => acc * x + toNumber(c), 0)
}

/** Exact integer k-th root of a non-negative safe integer, or null: `intRoot(27, 3)` → 3, `intRoot(10, 2)` → null. */
function intRoot(n: number, k: number): number | null {
  if (n < 0) {
    if (k % 2 === 0) return null
    const r = intRoot(-n, k)
    return r === null ? null : -r
  }
  const r = Math.round(n ** (1 / k))
  for (const c of [r - 1, r, r + 1]) if (c >= 0 && c ** k === n) return c
  return null
}

/**
 * Exact rational power when one exists, else null:
 * `powExact(frac(4), frac(1, 2))` → 2, `powExact(frac(8, 27), frac(-2, 3))` → 9/4, `powExact(frac(2), frac(1, 2))` → null.
 */
export function powExact(base: Rational, power: Rational): Fraction | null {
  const b = Fraction.of(base)
  const p = Fraction.of(power)
  if (p.isInteger()) return b.isZero() && p.num < 0 ? null : b.pow(p.num)
  const n = intRoot(b.num, p.den)
  const d = intRoot(b.den, p.den)
  if (n === null || d === null) return null
  const root = new Fraction(n, d)
  return root.isZero() && p.num < 0 ? null : root.pow(p.num)
}

/**
 * Exact value at a rational x, for coefficient lists or Term lists (roots allowed when exact):
 * `polyEvalExact([1, 0, -4], frac(1, 2))` → -15/4, `polyEvalExact([{ coef: 6, pow: frac(1, 2) }], 9)` → 18.
 * Throws if a term has no exact rational value (e.g. √2).
 */
export function polyEvalExact(coeffs: readonly Rational[] | readonly Term[], x: Rational): Fraction {
  const fx = Fraction.of(x)
  if (isTermList(coeffs)) {
    return coeffs.reduce((sum, t) => {
      const value = powExact(fx, t.pow)
      if (!value) throw new RangeError(`polyEvalExact: ${fx.toString()}^(${Fraction.of(t.pow).toString()}) is not rational`)
      return sum.add(Fraction.of(t.coef).mul(value))
    }, new Fraction(0))
  }
  return (coeffs as readonly Rational[]).reduce<Fraction>((acc, c) => acc.mul(fx).add(c), new Fraction(0))
}

/** Root LaTeX for x^(a/b) with b = 2 or 3: `rootOf('x', frac(2, 3))` → "\\sqrt[3]{x^{2}}"; null for other powers. */
function rootOf(base: string, power: Fraction): string | null {
  const a = Math.abs(power.num)
  if (power.den !== 2 && power.den !== 3) return null
  const index = power.den === 2 ? '' : `[${power.den}]`
  const inner = a === 1 ? base : `${base}^{${a}}`
  return `\\sqrt${index}{${inner}}`
}

/**
 * A term as a textbook writes it: negative powers as fractions, halves and thirds as roots.
 * `naturalTerm(4, 'x', -2)` → "\\frac{4}{x^{2}}", `naturalTerm(-3, 'x', -1)` → "-\\frac{3}{x}",
 * `naturalTerm(6, 'x', frac(1, 2))` → "6\\sqrt{x}", `naturalTerm(1, 'x', frac(-1, 2))` → "\\frac{1}{\\sqrt{x}}",
 * `naturalTerm(frac(3, 4), 'x', -2)` → "\\frac{3}{4x^{2}}"; anything else falls back to `term`.
 */
export function naturalTerm(coef: Rational, variable = 'x', power: Rational = 1): string {
  const c = Fraction.of(coef)
  const p = Fraction.of(power)
  if (c.isZero()) return '0'
  if (p.isZero()) return c.toLatex()
  const sign = c.sign() < 0 ? '-' : ''
  const abs = c.abs()
  if (p.sign() < 0) {
    const positive = p.neg()
    const denomPower = positive.isInteger() ? `${variable}${exponent(positive)}` : rootOf(variable, positive)
    if (denomPower === null) return term(coef, variable, power)
    const numerator = abs.num
    const denominator = abs.den === 1 ? denomPower : `${abs.den}${denomPower}`
    return `${sign}\\frac{${numerator}}{${denominator}}`
  }
  if (!p.isInteger()) {
    const root = rootOf(variable, p)
    if (root === null) return term(coef, variable, power)
    return abs.equals(1) ? `${sign}${root}` : `${sign}${abs.toLatex()}${root}`
  }
  return term(coef, variable, power)
}

/** `naturalPoly([{ coef: 4, pow: 3 }, { coef: -2, pow: -2 }, { coef: 6, pow: frac(1, 2) }])` → "4x^{3} - \\frac{2}{x^{2}} + 6\\sqrt{x}". */
export function naturalPoly(terms: readonly Term[], variable = 'x'): string {
  return joinTerms(terms.map((t) => naturalTerm(t.coef, variable, t.pow)))
}

/**
 * Show a substitution step: `substitute([{ coef: 3, pow: 2 }, { coef: -4, pow: 1 }, { coef: 1, pow: 0 }], 2)` → "3(2)^{2} - 4(2) + 1",
 * `substitute([{ coef: 8, pow: -1 }], -2)` → "\\frac{8}{-2}", `substitute([{ coef: 3, pow: frac(-1, 2) }], 4)` → "\\frac{3}{\\sqrt{4}}".
 */
export function substitute(terms: readonly Term[], value: Rational): string {
  const v = num(value)
  const wrapped = `(${v})`
  return joinTerms(
    terms.map((t) => {
      const c = Fraction.of(t.coef)
      const p = Fraction.of(t.pow)
      if (c.isZero()) return '0'
      if (p.isZero()) return c.toLatex()
      const sign = c.sign() < 0 ? '-' : ''
      const abs = c.abs()
      if (p.sign() < 0) {
        const positive = p.neg()
        const denom = positive.isInteger() ? (positive.num === 1 ? v : `${wrapped}^{${positive.num}}`) : rootOf(v, positive)
        if (denom === null) return `${c.toLatex()}${wrapped}${exponent(p)}`
        const numerator = abs.den === 1 ? String(abs.num) : abs.toLatex()
        return `${sign}\\frac{${numerator}}{${denom}}`
      }
      const powered = p.isInteger() ? `${wrapped}${exponent(p)}` : (rootOf(v, p) ?? `${wrapped}${exponent(p)}`)
      return abs.equals(1) ? `${sign}${powered}` : `${sign}${abs.toLatex()}${powered}`
    }),
  )
}

/** Derivative of coefficients high→low: `polyDerivative([3, 0, -2, 1])` → [9, 0, -2]; a constant gives [0]. */
export function polyDerivative(coeffs: readonly number[]): number[] {
  const degree = coeffs.length - 1
  if (degree < 1) return [0]
  return coeffs.slice(0, -1).map((c, i) => c * (degree - i))
}

/**
 * Add terms with equal powers (first-occurrence order, zeros dropped):
 * `combineLikeTerms([{ coef: 3, pow: 0 }, { coef: 2, pow: 1 }, { coef: -12, pow: 0 }])` → [{ coef: -9, pow: 0 }, { coef: 2, pow: 1 }].
 */
export function combineLikeTerms(terms: readonly Term[]): Term[] {
  const out: { coef: Fraction; pow: Fraction }[] = []
  for (const t of terms) {
    const pow = Fraction.of(t.pow)
    const same = out.find((o) => o.pow.equals(pow))
    if (same) same.coef = same.coef.add(t.coef)
    else out.push({ coef: Fraction.of(t.coef), pow })
  }
  return out.filter((t) => !t.coef.isZero())
}

/** Power-rule derivative of a Term list (zero terms dropped): `termsDerivative([{ coef: 2, pow: -1 }])` → [{ coef: -2, pow: -2 }]. */
export function termsDerivative(terms: readonly Term[]): Term[] {
  return terms
    .map((t) => {
      const p = Fraction.of(t.pow)
      return { coef: Fraction.of(t.coef).mul(p), pow: p.sub(1) }
    })
    .filter((t) => !t.coef.isZero())
}

/**
 * Line as an expression: `linearExpr(2, 1)` → "2x + 1", `linearExpr(-1, 0)` → "-x",
 * `linearExpr(0, -4)` → "-4", `linearExpr(frac(1, 2), frac(-3, 4))` → "\\frac{1}{2}x - \\frac{3}{4}".
 */
export function linearExpr(m: Rational, b: Rational, x = 'x'): string {
  return joinTerms([term(m, x, 1), num(b)])
}

/** Line as an equation: `linear(-1, 3)` → "y = -x + 3", `linear(0, 0)` → "y = 0". */
export function linear(m: Rational, b: Rational, opts: { x?: string; y?: string } = {}): string {
  return `${opts.y ?? 'y'} = ${linearExpr(m, b, opts.x ?? 'x')}`
}

type Coordinate = Rational | string

const coord = (c: Coordinate): string => (typeof c === 'string' ? c : num(c))

/** `point(2, -3)` → "(2, -3)", `point(frac(1, 2), 4)` → "\\left(\\frac{1}{2}, 4\\right)". */
export function point(x: Coordinate, y: Coordinate, z?: Coordinate): string {
  const parts = z === undefined ? [x, y] : [x, y, z]
  const body = parts.map(coord).join(', ')
  return body.includes('\\frac') ? paren(body) : `(${body})`
}

/** Ontario-style algebraic vector: `vector([2, -1, 3])` → "[2, -1, 3]". */
export function vector(components: readonly Coordinate[]): string {
  const body = components.map(coord).join(', ')
  return body.includes('\\frac') ? `\\left[${body}\\right]` : `[${body}]`
}

// ---------------------------------------------------------------------------
// Choices and distinctness
// ---------------------------------------------------------------------------

export interface ChoiceInput {
  /** markdown, e.g. "$6x^{2}$" */
  label: string
  correct?: boolean
  misconceptionId?: string
}

const CHOICE_IDS = 'abcdefghijklmnopqrstuvwxyz'

/**
 * Shuffle choices and give them ids "a", "b", "c", ... by final position (stable for a given seed).
 * Throws unless exactly one choice is correct and labels are unique.
 * Example: `choiceShuffle(rng, [{ label: '$6x$', correct: true }, { label: '$3x$', misconceptionId: 'm' }])`.
 */
export function choiceShuffle(rng: Rng, choices: readonly ChoiceInput[]): Choice[] {
  const correctCount = choices.filter((c) => c.correct).length
  if (correctCount !== 1) throw new Error(`choiceShuffle: expected exactly 1 correct choice, got ${correctCount}`)
  const labels = new Set(choices.map((c) => c.label.trim()))
  if (labels.size !== choices.length) throw new Error('choiceShuffle: choice labels must be unique')
  if (choices.length > CHOICE_IDS.length) throw new Error('choiceShuffle: too many choices')
  return rng.shuffle(choices).map((c, i) => {
    const choice: Choice = { id: CHOICE_IDS[i] as string, label: c.label, correct: c.correct === true }
    if (c.misconceptionId) choice.misconceptionId = c.misconceptionId
    return choice
  })
}

/** Relative/absolute closeness: `nearlyEqual(0.1 + 0.2, 0.3)` → true. */
export function nearlyEqual(a: number, b: number, tol = 1e-9): boolean {
  if (a === b) return true
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
}

/** True if `value` differs from every entry: `isDistinct(3, [1, 2])` → true. */
export function isDistinct(value: number, others: readonly number[], tol = 1e-9): boolean {
  return others.every((o) => !nearlyEqual(value, o, tol))
}

/** True if all values are pairwise different: `allDistinct([1, 2, 2])` → false. */
export function allDistinct(values: readonly number[], tol = 1e-9): boolean {
  return values.every((v, i) => isDistinct(v, values.slice(0, i), tol))
}

/** Fixed, non-integer sample points used to compare functions. */
const SAMPLE_FRACTIONS = [0.07, 0.19, 0.33, 0.41, 0.58, 0.66, 0.79, 0.93]

/**
 * Do two real functions agree everywhere we look? `sameFunction(x => 2 * x, x => x + x)` → true.
 * Points where both are undefined are ignored; one-sided undefined counts as different.
 */
export function sameFunction(
  f: (x: number) => number,
  g: (x: number) => number,
  range: readonly [number, number] = [0.5, 3.5],
  tol = 1e-9,
): boolean {
  const [lo, hi] = range
  let compared = 0
  for (const t of SAMPLE_FRACTIONS) {
    const x = lo + (hi - lo) * t
    const a = f(x)
    const b = g(x)
    const aOk = Number.isFinite(a)
    const bOk = Number.isFinite(b)
    if (!aOk && !bOk) continue
    if (aOk !== bOk || !nearlyEqual(a, b, tol)) return false
    compared++
  }
  return compared > 0
}

/** Remove later items equal to an earlier one: `dedupeBy([1, 2, 1.0000000001], nearlyEqual)` → [1, 2]. */
export function dedupeBy<T>(items: readonly T[], equal: (a: T, b: T) => boolean): T[] {
  const out: T[] = []
  for (const item of items) if (!out.some((kept) => equal(kept, item))) out.push(item)
  return out
}

/**
 * Keep up to `count` candidates that differ from `correct` and from each other (order preserved):
 * `pickDistractors(6, [6, 3, 3, 12, 2], 2, nearlyEqual)` → [3, 12].
 */
export function pickDistractors<T>(correct: T, candidates: readonly T[], count: number, equal: (a: T, b: T) => boolean): T[] {
  return dedupeBy(
    candidates.filter((c) => !equal(c, correct)),
    equal,
  ).slice(0, count)
}

/**
 * Rejection sampling with a hard stop: build candidates until one is accepted.
 * `generateUntil(() => rng.int(-5, 5), (n) => n !== 0)`; after `attempts` tries it returns
 * `fallback()` (a hand-checked instance) or throws if none is given.
 */
export function generateUntil<T>(
  make: (attempt: number) => T,
  accept: (candidate: T) => boolean,
  opts: { attempts?: number; fallback?: () => T } = {},
): T {
  const attempts = opts.attempts ?? 60
  for (let i = 0; i < attempts; i++) {
    const candidate = make(i)
    if (accept(candidate)) return candidate
  }
  if (opts.fallback) return opts.fallback()
  throw new Error(`generateUntil: no acceptable candidate after ${attempts} attempts`)
}

/** Integer in [min, max] avoiding some values: `intExcept(rng, -5, 5, [0, 1])`. Throws if nothing is left. */
export function intExcept(rng: Rng, min: number, max: number, exclude: readonly number[]): number {
  const options: number[] = []
  for (let n = min; n <= max; n++) if (!exclude.includes(n)) options.push(n)
  return rng.pick(options)
}

/** `k` distinct items in random order: `sample(rng, [1, 2, 3, 4], 2)`. */
export function sample<T>(rng: Rng, items: readonly T[], k: number): T[] {
  if (k > items.length) throw new RangeError(`sample: asked for ${k} of ${items.length}`)
  return rng.shuffle(items).slice(0, k)
}
