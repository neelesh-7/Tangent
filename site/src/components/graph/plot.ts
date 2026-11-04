/**
 * Pure helpers for the SVG plotter: safe compilation of FigureSpec function
 * expressions, "nice" tick generation and sampling with discontinuity breaks.
 */

export type PlotFn = (x: number) => number

type Node = (x: number) => number

const MATH_CONSTANTS: Record<string, number> = {
  PI: Math.PI,
  pi: Math.PI,
  E: Math.E,
  e: Math.E,
  LN2: Math.LN2,
  LN10: Math.LN10,
  LOG2E: Math.LOG2E,
  LOG10E: Math.LOG10E,
  SQRT2: Math.SQRT2,
  SQRT1_2: Math.SQRT1_2,
}

const MATH_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  abs: Math.abs,
  acos: Math.acos,
  acosh: Math.acosh,
  asin: Math.asin,
  asinh: Math.asinh,
  atan: Math.atan,
  atan2: Math.atan2,
  atanh: Math.atanh,
  cbrt: Math.cbrt,
  ceil: Math.ceil,
  cos: Math.cos,
  cosh: Math.cosh,
  exp: Math.exp,
  expm1: Math.expm1,
  floor: Math.floor,
  hypot: Math.hypot,
  log: Math.log,
  ln: Math.log,
  log10: Math.log10,
  log1p: Math.log1p,
  log2: Math.log2,
  max: Math.max,
  min: Math.min,
  pow: Math.pow,
  round: Math.round,
  sign: Math.sign,
  sin: Math.sin,
  sinh: Math.sinh,
  sqrt: Math.sqrt,
  tan: Math.tan,
  tanh: Math.tanh,
  trunc: Math.trunc,
}

type Tok = { k: 'num'; v: number } | { k: 'name'; v: string } | { k: 'op'; v: string }

const OPERATORS = ['===', '!==', '**', '==', '!=', '<=', '>=', '&&', '||', '+', '-', '*', '/', '%', '^', '(', ')', ',', '?', ':', '<', '>', '!']

function lex(src: string): Tok[] | null {
  const toks: Tok[] = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (/\s/.test(ch)) {
      i++
      continue
    }
    const num = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i))
    if (num) {
      toks.push({ k: 'num', v: Number(num[0]) })
      i += num[0].length
      continue
    }
    const name = /^[A-Za-z_]\w*(?:\s*\.\s*[A-Za-z_]\w*)?/.exec(src.slice(i))
    if (name) {
      toks.push({ k: 'name', v: name[0].replace(/\s+/g, '').replace(/^Math\./, '') })
      i += name[0].length
      continue
    }
    const op = OPERATORS.find((o) => src.startsWith(o, i))
    if (!op) return null
    toks.push({ k: 'op', v: op === '^' ? '**' : op })
    i += op.length
  }
  return toks
}

/**
 * Recursive-descent parser for the JS expression subset used by FigureSpec
 * ("x**2 - 3*x", "Math.sin(x)", "x < 0 ? -x : x**2"). It builds closures, so
 * nothing is ever eval'd: content can only reach `x`, numbers, operators and
 * Math functions/constants. Bare names (`sin(x)`, `PI`) and `^` for powers
 * are accepted too.
 */
class Parser {
  private pos = 0
  private readonly toks: Tok[]

  constructor(toks: Tok[]) {
    this.toks = toks
  }

  parse(): Node | null {
    const node = this.ternary()
    return node && this.pos === this.toks.length ? node : null
  }

  private peek(): Tok | undefined {
    return this.toks[this.pos]
  }

  private eatOp(...ops: string[]): string | null {
    const t = this.peek()
    if (t?.k === 'op' && ops.includes(t.v)) {
      this.pos++
      return t.v
    }
    return null
  }

  private ternary(): Node | null {
    const cond = this.or()
    if (!cond || !this.eatOp('?')) return cond
    const a = this.ternary()
    if (!a || !this.eatOp(':')) return null
    const b = this.ternary()
    if (!b) return null
    return (x) => (cond(x) ? a(x) : b(x))
  }

  private binary(next: () => Node | null, ops: string[], apply: (op: string, l: number, r: number) => number): Node | null {
    let left = next()
    while (left) {
      const op = this.eatOp(...ops)
      if (!op) break
      const right = next()
      if (!right) return null
      const l = left
      left = (x) => apply(op, l(x), right(x))
    }
    return left
  }

  private or(): Node | null {
    return this.binary(() => this.and(), ['||'], (_, l, r) => (l ? l : r))
  }

  private and(): Node | null {
    return this.binary(() => this.equality(), ['&&'], (_, l, r) => (l ? r : l))
  }

  private equality(): Node | null {
    return this.binary(() => this.relational(), ['===', '!==', '==', '!='], (op, l, r) => Number(op.startsWith('!') ? l !== r : l === r))
  }

  private relational(): Node | null {
    return this.binary(
      () => this.additive(),
      ['<=', '>=', '<', '>'],
      (op, l, r) => Number(op === '<=' ? l <= r : op === '>=' ? l >= r : op === '<' ? l < r : l > r),
    )
  }

  private additive(): Node | null {
    return this.binary(() => this.multiplicative(), ['+', '-'], (op, l, r) => (op === '+' ? l + r : l - r))
  }

