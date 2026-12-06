/**
 * Skills for the lesson in ../lessons/implicit-differentiation.ts. Every generator follows the
 * method the teacher uses in the video (media/analysis/IMG_7723_209MB.json, IMG_7723_734MB.json), in
 * Leibniz notation ("when we're implicit differentiating, we have to use our Leibniz notation"):
 *
 *   1. apply d/dx to every term, on both sides: d(x³)/dx + d(y³)/dx = d(9)/dx;
 *   2. an x-term is just the power rule; a constant goes to 0 "with respect to any variable";
 *      a y-term is differentiated with respect to y and multiplied by dy/dx (the chain rule):
 *      d(y³)/dy · dy/dx; a product of x and y uses the product rule with each derivative in
 *      Leibniz form: d(x²)/dx · y + x² · d(y)/dx, where d(y)/dx = dy/dy · dy/dx = dy/dx;
 *      roots and fractions are rewritten as powers with the number taken out first
 *      (3 d(x^(1/2))/dx + 2 d(y^(-1))/dy · dy/dx);
 *   3. evaluate, keep the terms without dy/dx on one side, factor dy/dx out of the others
 *      and move them to the other side (their signs change): 3x² = −3y² dy/dx;
 *   4. divide by the bracket: −3x²/(3y²) = dy/dx, then simplify ("because these are both
 *      negative, we can just switch their spots");
 *   5. for a slope, substitute the point AFTER finding dy/dx; for the tangent, use the slope
 *      formula m = (y₂ − y₁)/(x₂ − x₁) with the point, cross-multiply and write Ax + By + C = 0.
 *
 * Every solution ends with a "∴ …" line (class convention). Answers in x and y are checked by
 * numeric equivalence at sample points with x, y > 0, so any rearranged form passes (but not a
 * form that uses the curve's equation to replace y).
 *
 * Worksheets (docs/curriculum/unit-2-related-rates.md, Day 2, the Unit 2 tests and
 * extra-set-3-and-ap.md): sums of powers (x² + 4y² = 25), roots and reciprocals (√x + √y = 5),
 * products of x and y (2xy − y³ = 1, 5x³y² + 3y = 7x, x²y + y²x = c, y³ + 2x⁵y = 4x), the slope at
 * a point and the tangent in standard form, with the stems "Determine dy/dx …", "Find the slope
 * of the tangent to … at …", "Find the equation of the tangent … in standard form" and "Use
 * Leibniz notation". Their own equations and his three board examples are never asked
 * (`isWorksheetEquation`). Implicit second derivatives (test Q5), chains such as (x + 4)⁷ and
 * equations with trig, e^x or ln are not in the video and stay out.
 */
import { choiceShuffle, Fraction, gcd, generateUntil, joinTerms, naturalTerm, num, type Rational } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, numericAnswer, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, ExpressionAnswer, GenerateOptions, Misconception, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'

export const IMPLICIT_LESSON_ID = 'mcv4u.u2.implicit-differentiation'
const LESSON_ID = IMPLICIT_LESSON_ID
const P = 'mcv4u.implicit-differentiation.'

