/**
 * Compiles a parsed AST (./parser.ts) into a plain-JS closure. Constant
 * sub-expressions are folded once; everything else is a tree of small closures
 * over `Math.*`, so evaluating at a point costs well under a microsecond.
 *
 * Real-number semantics match what the Compute Engine's compiled functions
 * returned: NaN outside the domain (`\sqrt{-1}`, `\ln(-1)`), ±Infinity at poles,
 * and real odd roots of negatives — `x^{1/3}`, `x^{2/3}`, `\sqrt[3]{x}` are real
 * for x < 0 because an exact rational exponent with an odd denominator is a root,
 * while a decimal exponent (`x^{0.5}`) uses Math.pow.
 */
import { rational, type FnName, type Node, type Rational } from './parser'
import type { Point, Runner } from './result'

// ---------------------------------------------------------------------------
// Numeric helpers
// ---------------------------------------------------------------------------

/** x^(p/q) for an exact rational exponent: real roots of negatives when q is odd. */
export function rationalPow(x: number, p: number, q: number): number {
  if (q === 1) return Math.pow(x, p)
  if (q % 2 === 0 || !(x < 0)) {
    if (q === 3 && p === 1) return Math.cbrt(x)
    return Math.pow(x, p / q)
  }
  const r = q === 3 && Math.abs(p) === 1 ? Math.cbrt(-x) ** Math.sign(p) : Math.pow(-x, p / q)
  return p % 2 !== 0 ? -r : r
}

/**
 * Best rational approximation p/q of `v` by continued fractions, accepted only when it
 * is within ~1e-15 relative and q is small enough that the match isn't a coincidence.
 * (The Compute Engine's test for "this float exponent is really a fraction".)
 */
function plausibleFraction(v: number): readonly [number, number] | undefined {
  if (!Number.isFinite(v) || Number.isInteger(v)) return undefined
  const tol = Math.max(Number.MIN_VALUE, Math.abs(v) * 4 * Number.EPSILON, Math.abs(v) * 1e-16)
  let x = v
  let a0 = Math.floor(x)
  let hPrev = 1
  let kPrev = 0
  let h = a0
  let k = 1
  let found = Math.abs(h / k - v) <= tol
  while (!found && x - a0 > 1e-15 * k * k) {
    x = 1 / (x - a0)
    a0 = Math.floor(x)
    const h2 = hPrev + a0 * h
    const k2 = kPrev + a0 * k
    hPrev = h
    kPrev = k
    h = h2
    k = k2
    found = Math.abs(h / k - v) <= tol
  }
  if (!Number.isFinite(h) || !Number.isFinite(k) || k === 0 || Math.abs(h / k - v) > tol) return undefined
  if ((12 / Math.PI ** 2) * k * k * tol > 1e-4) return undefined
  return [h, k]
}

/** A negative base to a float power that is really p/q with q odd is real: (−32)^0.6 = −8. */
function negativeBasePow(x: number, e: number): number | undefined {
  if (!(x < 0) || !Number.isFinite(x) || !Number.isFinite(e) || Number.isInteger(e)) return undefined
  const f = plausibleFraction(e)
  if (!f || f[1] % 2 === 0) return undefined
  const r = Math.pow(-x, e)
  if (!Number.isFinite(r)) return undefined
  return f[0] % 2 === 0 ? r : -r
}

/** x^e for an inexact exponent, with the engine's real-root rule for negative bases; 0^0 is NaN. */
export function realPow(x: number, e: number): number {
  if (x === 0 && e === 0) return Number.NaN
  if (x < 0) {
    const r = negativeBasePow(x, e)
    if (r !== undefined) return r
  }
  return Math.pow(x, e)
}

/** n-th root with a computed index: `\sqrt[3]{-8}` = −2; even roots of negatives are NaN. */
function nthRoot(x: number, n: number): number {
  if (x < 0 && Number.isInteger(n) && n % 2 !== 0) return -Math.pow(-x, 1 / n)
  if (x < 0) {
    const r = negativeBasePow(x, 1 / n)
    if (r !== undefined) return r
  }
  return Math.pow(x, 1 / n)
}

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
]