  private multiplicative(): Node | null {
    return this.binary(() => this.unary(), ['*', '/', '%'], (op, l, r) => (op === '*' ? l * r : op === '/' ? l / r : l % r))
  }

  private unary(): Node | null {
    const op = this.eatOp('-', '+', '!')
    if (op) {
      const inner = this.unary()
      if (!inner) return null
      if (op === '-') return (x) => -inner(x)
      if (op === '!') return (x) => Number(!inner(x))
      return inner
    }
    return this.power()
  }

  private power(): Node | null {
    const base = this.primary()
    if (!base || !this.eatOp('**')) return base
    const exp = this.unary() // right-associative; -x**2 means -(x**2)
    if (!exp) return null
    return (x) => base(x) ** exp(x)
  }

  private primary(): Node | null {
    const t = this.peek()
    if (!t) return null
    if (t.k === 'num') {
      this.pos++
      const v = t.v
      return () => v
    }
    if (t.k === 'op') {
      if (!this.eatOp('(')) return null
      const inner = this.ternary()
      return inner && this.eatOp(')') ? inner : null
    }
    this.pos++
    if (t.v === 'x') return (x) => x
    const fn = Object.hasOwn(MATH_FUNCTIONS, t.v) ? MATH_FUNCTIONS[t.v] : undefined
    if (fn) {
      if (!this.eatOp('(')) return null
      const args: Node[] = []
      if (!this.eatOp(')')) {
        do {
          const arg = this.ternary()
          if (!arg) return null
          args.push(arg)
        } while (this.eatOp(','))
        if (!this.eatOp(')')) return null
      }
      return (x) => fn(...args.map((a) => a(x)))
    }
    if (Object.hasOwn(MATH_CONSTANTS, t.v)) {
      const v = MATH_CONSTANTS[t.v]
      return () => v
    }
    return null
  }
}

/** Compiles a FigureSpec expression into a function of x, or null if it isn't valid. */
export function compileExpression(expr: string): PlotFn | null {
  const toks = lex(expr)
  if (!toks || toks.length === 0) return null
  const node = new Parser(toks).parse()
  if (!node) return null
  return (x: number) => {
    const y = node(x)
    return typeof y === 'number' ? y : Number.NaN
  }
}

/** "Nice" tick values (1, 2, 5 × 10^k steps) covering [min, max]. */
export function niceTicks(min: number, max: number, target = 8): { ticks: number[]; step: number } {
  if (!(max > min)) return { ticks: [min], step: 1 }
  const raw = (max - min) / Math.max(1, target)
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag
  const first = Math.ceil(min / step - 1e-9) * step
  const ticks: number[] = []
  for (let v = first; v <= max + step * 1e-9; v += step) {
    ticks.push(Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(12)))
  }
  return { ticks, step }
}

/** Formats a tick label without float noise (0.30000000000000004 → 0.3). */
export function formatTick(v: number): string {
  if (Number.isInteger(v)) return v < 0 ? `−${-v}` : String(v)
  const s = Number(v.toPrecision(6)).toString()
  return s.startsWith('-') ? `−${s.slice(1)}` : s
}

export type Point = [number, number]

/**
 * Samples fn over xRange and splits the curve wherever it is undefined or
 * jumps across a vertical asymptote. Values far outside yRange are clamped so
 * SVG coordinates stay reasonable; the plot area is clipped anyway.
 */
export function sampleFunction(fn: PlotFn, xRange: [number, number], yRange: [number, number], samples = 480): Point[][] {
  const [x0, x1] = xRange
  const [y0, y1] = yRange
  const span = y1 - y0
  const lo = y0 - span * 4
  const hi = y1 + span * 4
  const segments: Point[][] = []
  let current: Point[] = []
  let prev: Point | null = null

  const finish = () => {
    if (current.length > 1) segments.push(current)
    current = []
  }

  for (let i = 0; i <= samples; i++) {
    const x = x0 + ((x1 - x0) * i) / samples
    const y = fn(x)
    if (!Number.isFinite(y)) {
      finish()
      prev = null
      continue
    }
    if (prev && isAsymptoteBetween(fn, prev, [x, y], span)) {
      finish()
    }
    current.push([x, Math.min(hi, Math.max(lo, y))])
    prev = [x, y]
  }
  finish()
  return segments
}

function isAsymptoteBetween(fn: PlotFn, a: Point, b: Point, span: number): boolean {
  const jump = Math.abs(b[1] - a[1])
  if (jump < span) return false
  const mid = fn((a[0] + b[0]) / 2)
  if (!Number.isFinite(mid)) return true
  // a continuous steep curve has its midpoint between the endpoints; a pole does not
  const minY = Math.min(a[1], b[1])
  const maxY = Math.max(a[1], b[1])
  return mid < minY - span * 0.01 || mid > maxY + span * 0.01
}

/** Human-readable form of a FigureSpec expression for screen readers. */
export function describeExpression(expr: string): string {
  return expr
    .replace(/Math\./g, '')
    .replace(/\*\*/g, '^')
    .replace(/\s*\*\s*/g, '·')
    .replace(/\bPI\b/g, 'π')
    .replace(/\s+/g, ' ')
    .trim()
}