/** Final-video seconds (media/edl/implicit-differentiation.render.json), checked against a transcript of the render. */
const T = {
  /** "On to our first example here, we have x cubed plus y cubed equals 9" */
  example1: 8.1,
  /** "we will have d of x cubed over dx plus d of y cubed over dx equals d of 9 over dx" */
  everyTerm: 18.0,
  /** "We're deriving a constant with respect to x ... it's always going to be 0" */
  constant: 48.7,
  /** "because we're not deriving y with y ... d(y³)/dy times dy/dx" */
  yTerm: 57.2,
  /** "We bring this ... over the 0 and multiply it by negative 1" */
  move: 79.9,
  /** "Divide negative 3y squared on both sides" */
  divide: 92.7,
  /** "Now on to our next example. We have 3 square root of x plus 2 over y equals 4" */
  example2: 115.9,
  /** "For our first term, we can take the 3 out and then change that square root to a power of half" */
  rewrite: 141.5,
  /** "Because these are both negative, we can just switch their spots" */
  switchSpots: 221.1,
  /** "Now that we have dy over dx, we can plug in our point 1, 2" */
  slope: 235.4,
  /** "Now we have our m ... m equals y2 minus y1 over x2 minus x1" */
  tangent: 261.0,
  /** "On to our last example, we have x squared times y plus x times y squared equals 5" */
  example3: 298.4,
  /** "So y is going to be in a product rule with x squared" */
  product: 337.0,
  /** "Here we have 2xy plus y squared. We can put it on one side because they have no dy/dx" */
  collect: 419.9,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

// ---------------------------------------------------------------------------
// Terms c·x^a·y^b and equations
// ---------------------------------------------------------------------------

interface Mono {
  c: Fraction
  a: Fraction
  b: Fraction
}
type Poly2 = Mono[]
/** lhs = rhs as written in the question (y-terms only on the left). */
interface Eq {
  lhs: Poly2
  rhs: Poly2
}

const F = (n: number, d = 1): Fraction => new Fraction(n, d)
const mono = (c: Rational, a: Rational = 0, b: Rational = 0): Mono => ({ c: Fraction.of(c), a: Fraction.of(a), b: Fraction.of(b) })
const isConst = (m: Mono): boolean => m.a.isZero() && m.b.isZero()
const hasY = (m: Mono): boolean => !m.b.isZero()
const hasX = (m: Mono): boolean => !m.a.isZero()

/** Like terms added in order of first appearance, zeros dropped. */
function tidy2(ms: readonly Mono[]): Poly2 {
  const out: Mono[] = []
  for (const m of ms) {
    const same = out.find((o) => o.a.equals(m.a) && o.b.equals(m.b))
    if (same) same.c = same.c.add(m.c)
    else out.push({ ...m })
  }
  return out.filter((m) => !m.c.isZero())
}
const neg2 = (p: Poly2): Poly2 => p.map((m) => ({ ...m, c: m.c.neg() }))
const scale2 = (p: Poly2, k: Fraction): Poly2 => p.map((m) => ({ ...m, c: m.c.mul(k) }))

/** "x^{2}y", "xy^{2}", "y^{-1}", "x^{\frac{1}{2}}" (no number); "" for a constant. */
function baseLatex(m: Mono): string {
  const part = (v: string, p: Fraction) => (p.isZero() ? '' : p.equals(1) ? v : `${v}^{${p.toLatex()}}`)
  return part('x', m.a) + part('y', m.b)
}
/** One term: "3x^{2}", "-y^{-2}", "\frac{3}{2}x^{-\frac{1}{2}}", "2xy". */
function monoLatex(m: Mono): string {
  const base = baseLatex(m)
  if (base === '') return m.c.toLatex()
  if (m.c.equals(1)) return base
  if (m.c.equals(-1)) return `-${base}`
  return `${m.c.toLatex()}${base}`
}
const polyLatex = (p: Poly2): string => (p.length === 0 ? '0' : joinTerms(p.map(monoLatex)))

/** As the question writes a term: roots and fractions for pure x or y terms. */
function naturalMono(m: Mono): string {
  if (hasX(m) && hasY(m)) return monoLatex(m)
  if (hasX(m)) return naturalTerm(m.c, 'x', m.a)
  if (hasY(m)) return naturalTerm(m.c, 'y', m.b)
  return m.c.toLatex()
}
const naturalSide = (p: Poly2): string => (p.length === 0 ? '0' : joinTerms(p.map(naturalMono)))
const eqLatex = (e: Eq): string => `${naturalSide(e.lhs)} = ${naturalSide(e.rhs)}`

/** Value at a point (x, y > 0 for roots). */
const evalMono = (m: Mono, x: number, y: number): number => m.c.toNumber() * x ** m.a.toNumber() * y ** m.b.toNumber()
const evalPoly = (p: Poly2, x: number, y: number): number => p.reduce((s, m) => s + evalMono(m, x, y), 0)

/** Exact value at an integer point (roots only where exact), or null. */
function exactPow(v: number, p: Fraction): Fraction | null {
  if (p.isZero()) return F(1)
  if (v === 0) return p.sign() > 0 ? F(0) : null
  let root: number | null = v
  if (p.den === 2) root = v > 0 && Number.isInteger(Math.sqrt(v)) ? Math.sqrt(v) : null
  else if (p.den === 3) root = Math.round(Math.cbrt(v)) ** 3 === v ? Math.round(Math.cbrt(v)) : null
  else if (p.den !== 1) root = null
  return root === null ? null : F(root).pow(p.num)
}
function exactPoly(p: Poly2, x: number, y: number): Fraction | null {
  let s = F(0)
  for (const m of p) {
    const px = exactPow(x, m.a)
    const py = exactPow(y, m.b)
    if (!px || !py) return null
    s = s.add(m.c.mul(px).mul(py))
  }
  return s
}

/** SymPy/JS syntax with exact rationals ("(3/2)*x**(-1/2)*y**(2/1)"). */
const symMono = (m: Mono): string => `(${m.c.num}/${m.c.den})*x**(${m.a.num}/${m.a.den})*y**(${m.b.num}/${m.b.den})`
const symPoly = (p: Poly2): string => (p.length === 0 ? '0' : p.map(symMono).join(' + '))

// ---------------------------------------------------------------------------
// Implicit differentiation, in his layout
// ---------------------------------------------------------------------------

/** d/dx of a side = X (no dy/dx) + Y·dy/dx. */
interface Diff {
  X: Poly2
  Y: Poly2
}

function diffMono(m: Mono): Diff {
  if (isConst(m)) return { X: [], Y: [] }
  if (!hasY(m)) return { X: [{ c: m.c.mul(m.a), a: m.a.sub(1), b: F(0) }], Y: [] }
  if (!hasX(m)) return { X: [], Y: [{ c: m.c.mul(m.b), a: F(0), b: m.b.sub(1) }] }
  return { X: [{ c: m.c.mul(m.a), a: m.a.sub(1), b: m.b }], Y: [{ c: m.c.mul(m.b), a: m.a, b: m.b.sub(1) }] }
}
function diffSide(p: Poly2): Diff {
  const ds = p.map(diffMono)
  return { X: tidy2(ds.flatMap((d) => d.X)), Y: tidy2(ds.flatMap((d) => d.Y)) }
}

/** The whole computation: left X + Y dy/dx = right X; moved: N = D dy/dx with N = X_l − X_r and D = −Y. */
interface Work {
  eq: Eq
  left: Diff
  right: Diff
  /** terms without dy/dx, all on the left */
  N: Poly2
  /** the bracket in front of dy/dx after moving it to the other side */
  D: Poly2
}

function work(eq: Eq): Work {
  const left = diffSide(eq.lhs)
  const right = diffSide(eq.rhs)
  return { eq, left, right, N: tidy2([...left.X, ...neg2(right.X)]), D: neg2(left.Y) }
}

const valN = (w: Work, x: number, y: number): number => evalPoly(w.N, x, y)
const valD = (w: Work, x: number, y: number): number => evalPoly(w.D, x, y)

const DYDX = '\\frac{dy}{dx}'

/** "c\frac{d(base)}{dx}"; a constant as \frac{d(k)}{dx}. */
function dTerm(m: Mono): string {
  if (isConst(m)) return `\\frac{d(${m.c.toLatex()})}{dx}`
  const d = `\\frac{d(${baseLatex(m)})}{dx}`
  return m.c.equals(1) ? d : m.c.equals(-1) ? `-${d}` : `${m.c.toLatex()}${d}`
}
const coefLead = (c: Fraction): string => (c.equals(1) ? '' : c.equals(-1) ? '-' : c.toLatex())

/** Step 2 for one term: x-term d(x^a)/dx, y-term d(y^b)/dy · dy/dx, product (d(x^a)/dx · y^b + x^a · d(y^b)/dx). */
function chainTerm(m: Mono): string {
  const lead = coefLead(m.c)
  if (!hasY(m)) return `${lead}\\frac{d(${baseLatex(m)})}{dx}`
  if (!hasX(m)) return `${lead}\\frac{d(${baseLatex(m)})}{dy}\\cdot\\frac{dy}{dx}`
  const xs = baseLatex({ c: F(1), a: m.a, b: F(0) })
  const ys = baseLatex({ c: F(1), a: F(0), b: m.b })
  return `${lead}\\left(\\frac{d(${xs})}{dx}\\cdot ${ys} + ${xs}\\cdot\\frac{d(${ys})}{dx}\\right)`
}

/** "2y\frac{dy}{dx}", and just "\frac{dy}{dx}" (not "1\frac{dy}{dx}") when the factor is 1. */
function dyTerm(t: Mono): string {
  if (isConst(t)) return t.c.equals(1) ? DYDX : t.c.equals(-1) ? `-${DYDX}` : `${t.c.toLatex()}${DYDX}`
  return `${monoLatex(t)}${DYDX}`
}

/** Step 3 for one term, evaluated in bracket form: 3\left(\frac{1}{2}x^{-\frac{1}{2}}\right), 2\left(-y^{-2}\frac{dy}{dx}\right). */
function evalTerm(m: Mono): string {
  const d = diffMono({ ...m, c: F(1) })
  // a linear x-term goes straight to its number: 4x -> 4
  if (d.Y.length === 0 && d.X.length === 1 && isConst(d.X[0] as Mono)) return monoLatex({ ...(d.X[0] as Mono), c: (d.X[0] as Mono).c.mul(m.c) })
  const xPart = d.X.map(monoLatex)
  const yPart = d.Y.map(dyTerm)
  const inner = joinTerms([...xPart, ...yPart])
  if (m.c.equals(1)) return inner
  if (m.c.equals(-1)) return `-\\left(${inner}\\right)`
  return `${m.c.toLatex()}\\left(${inner}\\right)`
}

const sideTerms = (p: Poly2, f: (m: Mono) => string): string => {
  const kept = p.filter((m) => !isConst(m))
  return kept.length === 0 ? '0' : joinTerms(kept.map(f))
}

/** "3x^{2} + 3y^{2}\frac{dy}{dx}": the evaluated, simplified side. */
function diffLatex(d: Diff): string {
  const parts = [...d.X.map(monoLatex), ...d.Y.map(dyTerm)]
  return parts.length === 0 ? '0' : joinTerms(parts)
}

const bracket = (p: Poly2): string => (p.length === 1 ? monoLatex(p[0] as Mono) : `\\left(${polyLatex(p)}\\right)`)

/** dy/dx, simplified the way he finishes: one term over one term reduced fully with positive powers; otherwise the common number cancelled. */
interface Final {
  latex: string
  sympy: string
  /** extra simplify step (null when the divide line is already final) */
  step: SolutionStep | null
  /** the simplified dy/dx: one term (mono over mono), or top over bottom */
  ratio: Mono | null
  top: Poly2
  bottom: Poly2
}

/** c x^a y^b with positive powers, as one fraction: -\frac{x^{2}}{y^{2}}, \frac{3y^{2}}{4\sqrt{x}}. */
function fractionMono(m: Mono): string {
  const rootOf = (v: string, p: Fraction) => {
    if (p.den === 1) return p.equals(1) ? v : `${v}^{${p.num}}`
    const inner = Math.abs(p.num) === 1 ? v : `${v}^{${Math.abs(p.num)}}`
    return p.den === 2 ? `\\sqrt{${inner}}` : `\\sqrt[${p.den}]{${inner}}`
  }
  const top: string[] = []
  const bottom: string[] = []
  const place = (v: string, p: Fraction) => {
    if (p.isZero()) return
    if (p.sign() > 0) top.push(rootOf(v, p))
    else bottom.push(rootOf(v, p.neg()))
  }
  place('x', m.a)
  place('y', m.b)
  const sign = m.c.sign() < 0 ? '-' : ''
  const cn = Math.abs(m.c.num)
  const cd = m.c.den
  const t = `${cn === 1 && top.length > 0 ? '' : cn}${top.join('')}`
  const b = `${cd === 1 ? '' : cd}${bottom.join('')}`
  return b === '' ? `${sign}${t}` : `${sign}\\frac{${t}}{${b}}`
}

function finalForm(w: Work): Final {
  const { N, D } = w
  if (N.length === 1 && D.length === 1) {
    const n = N[0] as Mono
    const d = D[0] as Mono
    const r: Mono = { c: n.c.div(d.c), a: n.a.sub(d.a), b: n.b.sub(d.b) }
    const latex = fractionMono(r)
    const negPowers = n.a.sign() < 0 || n.b.sign() < 0 || d.a.sign() < 0 || d.b.sign() < 0
    return {
      latex,
      sympy: symMono(r),
      step: {
        text: negPowers
          ? 'Simplify the numbers. The negative powers can switch their spots (top to bottom, bottom to top) and become positive.'
          : 'Simplify: cancel the common factor and tidy the sign.',
        math: `${DYDX} = ${latex}`,
      },
      ratio: r,
      top: [],
      bottom: [],
    }
  }
  // a common number in every coefficient cancels; when the top and the bottom are both all negative, both signs flip
  const ints = [...N, ...D].every((m) => m.c.den === 1)
  let g = ints ? [...N, ...D].reduce((s, m) => gcd(s, m.c.num), 0) : 1
  if ([...N, ...D].every((m) => m.c.sign() < 0)) g = -Math.abs(g || 1)
  const n = g !== 1 ? scale2(N, F(1, g)) : N
  const d = g !== 1 ? scale2(D, F(1, g)) : D
  const latex = `\\frac{${polyLatex(n)}}{${polyLatex(d)}}`
  const what = g < 0 ? (g === -1 ? 'Both the top and the bottom are negative: multiply both by $-1$.' : `Divide the top and the bottom by $${g}$.`) : `Cancel the common factor $${g}$ from the top and the bottom.`
  return {
    latex,
    sympy: `(${symPoly(N)})/(${symPoly(D)})`,
    step: g !== 1 ? { text: what, math: `${DYDX} = ${latex}` } : null,
    ratio: null,
    top: n,
    bottom: d,
  }
}

/** "(2)", "(4)^{2}", "\sqrt{4}", "\sqrt{9^{3}}": a value raised to a positive power, for substituting. */
function valPow(v: number, p: Fraction): string {
  const base = v < 0 ? `(${v})` : `(${v})`
  if (p.den === 1) return p.num === 1 ? base : `${base}^{${p.num}}`
  if (p.den === 2) return p.num === 1 ? `\\sqrt{${v}}` : `\\sqrt{${v}^{${p.num}}}`
  return `${base}^{${p.toLatex()}}`
}

/** The point substituted into the simplified dy/dx, as he does: 3(2)^2 / (4√1). */
function substituteFinal(f: Final, a: number, b: number): string {
  if (f.ratio) {
    const r = f.ratio
    const top: string[] = []
    const bottom: string[] = []
    const place = (v: number, p: Fraction) => {
      if (p.isZero()) return
      if (p.sign() > 0) top.push(valPow(v, p))
      else bottom.push(valPow(v, p.neg()))
    }
    place(a, r.a)
    place(b, r.b)
    const sign = r.c.sign() < 0 ? '-' : ''
    const cn = Math.abs(r.c.num)
    const t = `${cn === 1 && top.length > 0 ? '' : cn}${top.join('')}`
    const bt = `${r.c.den === 1 ? '' : r.c.den}${bottom.join('')}`
    return bt === '' ? `${sign}${t}` : `${sign}\\frac{${t}}{${bt}}`
  }
  const sub = (p: Poly2) =>
    joinTerms(
      p.map((m) => {
        const body = `${m.a.isZero() ? '' : valPow(a, m.a)}${m.b.isZero() ? '' : valPow(b, m.b)}`
        if (body === '') return m.c.toLatex()
        return m.c.equals(1) ? body : m.c.equals(-1) ? `-${body}` : `${m.c.toLatex()}${body}`
      }),
    )
  return `\\frac{${sub(f.top)}}{${sub(f.bottom)}}`
}

const divideLatex = (w: Work): string => `\\frac{${polyLatex(w.N)}}{${polyLatex(w.D)}}`

/** Why-text for the Leibniz line (step 2), naming only what this equation has. */
function chainText(eq: Eq): string {
  const all = [...eq.lhs, ...eq.rhs]
  const bits: string[] = []
  if (all.some((m) => hasX(m) && !hasY(m))) bits.push('An $x$-term is just the power rule, because we differentiate $x$ with respect to $x$.')
  if (all.some(isConst)) bits.push('A constant goes to $0$ with respect to any variable.')
  if (all.some((m) => hasY(m) && !hasX(m))) bits.push(`A $y$-term is differentiated with respect to $y$ first, then multiplied by $${DYDX}$ (the chain rule), because we are not differentiating $y$ with $y$.`)
  if (all.some((m) => hasX(m) && hasY(m))) bits.push('A product of $x$ and $y$ uses the product rule: the derivative of the first times the second, plus the first times the derivative of the second, each written in Leibniz form.')
  return bits.join(' ')
}

/** Why-text for the evaluated line (step 3). */
function evalText(eq: Eq): string {
  const prods = [...eq.lhs, ...eq.rhs].filter((m) => hasX(m) && hasY(m))
  let s = 'Apply the power rule to each piece.'
  if (prods.length > 0) {
    const ys = [...new Set(prods.map((m) => m.b.toString()))].map((b) => {
      const yb: Mono = { c: F(1), a: F(0), b: Fraction.of(Number(b.split('/')[0]) / Number(b.split('/')[1] ?? 1)) }
      const d = diffMono(yb).Y[0] as Mono
      const lhs = `\\frac{d(${baseLatex(yb)})}{dx}`
      return yb.b.equals(1)
        ? `$${lhs} = \\frac{dy}{dy}\\cdot\\frac{dy}{dx} = \\frac{dy}{dx}$`
        : `$${lhs} = \\frac{d(${baseLatex(yb)})}{dy}\\cdot\\frac{dy}{dx} = ${monoLatex(d)}\\frac{dy}{dx}$`
    })
    s += ` Inside the products, ${ys.join(' and ')}.`
  }
  return s
}

/** Steps from "d/dx of every term" to the ∴ line. */
function solveSteps(w: Work, rewrite: boolean): { steps: SolutionStep[]; final: Final } {
  const { eq } = w
  const steps: SolutionStep[] = []
  const rhsConst = eq.rhs.every(isConst)
  steps.push({
    text: rewrite
      ? `Use Leibniz notation: apply $\\frac{d}{dx}$ to every term, on both sides. Take the numbers out and rewrite roots and fractions as powers first.`
      : 'Use Leibniz notation: apply $\\frac{d}{dx}$ to every term, on both sides.',
    math: `${joinTerms(eq.lhs.map(dTerm))} = ${joinTerms(eq.rhs.map(dTerm))}`,
  })
  steps.push({
    text: chainText(eq),
    math: `${sideTerms(eq.lhs, chainTerm)} = ${sideTerms(eq.rhs, chainTerm)}`,
  })
  const evalLine = `${sideTerms(eq.lhs, evalTerm)} = ${sideTerms(eq.rhs, evalTerm)}`
  const simpleLine = `${diffLatex(w.left)} = ${diffLatex(w.right)}`
  steps.push({ text: evalText(eq), math: evalLine })
  if (simpleLine !== evalLine) steps.push({ text: 'Multiply out the numbers.', math: simpleLine })
  const leftY = w.left.Y
  if (leftY.length >= 2) {
    steps.push({
      text: `Keep the terms with no $${DYDX}$ together, and factor $${DYDX}$ out of the others.`,
      math: `${w.left.X.length > 0 ? `${polyLatex(w.left.X)} + ` : ''}${bracket(leftY)}${DYDX} = ${diffLatex(w.right)}`.replace('+ -', '- '),
    })
  }
  steps.push({
    text: rhsConst
      ? `Move the $${DYDX}$ term${leftY.length >= 2 ? 's' : ''} to the other side: the sign${leftY.length >= 2 ? 's' : ''} change${leftY.length >= 2 ? '' : 's'}.`
      : `Put everything without $${DYDX}$ on the left and the $${DYDX}$ terms on the right: every term that moves changes sign.`,
    math: `${polyLatex(w.N)} = ${bracket(w.D)}${DYDX}`,
  })
  steps.push({
    text: `Divide both sides by $${bracket(w.D)}$.`,
    math: `${divideLatex(w)} = ${DYDX}`,
  })
  const final = finalForm(w)
  if (final.step) steps.push(final.step)
  steps.push({ text: 'That is the derivative, in terms of $x$ and $y$.', math: `\\therefore ${DYDX} = ${final.latex}` })
  return { steps, final }
}

// ---------------------------------------------------------------------------
// Equation families
// ---------------------------------------------------------------------------

type EqFamily = 'powers' | 'powers-x' | 'powers-yy' | 'radical' | 'product-1' | 'product-x' | 'product-2'

const nz = (rng: Rng, lo: number, hi: number): number => rng.nonZeroInt(lo, hi)

/** Terms of the left side (the right side is a constant or an x-term), with integer or root powers. */
/** The first term's number is positive, as on the handouts; the others take either sign. */
const lead = (rng: Rng, hi: number): number => rng.int(1, hi)

function makeLeft(rng: Rng, fam: EqFamily, d: Difficulty = 2): { lhs: Poly2; rhsX: Mono | null } {
  switch (fam) {
    case 'powers':
      // a x^m + b y^n = k (x² + 4y² = 25, x³ + y³ = 9)
      return { lhs: [mono(lead(rng, 5), rng.int(2, 4)), mono(nz(rng, -4, 5), 0, rng.int(2, 4))], rhsX: null }
    case 'powers-x':
      // a x^m + b y^n = c x, or with a third x-term on the left
      return rng.bool(0.5)
        ? { lhs: [mono(lead(rng, 4), rng.int(2, 4)), mono(nz(rng, -4, 4), 0, rng.int(2, 3))], rhsX: mono(nz(rng, -6, 7), 1) }
        : { lhs: [mono(lead(rng, 4), rng.int(3, 4)), mono(nz(rng, -6, 6), 1), mono(nz(rng, -4, 4), 0, rng.int(2, 3))], rhsX: null }
    case 'powers-yy':
      // two y-terms: a x^m + b y^n + c y = k (factor out dy/dx)
      return { lhs: [mono(lead(rng, 4), rng.int(2, 4)), mono(nz(rng, -3, 3), 0, rng.int(2, 3)), mono(nz(rng, -6, 6), 0, 1)], rhsX: null }
    case 'radical': {
      // a x^p + b y^q = k with roots and reciprocals: d1 √x and √y (√x + √y = 5), d2 a root and a
      // reciprocal (his 3√x + 2/y = 4), d3 negative powers (4/x − 3/y², 2/√x + 1/y)
      const [xp, yq] =
        d === 1
          ? [F(1, 2), F(1, 2)]
          : d === 2
            ? rng.pick([
                [F(1, 2), F(-1)],
                [F(-1), F(1, 2)],
                [F(1, 2), F(-1)],
              ] as const)
            : rng.pick([
                [F(-1), F(-2)],
                [F(-1, 2), F(-1)],
                [F(-2), F(-1)],
                [F(-1), F(-1, 2)],
              ] as const)
      const cx = xp.equals(F(1, 2)) ? rng.pick([1, 2, 3, 4, 6]) : rng.pick([1, 2, 3, 4])
      const cy = yq.equals(F(1, 2)) ? rng.pick([1, 2, 3, 4]) : rng.pick([1, 2, 3, 4, 6])
      return { lhs: [mono(cx, xp), mono(cy * rng.sign(), 0, yq)], rhsX: null }
    }
    case 'product-1':
      // one product term and one y-term: a x y + b y^n = k (2xy − y³ = 1)
      return { lhs: [mono(lead(rng, 4), 1, 1), mono(nz(rng, -3, 3), 0, rng.int(2, 3))], rhsX: null }
    case 'product-x': {
      // a product, a y-term and an x-term on the right (5x³y² + 3y = 7x, y³ + 2x⁵y = 4x)
      const prod = rng.bool(0.5) ? mono(lead(rng, 3), rng.int(2, 3), 1) : mono(lead(rng, 3), 1, 2)
      return { lhs: [prod, mono(nz(rng, -4, 4), 0, rng.pick([1, 2, 3]))], rhsX: mono(nz(rng, -6, 7), 1) }
    }
    case 'product-2': {
      // two products (his x²y + xy² = 5; the test's x²y + y²x = c)
      const pairs: [number, number, number, number][] = [
        [2, 1, 1, 2],
        [2, 1, 1, 1],
        [3, 1, 1, 2],
        [1, 1, 1, 2],
        [2, 2, 1, 1],
        [1, 3, 2, 1],
      ]
      const [a1, b1, a2, b2] = rng.pick(pairs)
      return { lhs: [mono(lead(rng, 3), a1, b1), mono(nz(rng, -3, 3), a2, b2)], rhsX: null }
    }
  }
}

/** A point on the curve: the constant is chosen so that (a, b) satisfies the equation. */
function throughPoint(lhs: Poly2, rhsX: Mono | null, a: number, b: number): Eq | null {
  const l = exactPoly(lhs, a, b)
  if (!l) return null
  if (rhsX) {
    // keep the x-term on the right and put the constant needed on the left: lhs + k = rhsX
    const r = exactPoly([rhsX], a, b)
    if (!r) return null
    const k = r.sub(l)
    return { lhs: k.isZero() ? lhs : [...lhs, mono(k)], rhs: [rhsX] }
  }
  return { lhs, rhs: [mono(l)] }
}

/** His three board examples and the handouts' equations: never asked (also with both sides negated). */
const WORKSHEET_EQUATIONS: readonly Eq[] = [
  { lhs: [mono(1, 3), mono(1, 0, 3)], rhs: [mono(9)] }, // video Example 1
  { lhs: [mono(3, F(1, 2)), mono(2, 0, -1)], rhs: [mono(4)] }, // video Example 2
  { lhs: [mono(1, 2, 1), mono(1, 1, 2)], rhs: [mono(5)] }, // video Example 3
  { lhs: [mono(1, 2, 1), mono(1, 1, 2)], rhs: [mono(-5)] }, // Unit 2 test Q3
  { lhs: [mono(1, 2), mono(4, 0, 2)], rhs: [mono(25)] }, // Day 2 Ex 1
  { lhs: [mono(1, F(1, 2)), mono(1, 0, F(1, 2))], rhs: [mono(5)] }, // Day 2 Ex 2, test Q4
  { lhs: [mono(2, 1, 1), mono(-1, 0, 3)], rhs: [mono(1)] }, // Day 2 Ex 3
  { lhs: [mono(5, 3, 2), mono(3, 0, 1)], rhs: [mono(7, 1)] }, // Day 2 Ex 4
  { lhs: [mono(1, 0, 3), mono(2, 5, 1)], rhs: [mono(4, 1)] }, // Set 3 Q3
  { lhs: [mono(1, 2), mono(1, 0, 2)], rhs: [mono(4)] }, // test Q5
  { lhs: [mono(9, 2), mono(1, 0, 2)], rhs: [mono(9)] }, // Set 1 Q5
]
const polyEq = (p: Poly2, q: Poly2): boolean => {
  const a = tidy2(p)
  const b = tidy2(q)
  return a.length === b.length && a.every((m) => b.some((n) => n.a.equals(m.a) && n.b.equals(m.b) && n.c.equals(m.c)))
}
/** The same curve written the same way: compare lhs − rhs up to a factor of ±1. */
export const isWorksheetEquation = (e: Eq): boolean => {
  const d = tidy2([...e.lhs, ...neg2(e.rhs)])
  return WORKSHEET_EQUATIONS.some((w) => {
    const wd = tidy2([...w.lhs, ...neg2(w.rhs)])
    return polyEq(d, wd) || polyEq(d, neg2(wd))
  })
}

/** Small integer points; roots need perfect squares, reciprocals need a nonzero value. */
function pickPoint(rng: Rng, lhs: Poly2): [number, number] {
  const needSq = (v: 'a' | 'b') => lhs.some((m) => m[v].den === 2)
  const xs = needSq('a') ? [1, 4, 9, 1, 4] : [1, 2, -1, -2, 1, 2, 3]
  const ys = needSq('b') ? [1, 4, 9, 1, 4] : [1, 2, -1, -2, 1, 2, 3]
  return [rng.pick(xs), rng.pick(ys)]
}

/** Every number in the work stays small, and the curve has a finite, nonzero slope somewhere nice. */
function niceWork(w: Work): boolean {
  if (isWorksheetEquation(w.eq) || w.D.length === 0 || w.N.length === 0) return false
  const all = [...w.eq.lhs, ...w.eq.rhs, ...w.N, ...w.D]
  return all.every((m) => Math.abs(m.c.num) <= 60 && m.c.den <= 8)
}

interface Case {
  w: Work
  a: number
  b: number
}

function makeCase(rng: Rng, fam: EqFamily, d: Difficulty = 2): Case | null {
  const { lhs, rhsX } = makeLeft(rng, fam, d)
  const [a, b] = pickPoint(rng, lhs)
  const eq = throughPoint(lhs, rhsX, a, b)
  if (!eq) return null
  const w = work(eq)
  if (!niceWork(w)) return null
  // the constant must be a whole number (like the handouts' 9, 25, 5) and nonzero
  const k = [...eq.lhs, ...eq.rhs].find(isConst)
  if (k && (k.c.den !== 1 || k.c.isZero())) return null
  if (!k && !rhsX) return null
  return { w, a, b }
}

const FALLBACK: Record<EqFamily, () => Case> = {
  powers: () => ({ w: work({ lhs: [mono(2, 2), mono(1, 0, 3)], rhs: [mono(10)] }), a: 1, b: 2 }),
  'powers-x': () => ({ w: work({ lhs: [mono(1, 3), mono(2, 0, 2), mono(-13)], rhs: [mono(3, 1)] }), a: 2, b: 2 }),
  'powers-yy': () => ({ w: work({ lhs: [mono(1, 2), mono(1, 0, 2), mono(3, 0, 1)], rhs: [mono(11)] }), a: 2, b: 1 }),
  radical: () => ({ w: work({ lhs: [mono(2, F(1, 2)), mono(4, 0, -1)], rhs: [mono(8)] }), a: 4, b: 1 }),
  'product-1': () => ({ w: work({ lhs: [mono(3, 1, 1), mono(1, 0, 2)], rhs: [mono(10)] }), a: 2, b: 2 }),
  'product-x': () => ({ w: work({ lhs: [mono(2, 2, 1), mono(1, 0, 2), mono(-4)], rhs: [mono(5, 1)] }), a: 1, b: 2 }),
  'product-2': () => ({ w: work({ lhs: [mono(2, 2, 1), mono(1, 1, 2)], rhs: [mono(8)] }), a: 1, b: 2 }),
}

// ---------------------------------------------------------------------------
// Misconceptions for dy/dx
// ---------------------------------------------------------------------------

type DyMistake = 'sign-not-changed' | 'flipped-fraction' | 'constant-not-zero' | 'product-rule-missed' | 'power-slip'

const DY_LABELS: Record<DyMistake, string> = {
  'sign-not-changed': "Didn't change the sign when moving a term",
  'flipped-fraction': 'Divided the wrong way',
  'constant-not-zero': "The constant's derivative isn't $0$",
  'product-rule-missed': 'Product rule not used on a product of $x$ and $y$',
  'power-slip': 'Added 1 to the power instead of subtracting',
}

type Val = (x: number, y: number) => number
interface Wrong {
  latex: string
  val: Val
}

const fracLatex = (n: Poly2, d: Poly2): string => (n.length === 1 && d.length === 1 ? fractionMono({ c: (n[0] as Mono).c.div((d[0] as Mono).c), a: (n[0] as Mono).a.sub((d[0] as Mono).a), b: (n[0] as Mono).b.sub((d[0] as Mono).b) }) : `\\frac{${polyLatex(n)}}{${polyLatex(d)}}`)
const ratio = (n: Poly2, d: Poly2): Wrong => ({ latex: fracLatex(n, d), val: (x, y) => evalPoly(n, x, y) / evalPoly(d, x, y) })

/** The wrong dy/dx each mistake gives on this equation (null when it can't happen). */
function dyWrongs(w: Work): Record<DyMistake, Wrong | null> {
  const { eq } = w
  const k = eq.rhs.find(isConst)
  const prods = eq.lhs.filter((m) => hasX(m) && hasY(m))
  // the product as (d/dx of the x part)(d/dx of the y part): only a dy/dx term, no y^b term
  const missed = (): Wrong | null => {
    if (prods.length === 0) return null
    const lhs = eq.lhs.map((m) => {
      if (!(hasX(m) && hasY(m))) return diffMono(m)
      return { X: [], Y: [{ c: m.c.mul(m.a).mul(m.b), a: m.a.sub(1), b: m.b.sub(1) }] } as Diff
    })
    const X = tidy2([...lhs.flatMap((d) => d.X), ...neg2(w.right.X)])
    const Y = tidy2(lhs.flatMap((d) => d.Y))
    if (Y.length === 0) return null
    // nothing left without dy/dx: the student gets dy/dx = 0
    return X.length === 0 ? { latex: '0', val: () => 0 } : ratio(X, neg2(Y))
  }
  // a power that went up by 1 on the y-term (or a negative power: -1 -> 0)
  const slip = (): Wrong | null => {
    const yt = eq.lhs.find((m) => hasY(m) && !hasX(m) && !m.b.isInteger())
    const neg = eq.lhs.find((m) => hasY(m) && !hasX(m) && m.b.sign() < 0)
    const t = yt ?? neg
    if (!t) return null
    const D = neg2(tidy2(eq.lhs.flatMap((m) => (m === t ? [{ c: m.c.mul(m.b), a: F(0), b: m.b.add(1) }] : diffMono(m).Y))))
    return D.length === 0 ? null : ratio(w.N, D)
  }
  return {
    'sign-not-changed': ratio(w.N, neg2(w.D)),
    'flipped-fraction': ratio(w.D, w.N),
    // d(k)/dx written as k: X + Y dy/dx = k
    'constant-not-zero': k ? ratio(tidy2([...w.N, ...neg2([k])]), w.D) : null,
    'product-rule-missed': missed(),
    'power-slip': slip(),
  }
}

function dyInfo(id: DyMistake, w: Work): MisconceptionInfo {
  const label = DY_LABELS[id]
  const right = finalForm(w).latex
  switch (id) {
    case 'sign-not-changed':
      return { label, explanation: `When a term moves to the other side its sign changes: $${polyLatex(w.N)} = ${bracket(w.D)}${DYDX}$. So $${DYDX} = ${right}$.` }
    case 'flipped-fraction':
      return { label, explanation: `Divide both sides by what multiplies $${DYDX}$: $${divideLatex(w)} = ${DYDX}$. The bracket goes on the bottom.` }
    case 'constant-not-zero': {
      const k = [...w.eq.rhs, ...w.eq.lhs].find(isConst)
      return {
        label,
        explanation: k ? `$\\frac{d(${k.c.toLatex()})}{dx} = 0$: the derivative of a constant is $0$ with respect to any variable.` : 'The derivative of a constant is $0$ with respect to any variable.',
      }
    }
    case 'product-rule-missed':
      return {
        label,
        explanation: 'A term like $x^{2}y$ is a product of $x$ and $y$, so it needs the product rule: $\\frac{d(x^{2})}{dx}\\cdot y + x^{2}\\cdot\\frac{d(y)}{dx}$. You can\'t just differentiate each part and multiply.',
      }
    case 'power-slip':
      return { label, explanation: 'The power always goes down by 1, also when it is negative or a fraction: $y^{-1}$ goes to $-y^{-2}$ and $y^{\\frac{1}{2}}$ to $\\frac{1}{2}y^{-\\frac{1}{2}}$.' }
  }
}

const PTS: [number, number][] = [
  [0.71, 1.37],
  [1.29, 0.83],
  [1.93, 2.41],
  [2.57, 1.12],
  [0.94, 2.83],
  [2.2, 0.66],
]
const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b))
const sameVal = (f: Val, g: Val): boolean => PTS.every(([x, y]) => close(f(x, y), g(x, y)))
function allDifferent(correct: Val, wrong: readonly (Val | null)[]): boolean {
  const list = wrong.filter((v): v is Val => v !== null)
  return list.every((v, i) => !sameVal(v, correct) && list.slice(0, i).every((o) => !sameVal(o, v)))
}