/** Γ(z) for real z (Lanczos, ~15 digits); poles at 0, −1, −2, … are +Infinity. */
export function gamma(z: number): number {
  if (Number.isNaN(z)) return Number.NaN
  if (Number.isInteger(z)) {
    if (z <= 0) return Number.POSITIVE_INFINITY
    if (z > 171) return Number.POSITIVE_INFINITY
    let f = 1
    for (let k = 2; k < z; k++) f *= k
    return f
  }
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z))
  if (z > 171.62) return Number.POSITIVE_INFINITY
  const w = z - 1
  let a = LANCZOS[0] as number
  for (let k = 1; k < 9; k++) a += (LANCZOS[k] as number) / (w + k)
  const t = w + 7.5
  return Math.sqrt(2 * Math.PI) * Math.pow(t, w + 0.5) * Math.exp(-t) * a
}

/** cos/sin of an exact multiple of π/2 come out as ~1e-16; treat those as true zeros at poles. */
const POLE = 1e-15

const FUNCTIONS: Readonly<Record<FnName, (x: number) => number>> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: (x) => (Math.abs(Math.cos(x)) < POLE ? Number.POSITIVE_INFINITY : Math.tan(x)),
  sec: (x) => {
    const c = Math.cos(x)
    return Math.abs(c) < POLE ? Number.POSITIVE_INFINITY : 1 / c
  },
  csc: (x) => {
    const s = Math.sin(x)
    return Math.abs(s) < POLE ? Number.POSITIVE_INFINITY : 1 / s
  },
  cot: (x) => {
    const s = Math.sin(x)
    return Math.abs(s) < POLE ? Number.POSITIVE_INFINITY : Math.cos(x) / s
  },
  arcsin: Math.asin,
  arccos: Math.acos,
  arctan: Math.atan,
  arcsec: (x) => Math.acos(1 / x),
  arccsc: (x) => Math.asin(1 / x),
  arccot: (x) => Math.PI / 2 - Math.atan(x),
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sech: (x) => 1 / Math.cosh(x),
  csch: (x) => 1 / Math.sinh(x),
  coth: (x) => Math.cosh(x) / Math.sinh(x),
  arsinh: Math.asinh,
  arcosh: Math.acosh,
  artanh: Math.atanh,
  ln: Math.log,
  log10: Math.log10,
  log2: Math.log2,
  exp: Math.exp,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  fact: (x) => gamma(x + 1),
}

// ---------------------------------------------------------------------------
// Exact rationals (only what decides root-vs-power semantics)
// ---------------------------------------------------------------------------

function exactOf(n: Node): Rational | undefined {
  switch (n.t) {
    case 'num':
      return n.q
    case 'neg': {
      const a = exactOf(n.a)
      return a && rational(-a[0], a[1])
    }
    case 'add':
    case 'sub':
    case 'mul':
    case 'div': {
      const a = exactOf(n.a)
      if (!a) return undefined
      const b = exactOf(n.b)
      if (!b) return undefined
      if (n.t === 'add') return rational(a[0] * b[1] + b[0] * a[1], a[1] * b[1])
      if (n.t === 'sub') return rational(a[0] * b[1] - b[0] * a[1], a[1] * b[1])
      if (n.t === 'mul') return rational(a[0] * b[0], a[1] * b[1])
      return b[0] === 0 ? undefined : rational(a[0] * b[1], a[1] * b[0])
    }
    case 'pow': {
      const a = exactOf(n.a)
      const b = exactOf(n.b)
      if (!a || !b || b[1] !== 1 || Math.abs(b[0]) > 64) return undefined
      const k = b[0]
      if (k < 0 && a[0] === 0) return undefined
      const top = a[0] ** Math.abs(k)
      const bottom = a[1] ** Math.abs(k)
      return k >= 0 ? rational(top, bottom) : rational(bottom * Math.sign(top), Math.abs(top))
    }
    default:
      return undefined
  }
}