const SAMPLE: [number, number] = [0.5, 3]
const dyAns = (latex: string): ExpressionAnswer => expressionAnswer(latex, { vars: ['x', 'y'], sampleRange: SAMPLE, prefixLatex: `${DYDX} =` })

function dyMisconceptions(w: Work, ids: readonly DyMistake[]): Misconception[] {
  const wrong = dyWrongs(w)
  return ids.flatMap((id) => {
    const v = wrong[id]
    return v ? [misconception(id, dyInfo(id, w), dyAns(v.latex))] : []
  })
}

const dyVal = (w: Work): Val => (x, y) => valN(w, x, y) / valD(w, x, y)
function dyOk(w: Work, ids: readonly DyMistake[], target: string | undefined): boolean {
  const wrong = dyWrongs(w)
  if (!allDifferent(dyVal(w), ids.map((id) => wrong[id]?.val ?? null))) return false
  return !target || !(ids as readonly string[]).includes(target) || wrong[target as DyMistake] !== null
}

const rewriteNeeded = (eq: Eq): boolean => [...eq.lhs, ...eq.rhs].some((m) => !m.a.isInteger() || !m.b.isInteger() || m.a.sign() < 0 || m.b.sign() < 0)

const meta = (w: Work, extra: Record<string, string | number> = {}): Record<string, string | number> => ({
  vars: 'x,y',
  lhs: symPoly(w.eq.lhs),
  rhs: symPoly(w.eq.rhs),
  dydx: `(${symPoly(w.N)})/(${symPoly(w.D)})`,
  ...extra,
})