// ---------------------------------------------------------------------------
// Closure compiler
// ---------------------------------------------------------------------------

interface Compiled {
  f: Runner
  /** true when the value doesn't depend on the point (already folded) */
  c: boolean
}

const constant = (v: number): Compiled => ({ f: () => v, c: true })

/** Fold to a constant when every operand is constant. */
function fold(parts: readonly Compiled[], f: Runner): Compiled {
  return parts.every((p) => p.c) ? constant(f({})) : { f, c: false }
}

function build(n: Node): Compiled {
  switch (n.t) {
    case 'num':
      return constant(n.v)
    case 'nothing':
      return constant(Number.NaN)
    case 'sym': {
      const name = n.name
      return {
        f: (p) => {
          const v = p[name]
          return typeof v === 'number' ? v : Number.NaN
        },
        c: false,
      }
    }
    case 'neg': {
      const a = build(n.a)
      const fa = a.f
      return fold([a], (p) => -fa(p))
    }
    case 'add':
    case 'sub':
    case 'mul':
    case 'div': {
      const a = build(n.a)
      const b = build(n.b)
      const fa = a.f
      const fb = b.f
      switch (n.t) {
        case 'add':
          return fold([a, b], (p) => fa(p) + fb(p))
        case 'sub':
          return fold([a, b], (p) => fa(p) - fb(p))
        case 'mul':
          return fold([a, b], (p) => fa(p) * fb(p))
        default:
          return fold([a, b], (p) => fa(p) / fb(p))
      }
    }
    case 'pow':
      return buildPow(n.a, n.b)
    case 'root': {
      const a = build(n.a)
      const fa = a.f
      const q = exactOf(n.n)
      if (q && q[0] !== 0) {
        // \sqrt[n]{a} = a^(1/n), exactly
        const inv = rational(q[1], q[0]) as Rational
        return fold([a], (p) => (inv[0] === 1 && inv[1] === 2 ? Math.sqrt(fa(p)) : rationalPow(fa(p), inv[0], inv[1])))
      }
      const k = build(n.n)
      const fk = k.f
      return fold([a, k], (p) => nthRoot(fa(p), fk(p)))
    }
    case 'fn': {
      const a = build(n.a)
      const fa = a.f
      const g = FUNCTIONS[n.f]
      return fold([a], (p) => g(fa(p)))
    }
    case 'log': {
      const a = build(n.a)
      const b = build(n.base)
      const fa = a.f
      const fb = b.f
      const exact = exactOf(n.base)
      if (exact && exact[1] === 1 && exact[0] === 10) return fold([a], (p) => Math.log10(fa(p)))
      if (exact && exact[1] === 1 && exact[0] === 2) return fold([a], (p) => Math.log2(fa(p)))
      return fold([a, b], (p) => Math.log(fa(p)) / Math.log(fb(p)))
    }
  }
}

function buildPow(baseNode: Node, expNode: Node): Compiled {
  const a = build(baseNode)
  const fa = a.f
  const q = exactOf(expNode)
  if (q) {
    const [p, d] = q
    const baseExact = exactOf(baseNode)
    // 0^0 is indeterminate (the engine's NaN), not JavaScript's 1
    if (p === 0 && baseExact && baseExact[0] === 0) return constant(Number.NaN)
    if (baseNode.t === 'num' && baseNode.euler) return constant(Math.exp(p / d))
    if (d === 1) return fold([a], (pt) => Math.pow(fa(pt), p))
    if (d === 2 && p === 1) return fold([a], (pt) => Math.sqrt(fa(pt)))
    return fold([a], (pt) => rationalPow(fa(pt), p, d))
  }
  const b = build(expNode)
  const fb = b.f
  if (baseNode.t === 'num' && baseNode.euler) return fold([b], (pt) => Math.exp(fb(pt)))
  return fold([a, b], (pt) => realPow(fa(pt), fb(pt)))
}

/** Compile an AST into `(point) => number` (NaN where undefined or non-real). */
export function compileNode(node: Node): Runner {
  return build(node).f
}

export type { Point }