// ---------------------------------------------------------------------------
// Skill 1: dy/dx for sums of powers (his Example 1)
// ---------------------------------------------------------------------------

const POWERS_ID = `${P}sum-of-powers`
const POWERS_MISTAKES: DyMistake[] = ['sign-not-changed', 'flipped-fraction', 'constant-not-zero']

function powersFamily(rng: Rng, d: Difficulty, target: string | undefined): EqFamily {
  if (target === 'constant-not-zero') return d === 3 ? 'powers-yy' : 'powers'
  if (d === 1) return 'powers'
  if (d === 2) return rng.pick(['powers-x', 'powers'] as const)
  return 'powers-yy'
}

function dyProblem(id: string, rng: Rng, opts: GenerateOptions, pick: () => EqFamily, ids: readonly DyMistake[], o: { est: number; marks: number; t: number; label: string; leibnizStem?: boolean }): Problem {
  const target = opts.targetMisconception
  const d = difficultyOf(opts)
  let fam = pick()
  const c = generateUntil(
    () => {
      fam = pick()
      return makeCase(rng, fam, d)
    },
    (s): s is Case => s !== null && dyOk(s.w, ids, target),
    { attempts: 300, fallback: () => FALLBACK[fam]() },
  ) as Case
  const { steps, final } = solveSteps(c.w, rewriteNeeded(c.w.eq))
  // the handouts' wordings: "Determine dy/dx for …", "Find dy/dx", "Use Leibniz notation"
  const stem = o.leibnizStem ? `Determine $${DYDX}$ for $${eqLatex(c.w.eq)}$. Use Leibniz notation as in the video.` : rng.bool(0.5) ? `Determine $${DYDX}$ for $${eqLatex(c.w.eq)}$.` : `$${eqLatex(c.w.eq)}$. Find $${DYDX}$.`
  return makeProblem(id, opts, {
    stem,
    parts: [{ id: 'a', prompt: `Find $${DYDX}$ in terms of $x$ and $y$.`, answer: dyAns(final.latex), misconceptions: dyMisconceptions(c.w, ids), steps }],
    hint: `Apply $\\frac{d}{dx}$ to every term. Every $y$-term gets $\\frac{d(\\cdot)}{dy}\\cdot\\frac{dy}{dx}$. Then move the $\\frac{dy}{dx}$ terms to one side and divide.`,
    video: video(target === 'sign-not-changed' ? T.move : target === 'constant-not-zero' ? T.constant : o.t, target === 'sign-not-changed' ? 'Move the dy/dx term across' : o.label),
    estSeconds: o.est,
    category: 'KU',
    marks: o.marks,
    meta: meta(c.w, { answer: final.sympy, part_a: final.sympy }),
  })
}

function generatePowers(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return dyProblem(POWERS_ID, rng, opts, () => powersFamily(rng, d, opts.targetMisconception), POWERS_MISTAKES, {
    est: d === 1 ? 90 : d === 2 ? 115 : 140,
    marks: d === 1 ? 3 : 4,
    t: T.example1,
    label: 'Example 1: d/dx of every term',
    leibnizStem: d === 3,
  })
}

const sumOfPowers: Skill = {
  id: POWERS_ID,
  title: 'dy/dx for sums of powers',
  description: 'Apply d/dx to every term, d(yⁿ)/dy · dy/dx for the y-terms, then solve for dy/dx.',
  lessonId: LESSON_ID,
  misconceptionIds: [...POWERS_MISTAKES],
  generate: generatePowers,
}

// ---------------------------------------------------------------------------
// Skill 2: roots and fractions (his Example 2)
// ---------------------------------------------------------------------------

const RADICAL_ID = `${P}roots-and-fractions`
const RADICAL_MISTAKES: DyMistake[] = ['sign-not-changed', 'flipped-fraction', 'constant-not-zero', 'power-slip']

function generateRadical(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return dyProblem(RADICAL_ID, rng, opts, () => 'radical', RADICAL_MISTAKES, {
    est: d === 1 ? 120 : d === 2 ? 135 : 150,
    marks: 4,
    t: T.rewrite,
    label: 'Example 2: rewrite as powers, then d/dx',
    leibnizStem: d === 3,
  })
}

const rootsAndFractions: Skill = {
  id: RADICAL_ID,
  title: 'dy/dx with roots and fractions',
  description: 'Rewrite √ and 1/y as powers, differentiate implicitly, and switch negative powers to positive ones.',
  lessonId: LESSON_ID,
  misconceptionIds: [...RADICAL_MISTAKES],
  generate: generateRadical,
}

// ---------------------------------------------------------------------------
// Skill 3: products of x and y (his Example 3)
// ---------------------------------------------------------------------------

const PRODUCT_ID = `${P}products`
const PRODUCT_MISTAKES: DyMistake[] = ['sign-not-changed', 'flipped-fraction', 'product-rule-missed']

function productFamily(d: Difficulty): EqFamily {
  if (d === 1) return 'product-1'
  if (d === 2) return 'product-x'
  return 'product-2'
}

function generateProduct(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return dyProblem(PRODUCT_ID, rng, opts, () => productFamily(d), PRODUCT_MISTAKES, {
    est: d === 1 ? 150 : d === 2 ? 180 : 210,
    marks: 4,
    t: T.product,
    label: 'Example 3: the product rule on x and y',
    leibnizStem: d === 3,
  })
}

const products: Skill = {
  id: PRODUCT_ID,
  title: 'dy/dx with products of x and y',
  description: 'Use the product rule in Leibniz form on terms like x²y, factor out dy/dx and solve.',
  lessonId: LESSON_ID,
  misconceptionIds: [...PRODUCT_MISTAKES],
  generate: generateProduct,
}

// ---------------------------------------------------------------------------
// Skill 4: the slope at a point (his Example 2, dy/dx at (1, 2))
// ---------------------------------------------------------------------------

const SLOPE_ID = `${P}slope-at-point`
type SlopeMistake = 'sign-not-changed' | 'flipped-fraction' | 'swapped-point' | 'constant-not-zero'
const SLOPE_MISTAKES: SlopeMistake[] = ['sign-not-changed', 'flipped-fraction', 'swapped-point', 'constant-not-zero']

const SLOPE_LABELS: Record<SlopeMistake, string> = {
  'sign-not-changed': "Didn't change the sign when moving a term",
  'flipped-fraction': 'Divided the wrong way',
  'swapped-point': 'Swapped the $x$ and $y$ of the point',
  'constant-not-zero': "The constant's derivative isn't $0$",
}

function slopeFamily(rng: Rng, d: Difficulty): EqFamily {
  if (d === 1) return 'powers'
  if (d === 2) return 'radical'
  return rng.pick(['product-1', 'product-2', 'product-x'] as const)
}

interface SlopeCase extends Case {
  m: Fraction
  values: Record<SlopeMistake, Fraction | null>
}

function exactSlope(w: Work, x: number, y: number): Fraction | null {
  const n = exactPoly(w.N, x, y)
  const d = exactPoly(w.D, x, y)
  return n && d && !d.isZero() ? n.div(d) : null
}

function slopeCase(rng: Rng, fam: EqFamily, d: Difficulty = 2): SlopeCase | null {
  const c = makeCase(rng, fam, d)
  if (!c) return null
  const m = exactSlope(c.w, c.a, c.b)
  if (!m || m.isZero() || m.den > 12 || Math.abs(m.num) > 30) return null
  const k = c.w.eq.rhs.find(isConst)
  const swapped = c.a !== c.b ? exactSlope(c.w, c.b, c.a) : null
  const constWrong = k ? (() => {
    const n = exactPoly(tidy2([...c.w.N, ...neg2([k])]), c.a, c.b)
    const dd = exactPoly(c.w.D, c.a, c.b)
    return n && dd && !dd.isZero() ? n.div(dd) : null
  })() : null
  return {
    ...c,
    m,
    values: {
      'sign-not-changed': m.neg(),
      'flipped-fraction': m.inv(),
      'swapped-point': swapped,
      'constant-not-zero': constWrong,
    },
  }
}

function slopeOk(s: SlopeCase | null, target: string | undefined): s is SlopeCase {
  if (!s) return false
  const vals = [s.m, ...SLOPE_MISTAKES.map((id) => s.values[id])].filter((v): v is Fraction => v !== null)
  if (!vals.every((v, i) => vals.slice(0, i).every((o) => !o.equals(v)))) return false
  if (target && (SLOPE_MISTAKES as string[]).includes(target) && s.values[target as SlopeMistake] === null) return false
  // part (a) also lists the dy/dx misconceptions
  return dyOk(s.w, POWERS_MISTAKES, undefined)
}

const SLOPE_FALLBACK = (): SlopeCase => {
  const w = work({ lhs: [mono(2, 2), mono(1, 0, 3)], rhs: [mono(10)] })
  return { w, a: 1, b: 2, m: F(-1, 3), values: { 'sign-not-changed': F(1, 3), 'flipped-fraction': F(-3), 'swapped-point': F(-4, 3), 'constant-not-zero': F(2, 3) } }
}

function slopeInfo(id: SlopeMistake, s: SlopeCase): MisconceptionInfo {
  switch (id) {
    case 'sign-not-changed':
      return { label: SLOPE_LABELS[id], explanation: `When the $${DYDX}$ term moves to the other side its sign changes. Redo $${DYDX}$, then substitute: the slope is $${num(s.m)}$.` }
    case 'flipped-fraction':
      return { label: SLOPE_LABELS[id], explanation: `Divide by what multiplies $${DYDX}$: $${DYDX} = ${divideLatex(s.w)}$. At the point that is $${num(s.m)}$.` }
    case 'swapped-point':
      return { label: SLOPE_LABELS[id], explanation: `The point $(${s.a}, ${s.b})$ means $x = ${s.a}$ and $y = ${s.b}$. Substitute each into its own letter.` }
    case 'constant-not-zero':
      return { label: SLOPE_LABELS[id], explanation: 'The derivative of a constant is $0$, so the right side becomes $0$ before you solve for $\\frac{dy}{dx}$.' }
  }
}

function generateSlope(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const s = generateUntil(
    () => slopeCase(rng, slopeFamily(rng, d), d),
    (c): c is SlopeCase => slopeOk(c, target),
    { attempts: 400, fallback: SLOPE_FALLBACK },
  ) as SlopeCase
  const { steps, final } = solveSteps(s.w, rewriteNeeded(s.w.eq))
  const at = `(${s.a}, ${s.b})`
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Find the slope of the tangent at $${at}$.`,
    answer: numericAnswer(s.m),
    misconceptions: SLOPE_MISTAKES.flatMap((id) => {
      const v = s.values[id]
      return v ? [misconception(id, slopeInfo(id, s), numericAnswer(v))] : []
    }),
    steps: [
      { text: `Now that we have $${DYDX}$, plug in the point: $x = ${s.a}$ and $y = ${s.b}$.`, math: `${DYDX} = ${substituteFinal(final, s.a, s.b)} = ${num(s.m)}` },
      { text: 'That is the slope of the tangent there.', math: `\\therefore m = ${num(s.m)}` },
    ],
  }
  return makeProblem(SLOPE_ID, opts, {
    // Day 2 Ex 3's wording: "Find the slope of the tangent to … at …"
    stem: `Find the slope of the tangent to $${eqLatex(s.w.eq)}$ at the point $${at}$.`,
    parts: [
      { id: 'a', prompt: `First find $${DYDX}$ in terms of $x$ and $y$.`, answer: dyAns(final.latex), misconceptions: dyMisconceptions(s.w, POWERS_MISTAKES), steps },
      partB,
    ],
    hint: `Find $${DYDX}$ first, in terms of $x$ and $y$, then substitute the point.`,
    video: video(T.slope, 'Plug in the point after finding dy/dx'),
    estSeconds: d === 1 ? 130 : d === 2 ? 160 : 200,
    category: 'APP',
    marks: 4,
    meta: meta(s.w, { a: s.a, b: s.b, part_a: final.sympy, slope: s.m.toString(), part_b: s.m.toString(), answer: s.m.toString() }),
  })
}

const slopeAtPoint: Skill = {
  id: SLOPE_ID,
  title: 'The slope at a point',
  description: 'Find dy/dx implicitly, then substitute the point to get the slope of the tangent.',
  lessonId: LESSON_ID,
  misconceptionIds: [...new Set([...POWERS_MISTAKES, ...SLOPE_MISTAKES])],
  generate: generateSlope,
}

// ---------------------------------------------------------------------------
// Skill 5: the tangent line in standard form (his Example 2)
// ---------------------------------------------------------------------------

const TANGENT_ID = `${P}tangent-line`
type LineMistake = 'sign-not-changed' | 'flipped-fraction' | 'swapped-point' | 'point-sign-slip'
const LINE_MISTAKES: LineMistake[] = ['sign-not-changed', 'flipped-fraction', 'swapped-point', 'point-sign-slip']

/** y = m x + k through (a, b). */
const lineThrough = (m: Fraction, a: number, b: number): { m: Fraction; k: Fraction } => ({ m, k: F(b).sub(m.mul(a)) })
const lineLatex = (l: { m: Fraction; k: Fraction }): string => joinTerms([l.m.equals(1) ? 'x' : l.m.equals(-1) ? '-x' : `${l.m.toLatex()}x`, l.k.toLatex()])

/** A term c·v as written: "" for 0, "x" for 1, "-x" for -1, "3x" otherwise. */
const coefTerm = (c: number, v: string): string => (c === 0 ? '' : c === 1 ? v : c === -1 ? `-${v}` : `${c}${v}`)

/** Ax + By + C = 0 in lowest terms with A > 0 (class convention), as numbers and LaTeX. */
function standardTerms(A0: number, B0: number, C0: number): { A: number; B: number; C: number; latex: string } {
  let A = A0
  let B = B0
  let C = C0
  if (A < 0) {
    A = -A
    B = -B
    C = -C
  }
  const g = gcd(gcd(A, B), C) || 1
  A /= g
  B /= g
  C /= g
  return { A, B, C, latex: `${joinTerms([coefTerm(A, 'x'), coefTerm(B, 'y'), C === 0 ? '' : String(C)])} = 0` }
}

/** y = (p/q)x + r/s in standard form: multiply by qs, ps·x − qs·y + qr = 0. */
const lineStandardLatex = (l: { m: Fraction; k: Fraction }): string => standardTerms(l.m.num * l.k.den, -l.m.den * l.k.den, l.m.den * l.k.num).latex

/** Standard form from m = (y - b)/(x - a): p(x - a) = q(y - b) → Ax + By + C = 0 with A > 0. */
function standardForm(m: Fraction, a: number, b: number): { A: number; B: number; C: number; latex: string; cross: string; expanded: string } {
  const p = m.num
  const q = m.den
  // p(x - a) = q(y - b)  →  px - pa - qy + qb = 0
  const { A, B, C, latex } = standardTerms(p, -q, q * b - p * a)
  const xa = a === 0 ? 'x' : `(${joinTerms(['x', String(-a)])})`
  const yb = b === 0 ? 'y' : joinTerms(['y', String(-b)])
  const cross = `${p === 1 ? '' : p === -1 ? '-' : p}${xa} = ${q === 1 ? yb : `${q}${b === 0 ? yb : `(${yb})`}`}`
  const expanded = `${joinTerms([coefTerm(p, 'x'), String(-p * a)])} = ${joinTerms([coefTerm(q, 'y'), String(-q * b)])}`
  return { A, B, C, latex, cross, expanded }
}

interface LineCase extends SlopeCase {
  lines: Record<LineMistake, { m: Fraction; k: Fraction } | null>
}

function lineCase(rng: Rng, fam: EqFamily, d: Difficulty = 2): LineCase | null {
  const s = slopeCase(rng, fam, d)
  if (!s) return null
  return {
    ...s,
    lines: {
      'sign-not-changed': lineThrough(s.m.neg(), s.a, s.b),
      'flipped-fraction': lineThrough(s.m.inv(), s.a, s.b),
      'swapped-point': s.a !== s.b ? lineThrough(s.m, s.b, s.a) : null,
      // y - b = m(x + a): the sign of the x-coordinate slipped
      'point-sign-slip': s.a !== 0 ? lineThrough(s.m, -s.a, s.b) : null,
    },
  }
}

const sameLine = (l: { m: Fraction; k: Fraction }, o: { m: Fraction; k: Fraction }) => l.m.equals(o.m) && l.k.equals(o.k)

function lineOk(c: LineCase | null, target: string | undefined): c is LineCase {
  if (!c) return false
  const right = lineThrough(c.m, c.a, c.b)
  const list = LINE_MISTAKES.map((id) => c.lines[id]).filter((l): l is { m: Fraction; k: Fraction } => l !== null)
  if (!list.every((l, i) => !sameLine(l, right) && list.slice(0, i).every((o) => !sameLine(o, l)))) return false
  if (target && (LINE_MISTAKES as string[]).includes(target) && c.lines[target as LineMistake] === null) return false
  const slopeVals = [c.m, c.values['sign-not-changed'], c.values['flipped-fraction']].filter((v): v is Fraction => v !== null)
  return slopeVals.every((v, i) => slopeVals.slice(0, i).every((o) => !o.equals(v)))
}

const LINE_LABELS: Record<LineMistake, string> = {
  'sign-not-changed': 'Used the slope with the wrong sign',
  'flipped-fraction': 'Used the reciprocal of the slope',
  'swapped-point': 'Swapped the $x$ and $y$ of the point',
  'point-sign-slip': 'Sign slip with the point in the slope formula',
}

function lineInfo(id: LineMistake, c: LineCase): MisconceptionInfo {
  switch (id) {
    case 'sign-not-changed':
      return { label: LINE_LABELS[id], explanation: `The slope at $(${c.a}, ${c.b})$ is $m = ${num(c.m)}$. Check the sign when the $${DYDX}$ term moved across.` }
    case 'flipped-fraction':
      return { label: LINE_LABELS[id], explanation: `$${DYDX} = ${divideLatex(c.w)}$: the bracket that multiplies $${DYDX}$ goes on the bottom. The slope is $${num(c.m)}$.` }
    case 'swapped-point':
      return { label: LINE_LABELS[id], explanation: `The line goes through $(${c.a}, ${c.b})$: $x_{1} = ${c.a}$ and $y_{1} = ${c.b}$.` }
    case 'point-sign-slip':
      return { label: LINE_LABELS[id], explanation: `In $m = \\frac{y - y_{1}}{x - x_{1}}$ you subtract the coordinates: $\\frac{y${c.b < 0 ? ` + ${-c.b}` : ` - ${c.b}`}}{x${c.a < 0 ? ` + ${-c.a}` : ` - ${c.a}`}}$.` }
  }
}

function generateTangent(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const c = generateUntil(
    () => lineCase(rng, slopeFamily(rng, d), d),
    (s): s is LineCase => lineOk(s, target),
    {
      attempts: 400,
      fallback: () => {
        const s = SLOPE_FALLBACK()
        return { ...s, lines: { 'sign-not-changed': lineThrough(s.m.neg(), s.a, s.b), 'flipped-fraction': lineThrough(s.m.inv(), s.a, s.b), 'swapped-point': lineThrough(s.m, s.b, s.a), 'point-sign-slip': lineThrough(s.m, -s.a, s.b) } }
      },
    },
  ) as LineCase
  const { steps, final } = solveSteps(c.w, rewriteNeeded(c.w.eq))
  const at = `(${c.a}, ${c.b})`
  const sf = standardForm(c.m, c.a, c.b)
  const right = lineThrough(c.m, c.a, c.b)
  // The part asks for standard form, so the box has no "y =" label and the answer is shown as Ax + By + C = 0.
  // The checker compares with the slope form (y, the dependent variable, is solved for), so every
  // equivalent line is accepted: 6x + y - 15 = 0, -12x - 2y + 30 = 0, y = -6x + 15.
  const lineAns = (l: { m: Fraction; k: Fraction }) => expressionAnswer(lineLatex(l), { displayLatex: lineStandardLatex(l) })
  const slopeSteps: SolutionStep[] = [
    ...steps.slice(0, -1),
    { text: `Now plug in the point: $x = ${c.a}$, $y = ${c.b}$.`, math: `${DYDX} = ${substituteFinal(final, c.a, c.b)} = ${num(c.m)}` },
    { text: 'That is the slope of the tangent.', math: `\\therefore m = ${num(c.m)}` },
  ]
  const partA: ProblemPart = {
    id: 'a',
    prompt: `Find the slope of the tangent at $${at}$.`,
    answer: numericAnswer(c.m),
    misconceptions: (['sign-not-changed', 'flipped-fraction'] as const).map((id) => misconception(id, slopeInfo(id, c), numericAnswer(c.values[id] as Fraction))),
    steps: slopeSteps,
  }
  const yb = c.b < 0 ? `y + ${-c.b}` : `y - ${c.b}`
  const xa = c.a < 0 ? `x + ${-c.a}` : `x - ${c.a}`
  const partB: ProblemPart = {
    id: 'b',
    prompt: 'Find the equation of the tangent. Write it in standard form, $Ax + By + C = 0$.',
    answer: lineAns(right),
    misconceptions: LINE_MISTAKES.flatMap((id) => {
      const l = c.lines[id]
      return l ? [misconception(id, lineInfo(id, c), lineAns(l))] : []
    }),
    steps: [
      { text: `Now we have $m$ and a point. Use the slope formula $m = \\frac{y_{2} - y_{1}}{x_{2} - x_{1}}$ with $(x_{1}, y_{1}) = ${at}$ and any point $(x, y)$ on the line.`, math: `${num(c.m)} = \\frac{${yb}}{${xa}}` },
      { text: 'Cross-multiply.', math: sf.cross },
      { text: 'Expand both sides.', math: sf.expanded },
      { text: 'Move everything to one side: standard form, with a positive $x$-term (class convention).', math: sf.latex },
      { text: `That is the tangent at $${at}$.`, math: `\\therefore ${sf.latex}` },
    ],
  }
  return makeProblem(TANGENT_ID, opts, {
    stem: `Find the equation of the tangent to $${eqLatex(c.w.eq)}$ at $${at}$.`,
    parts: [partA, partB],
    hint: `Find $${DYDX}$, plug in the point for the slope $m$, then use $m = \\frac{y - y_{1}}{x - x_{1}}$ and cross-multiply.`,
    video: video(target && (LINE_MISTAKES as string[]).includes(target) && target !== 'sign-not-changed' && target !== 'flipped-fraction' ? T.tangent : T.example2, 'Example 2: the slope, then the tangent line'),
    estSeconds: d === 1 ? 175 : d === 2 ? 200 : 235,
    category: 'APP',
    marks: 5,
    meta: meta(c.w, { a: c.a, b: c.b, dydx_final: final.sympy, slope: c.m.toString(), part_a: c.m.toString(), line: `${right.m.toString()}*x + ${right.k.toString()}`, part_b: `(${right.m.num}/${right.m.den})*x + (${right.k.num}/${right.k.den})`, A: sf.A, B: sf.B, C: sf.C }),
  })
}

const tangentLine: Skill = {
  id: TANGENT_ID,
  title: 'The tangent line',
  description: 'Find the slope at the point, then the tangent with the slope formula, in standard form.',
  lessonId: LESSON_ID,
  misconceptionIds: [...new Set<string>(['sign-not-changed', 'flipped-fraction', ...LINE_MISTAKES])],
  generate: generateTangent,
}

// ---------------------------------------------------------------------------
// Skill 6: the Leibniz layout (Communication)
// ---------------------------------------------------------------------------

const LAYOUT_ID = `${P}leibniz-layout`
type LayoutMistake = 'missing-dy-dx' | 'dy-dx-on-x-term' | 'right-side-not-differentiated' | 'product-of-derivatives' | 'constant-not-zero'
const LAYOUT_MISTAKES: LayoutMistake[] = ['missing-dy-dx', 'dy-dx-on-x-term', 'right-side-not-differentiated', 'product-of-derivatives', 'constant-not-zero']

const LAYOUT_INFO: Record<LayoutMistake, MisconceptionInfo> = {
  'missing-dy-dx': {
    label: 'A $y$-term is missing its $\\frac{dy}{dx}$',
    explanation: 'We are differentiating with respect to $x$, not $y$, so every $y$-term gets $\\frac{d(\\cdot)}{dy}\\cdot\\frac{dy}{dx}$.',
  },
  'dy-dx-on-x-term': { label: 'An $x$-term was given a $\\frac{dy}{dx}$', explanation: 'An $x$-term is differentiated with respect to $x$ itself: it is just the power rule, with no $\\frac{dy}{dx}$.' },
  'right-side-not-differentiated': { label: 'The right side was not differentiated', explanation: 'Apply $\\frac{d}{dx}$ to every term on both sides, including the constant: $\\frac{d(k)}{dx}$.' },
  'product-of-derivatives': {
    label: 'A product needs the product rule',
    explanation: 'For a product of $x$ and $y$, write the derivative of the first times the second, plus the first times the derivative of the second.',
  },
  'constant-not-zero': { label: "The constant's derivative isn't $0$", explanation: 'The derivative of a constant is $0$ with respect to any variable.' },
}

function generateLayout(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  // d1 a sum of powers, d2 roots and fractions, d3 a product (and whenever the product slip is targeted)
  // (the x-term slip needs a pure x-term, which the product family doesn't have)
  const fam: EqFamily =
    target === 'dy-dx-on-x-term' ? (d === 1 ? 'powers' : 'radical') : target === 'product-of-derivatives' || d === 3 ? 'product-1' : d === 1 ? 'powers' : 'radical'
  const c = generateUntil(
    () => makeCase(rng, fam, d),
    (s): s is Case => s !== null,
    { attempts: 200, fallback: () => FALLBACK[fam]() },
  ) as Case
  const eq = c.w.eq
  const k = eq.rhs.find(isConst) as Mono
  const xTerm = eq.lhs.find((m) => hasX(m) && !hasY(m))
  const yTerm = eq.lhs.find((m) => hasY(m) && !hasX(m)) as Mono
  const prod = eq.lhs.find((m) => hasX(m) && hasY(m))
  const right = `${sideTerms(eq.lhs, chainTerm)} = 0`
  const lineWith = (f: (m: Mono) => string, rhs = '0') => `${sideTerms(eq.lhs, f)} = ${rhs}`
  // part (a): which line applies d/dx correctly
  const noDy = lineWith((m) => (m === yTerm ? `${coefLead(m.c)}\\frac{d(${baseLatex(m)})}{dy}` : chainTerm(m)))
  const onX = lineWith((m) => (m === xTerm ? `${chainTerm(m)}\\cdot\\frac{dy}{dx}` : chainTerm(m)))
  const notDiff = lineWith(chainTerm, k.c.toLatex())
  const prodWrong = prod
    ? lineWith((m) =>
        m === prod
          ? `${coefLead(m.c)}\\frac{d(${baseLatex({ c: F(1), a: m.a, b: F(0) })})}{dx}\\cdot\\frac{d(${baseLatex({ c: F(1), a: F(0), b: m.b })})}{dx}`
          : chainTerm(m),
      )
    : null
  const aChoices = [
    { label: `$${right}$`, correct: true },
    { label: `$${noDy}$`, misconceptionId: 'missing-dy-dx' },
    prod ? { label: `$${prodWrong}$`, misconceptionId: 'product-of-derivatives' } : { label: `$${onX}$`, misconceptionId: 'dy-dx-on-x-term' },
    { label: `$${notDiff}$`, misconceptionId: 'right-side-not-differentiated' },
  ]
  const aIds: LayoutMistake[] = ['missing-dy-dx', prod ? 'product-of-derivatives' : 'dy-dx-on-x-term', 'right-side-not-differentiated']
  const partA: ProblemPart = {
    id: 'a',
    prompt: `After $\\frac{d}{dx}$ is applied to every term of $${eqLatex(eq)}$, which line comes next?`,
    answer: { kind: 'choice', choices: choiceShuffle(rng, aChoices) },
    misconceptions: aIds.map((id) => misconception(id, LAYOUT_INFO[id])),
    steps: [
      { text: 'Start with $\\frac{d}{dx}$ of every term, on both sides.', math: `${joinTerms(eq.lhs.map(dTerm))} = ${joinTerms(eq.rhs.map(dTerm))}` },
      { text: chainText(eq), math: `\\therefore ${right}` },
    ],
  }
  // part (b): the evaluated line
  const w = c.w
  const good = `${diffLatex(w.left)} = 0`
  const yNoDy = `${joinTerms([...w.left.X.map(monoLatex), ...w.left.Y.map(monoLatex)])} = 0`
  const kept = `${diffLatex(w.left)} = ${k.c.toLatex()}`
  const xWithDy = `${joinTerms([...w.left.X.map((t) => `${monoLatex(t)}${DYDX}`), ...w.left.Y.map(dyTerm)])} = 0`
  // for a product: each part differentiated and multiplied, (d(x)/dx)(d(y)/dx)
  const prodOnly = prod
    ? `${joinTerms(eq.lhs.map((m) => (m === prod ? dyTerm({ c: m.c.mul(m.a).mul(m.b), a: m.a.sub(1), b: m.b.sub(1) }) : diffLatex(diffMono(m)))))} = 0`
    : ''
  const third: LayoutMistake = prod ? 'product-of-derivatives' : 'dy-dx-on-x-term'
  const bIds: LayoutMistake[] = ['missing-dy-dx', 'constant-not-zero', third]
  const partB: ProblemPart = {
    id: 'b',
    prompt: 'Which line is the result once every derivative is worked out?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [
        { label: `$${good}$`, correct: true },
        { label: `$${yNoDy}$`, misconceptionId: 'missing-dy-dx' },
        { label: `$${kept}$`, misconceptionId: 'constant-not-zero' },
        { label: `$${prod ? prodOnly : xWithDy}$`, misconceptionId: third },
      ]),
    },
    misconceptions: bIds.map((id) => misconception(id, LAYOUT_INFO[id])),
    steps: [
      { text: evalText(eq), math: `${sideTerms(eq.lhs, evalTerm)} = 0` },
      { text: 'Multiply out the numbers.', math: `\\therefore ${good}` },
    ],
  }
  return makeProblem(LAYOUT_ID, opts, {
    stem: 'Communication: write each line in Leibniz notation, the way the video does.',
    parts: [partA, partB],
    hint: `$x$-terms: the power rule. $y$-terms: $\\frac{d(\\cdot)}{dy}\\cdot\\frac{dy}{dx}$. Constants: $0$.`,
    video: video(prod ? T.product : T.yTerm, prod ? 'The product rule in Leibniz form' : 'The y-term: d(y³)/dy · dy/dx'),
    estSeconds: d === 1 ? 60 : d === 2 ? 70 : 85,
    category: 'COM',
    marks: 2,
    meta: meta(c.w, { answer_a: right, answer_b: good }),
  })
}

const leibnizLayout: Skill = {
  id: LAYOUT_ID,
  title: 'The Leibniz layout',
  description: 'Write d/dx of every term, d(yⁿ)/dy · dy/dx for y-terms and the product rule for products.',
  lessonId: LESSON_ID,
  misconceptionIds: [...LAYOUT_MISTAKES],
  generate: generateLayout,
}

// ---------------------------------------------------------------------------
// Skill 7: error analysis (Thinking)
// ---------------------------------------------------------------------------

const EA_ID = `${P}error-analysis`
type ShownError = 'sign-not-changed' | 'flipped-fraction' | 'constant-not-zero' | 'product-rule-missed'
const SHOWN_ERRORS: ShownError[] = ['sign-not-changed', 'flipped-fraction', 'constant-not-zero', 'product-rule-missed']

const EA_DEFAULTS: Record<Difficulty, ShownError[]> = {
  1: ['sign-not-changed', 'flipped-fraction', 'constant-not-zero'],
  2: ['sign-not-changed', 'constant-not-zero', 'product-rule-missed'],
  3: ['product-rule-missed', 'sign-not-changed', 'flipped-fraction'],
}

const EA_DIAGNOSIS: Record<ShownError, string> = {
  'sign-not-changed': 'A term moved to the other side without changing its sign.',
  'flipped-fraction': 'The division is upside down: the bracket that multiplies $\\frac{dy}{dx}$ goes on the bottom.',
  'constant-not-zero': 'The derivative of the constant was kept; it should be $0$.',
  'product-rule-missed': 'The product of $x$ and $y$ was not differentiated with the product rule.',
}
const EA_FALSE: Record<ShownError, string> = {
  'sign-not-changed': 'A term keeps its sign when it moves to the other side.',
  'flipped-fraction': '$\\frac{dy}{dx}$ is the bracket divided by the other side.',
  'constant-not-zero': 'The derivative of a constant is the constant itself.',
  'product-rule-missed': 'For a product, differentiate each part and multiply.',
}
const NO_MISTAKE = 'There is no mistake. The work is correct.'

function eaFamily(rng: Rng, d: Difficulty, e: ShownError): EqFamily {
  // a product slip needs something without dy/dx left over (an x-term on the right, like 5x³y² + 3y = 7x)
  if (e === 'product-rule-missed') return 'product-x'
  if (e === 'constant-not-zero') return d === 3 ? 'product-1' : d === 2 ? rng.pick(['powers', 'radical'] as const) : 'powers'
  if (d === 1) return 'powers'
  if (d === 2) return rng.pick(['powers', 'product-1', 'radical'] as const)
  return rng.pick(['product-1', 'product-2', 'product-x'] as const)
}

/** The student's lines with error `e` built in, their final (wrong) answer, and the line it should have been. */
function studentLines(w: Work, e: ShownError): { lines: string[]; wrong: Wrong; fix: string } {
  const eq = w.eq
  const first = `${joinTerms(eq.lhs.map(dTerm))} = ${joinTerms(eq.rhs.map(dTerm))}`
  const diffed = `${diffLatex(w.left)} = ${diffLatex(w.right)}`
  const moved = `${polyLatex(w.N)} = ${bracket(w.D)}${DYDX}`
  const wrong = dyWrongs(w)[e] as Wrong
  switch (e) {
    case 'sign-not-changed':
      return { lines: [first, diffed, `${polyLatex(w.N)} = ${bracket(neg2(w.D))}${DYDX}`, `${DYDX} = ${wrong.latex}`], wrong, fix: moved }
    case 'flipped-fraction':
      return { lines: [first, diffed, moved, `${DYDX} = \\frac{${polyLatex(w.D)}}{${polyLatex(w.N)}}`], wrong, fix: `${DYDX} = ${divideLatex(w)}` }
    case 'constant-not-zero': {
      const k = eq.rhs.find(isConst) as Mono
      const N2 = tidy2([...w.N, ...neg2([k])])
      return { lines: [first, `${diffLatex(w.left)} = ${k.c.toLatex()}`, `${polyLatex(N2)} = ${bracket(w.D)}${DYDX}`, `${DYDX} = ${wrong.latex}`], wrong, fix: diffed }
    }
    case 'product-rule-missed': {
      const lhs = eq.lhs.map((m) => (hasX(m) && hasY(m) ? dyTerm({ c: m.c.mul(m.a).mul(m.b), a: m.a.sub(1), b: m.b.sub(1) }) : diffLatex(diffMono(m))))
      return { lines: [first, `${joinTerms(lhs)} = ${diffLatex(w.right)}`, `${DYDX} = ${wrong.latex}`], wrong, fix: diffed }
    }
  }
}

function generateErrorAnalysis(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const shown: ShownError = target && (SHOWN_ERRORS as string[]).includes(target) ? (target as ShownError) : rng.pick(EA_DEFAULTS[d])
  const c = generateUntil(
    () => makeCase(rng, eaFamily(rng, d, shown), d),
    (s): s is Case => s !== null && dyOk(s.w, SHOWN_ERRORS, shown) && dyWrongs(s.w)[shown] !== null,
    { attempts: 400, fallback: () => FALLBACK[shown === 'product-rule-missed' ? 'product-x' : 'powers']() },
  ) as Case
  const w = c.w
  const sl = studentLines(w, shown)
  const claims = rng.shuffle(SHOWN_ERRORS.filter((id) => id !== shown)).slice(0, 2)
  const { steps, final } = solveSteps(w, rewriteNeeded(w.eq))
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'What mistake did the student make?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [
        { label: EA_DIAGNOSIS[shown], correct: true },
        { label: NO_MISTAKE, misconceptionId: shown },
        ...claims.map((id) => ({ label: EA_FALSE[id], misconceptionId: id })),
      ]),
    },
    misconceptions: [shown, ...claims].map((id) => misconception(id, dyInfo(id, w))),
    steps: [
      { text: 'Redo each line the way the video does: $\\frac{d}{dx}$ of every term, the chain rule on $y$-terms, the product rule on products, constants to $0$, then move and divide. The line should be:', math: sl.fix },
      { text: `$\\therefore$ ${EA_DIAGNOSIS[shown]}` },
    ],
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Find the correct $${DYDX}$.`,
    answer: dyAns(final.latex),
    misconceptions: dyMisconceptions(w, SHOWN_ERRORS),
    steps,
  }
  return makeProblem(EA_ID, opts, {
    stem: `A student was asked for $${DYDX}$ when $${eqLatex(w.eq)}$. Here is their work:\n\n${sl.lines.map((l) => `$$${l}$$`).join('\n\n')}`,
    parts: [partA, partB],
    hint: 'Check every line: the $\\frac{dy}{dx}$ on $y$-terms, the product rule, the constant, the signs when terms move, and which way you divide.',
    video: video(shown === 'product-rule-missed' ? T.product : shown === 'constant-not-zero' ? T.constant : shown === 'flipped-fraction' ? T.divide : T.move, 'Solve for dy/dx'),
    estSeconds: d === 1 ? 130 : d === 2 ? 150 : 170,
    category: 'TH',
    marks: 4,
    meta: meta(w, { error: shown, shown_wrong: `${sl.wrong.latex}`, answer: final.sympy, part_b: final.sympy }),
  })
}

const errorAnalysis: Skill = {
  id: EA_ID,
  title: 'Find the mistake',
  description: 'Spot and fix a mistake in implicit differentiation: a sign, the division, a constant or a product.',
  lessonId: LESSON_ID,
  misconceptionIds: [...SHOWN_ERRORS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------

export const implicitSkills: Skill[] = [sumOfPowers, rootsAndFractions, products, slopeAtPoint, tangentLine, leibnizLayout, errorAnalysis]

/** Skill ids, for the lesson file. */
export const IMPLICIT_SKILL_IDS = {
  sumOfPowers: POWERS_ID,
  rootsAndFractions: RADICAL_ID,
  products: PRODUCT_ID,
  slopeAtPoint: SLOPE_ID,
  tangentLine: TANGENT_ID,
  leibnizLayout: LAYOUT_ID,
  errorAnalysis: EA_ID,
} as const
