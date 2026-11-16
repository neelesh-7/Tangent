/**
 * Other readings of an answer whose power the answer box ended too early or too late.
 *
 * The answer box (MathLive with smartSuperscript on, MathInput.tsx) leaves a power as soon as its first
 * character is a digit, so that x^2+1 is easy to type. The cost: typing 3^2x gives "3^2x", which reads as
 * 3²·x, and typing e^8x gives e⁸·x. A student who types the right keys for 3^{2x} or e^{8x} would be
 * marked wrong. The opposite happens after a bracket or a letter: the box stays in the power until the
 * student presses →, so e^(x^2-3x)(2x-3) arrives as e^{(x^2-3x)(2x-3)}.
 *
 * powerReadings(latex) lists other readings of those powers. A power that is only digits takes in more of
 * what follows it: "3^2x\ln(3)" gives "3^{2x}\ln(3)" and "3^{2x\ln(3)}". A braced power of two or more
 * atoms ends earlier: "e^{(x^2-3x)(2x-3)}" gives "e^{(x^2-3x)}(2x-3)". The checker tries them only after
 * the answer as typed is wrong (check.ts), so an answer that is right as typed is never reread.
 *
 * Only powers of a number or of e are reread. Those are the exponential functions where a power like 2x
 * makes sense; for x^2y the student means x²y. Digits straight after the first digit need no rereading
 * (the parser already reads x^10 as x^{10}), so the reread starts after the whole run of digits. A power
 * never starts or ends on an operator in a reading, so x^2+1 always stays x²+1.
 */

/** At most this many readings per answer (a few powers × a few lengths). */
const MAX_READINGS = 48
/** At most this many combinations queued while looking for them. */
const MAX_COMBINATIONS = 400
/** At most this many cut powers per answer; any after that stay as typed. */
const MAX_POWERS = 4
/** At most this many atoms pulled into one power (2x³ − 5x² + 6x − 5 is 9). */
const MAX_ATOMS = 16

const TWO_ARGS = new Set(['frac', 'dfrac', 'tfrac', 'cfrac', 'binom'])
const ONE_ARG = new Set(['sqrt', 'operatorname', 'mathrm', 'mathit', 'mathbf', 'text', 'overline'])
/** Functions that take the next atom as their argument, after any ^ or _ of their own: \ln(3), \log_2 x. */
const FUNCTIONS = new Set(['ln', 'log', 'exp', 'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh'])
const OPERATOR_COMMANDS = new Set(['cdot', 'times', 'div', 'pm', 'mp', 'le', 'ge', 'leq', 'geq', 'ne', 'neq', 'approx', 'right', 'end'])
const OPERATOR_CHARS = new Set(['+', '-', '=', '<', '>', '/', '*', ',', ';', '!', '|', ')', ']', '}', '&'])
const OPENERS: Record<string, string> = { '(': ')', '[': ']', '{': '}' }

const isLetter = (c: string | undefined): boolean => c !== undefined && /[A-Za-z]/.test(c)
const isDigit = (c: string | undefined): boolean => c !== undefined && /[0-9]/.test(c)

function skipSpaces(s: string, j: number): number {
  while (j < s.length && s[j] === ' ') j++
  return j
}

/** End of the bracket group that starts at j (s[j] is ( [ or {), or -1 if it never closes. */
function groupEnd(s: string, j: number): number {
  const open = s[j] as string
  const close = OPENERS[open]
  let depth = 0
  for (let k = j; k < s.length; k++) {
    const c = s[k]
    if (c === '\\') {
      k++ // an escaped character such as \{ never opens or closes a group
      continue
    }
    if (c === open) depth++
    else if (c === close) {
      depth--
      if (depth === 0) return k + 1
    }
  }
  return -1
}

/** End of the one atom that starts at j (after spaces), or -1 if there is none or it is malformed. */
function atomEnd(s: string, j: number): number {
  j = skipSpaces(s, j)
  const c = s[j]
  if (c === undefined) return -1
  if (c in OPENERS) return groupEnd(s, j)
  if (c === '\\') {
    let k = j + 1
    while (isLetter(s[k])) k++
    if (k === j + 1) return j + 2 <= s.length ? j + 2 : -1 // \{ \, and the like
    const name = s.slice(j + 1, k)
    let args = TWO_ARGS.has(name) ? 2 : ONE_ARG.has(name) ? 1 : 0
    if (name === 'sqrt') {
      const o = skipSpaces(s, k)
      if (s[o] === '[') {
        const e = groupEnd(s, o)
        if (e === -1) return -1
        k = e
      }
    }
    while (args-- > 0) {
      const e = atomEnd(s, k)
      if (e === -1) return -1
      k = e
    }
    if (FUNCTIONS.has(name)) {
      k = withScripts(s, k)
      if (k === -1) return -1
      const a = skipSpaces(s, k)
      if (s[a] !== undefined && !startsWithOperator(s, a)) {
        const e = atomEnd(s, a)
        if (e !== -1) k = e
      }
    }
    return k
  }
  // a whole number is one atom, so a reread power never ends inside one (6^{3x+1}1 is not a reading)
  const num = /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)/.exec(s.slice(j))
  if (num) return j + num[0].length
  return j + 1
}

/** Extend an atom that ends at `end` over its own primes, ^ and _ scripts. -1 if a script is malformed. */
function withScripts(s: string, end: number): number {
  for (;;) {
    const k = skipSpaces(s, end)
    if (s[k] === "'") end = k + 1
    else if (s[k] === '^' || s[k] === '_') {
      const e = atomEnd(s, k + 1)
      if (e === -1) return -1
      end = e
    } else return end
  }
}

/** True when the atom s[a, b) starts with an operator, a separator or a closing bracket. */
function startsWithOperator(s: string, a: number): boolean {
  const j = skipSpaces(s, a)
  const c = s[j]
  if (c === undefined || OPERATOR_CHARS.has(c)) return true
  if (c !== '\\') return false
  let k = j + 1
  while (isLetter(s[k])) k++
  const name = s.slice(j + 1, k)
  return name === '' ? !['{', '('].includes(s[k] ?? '') : OPERATOR_COMMANDS.has(name)
}

/**
 * The atoms after position j (each with its own ^ _ and primes), up to the end of the enclosing group:
 * where each one starts and ends.
 */
function atomsAfter(s: string, j: number): { start: number; end: number }[] {
  const atoms: { start: number; end: number }[] = []
  while (atoms.length < MAX_ATOMS) {
    const start = skipSpaces(s, j)
    const c = s[start]
    if (c === undefined || c === '}' || c === ')' || c === ']' || c === ',' || c === '&') break
    const bare = atomEnd(s, start)
    if (bare === -1) break
    const end = withScripts(s, bare)
    if (end === -1) break
    atoms.push({ start, end })
    j = end
  }
  return atoms
}

/** Is the base just before the ^ at index i a plain number (3, 10, 1.5) or the letter e? */
function exponentialBase(s: string, i: number): boolean {
  let k = i - 1
  while (k >= 0 && s[k] === ' ') k--
  if (isDigit(s[k])) return true
  if (s[k] !== 'e') return false
  // e alone or after a variable (xe^...), not the end of a command such as \sec or \operatorname{one}
  let start = k
  while (start > 0 && isLetter(s[start - 1])) start--
  return s[start - 1] !== '\\'
}

/** One way to reread a power: replace latex[from, to) with text. */
interface Variant {
  from: number
  to: number
  text: string
}

/** A power of a number or of e that may hold too little or too much, with its rereadings, most likely first. */
interface Power {
  caret: number
  variants: Variant[]
}

/**
 * Readings of `latex` (cleaned, see cleanLatex) with the powers of numbers and of e redrawn: a power cut
 * short after its digits takes in 1, 2, … of the atoms after it, and a power that swallowed what came after
 * it ends earlier. Combinations come most likely first. Empty when there is nothing to reread.
 */
export function powerReadings(latex: string): string[] {
  const powers = powersToReread(latex)
  if (powers.length === 0) return []
  // Each power keeps its own variants plus -1 (left as typed). An answer like 8x³·4^(2x) + 4x⁴·4^(2x)·ln 4
  // has the same cut twice, so the readings combine the powers: every power on its most likely variant
  // first, then the next ones, then some left as typed.
  const options = powers.map((p) => [...p.variants.map((_, k) => k), -1])
  const out: string[] = []
  const seen = new Set<string>()
  const queue: number[][] = [powers.map(() => 0)]
  const queued = new Set<string>([queue[0]!.join(',')])
  const total = (v: number[]) => v.reduce((s, x) => s + x, 0)
  while (queue.length && out.length < MAX_READINGS) {
    // the lowest total option index next: a breadth-first walk over the combinations
    queue.sort((a, b) => total(a) - total(b))
    const pick = queue.shift() as number[]
    const reading = applyReading(latex, powers, pick.map((o, n) => options[n]![o]!))
    if (reading !== null && reading !== latex && !seen.has(reading)) {
      seen.add(reading)
      out.push(reading)
    }
    pick.forEach((o, n) => {
      if (o + 1 >= options[n]!.length) return
      const next = pick.slice()
      next[n] = o + 1
      const key = next.join(',')
      if (queued.has(key) || queued.size > MAX_COMBINATIONS) return
      queued.add(key)
      queue.push(next)
    })
  }
  return out
}

function powersToReread(latex: string): Power[] {
  const powers: Power[] = []
  for (let i = latex.indexOf('^'); i !== -1 && powers.length < MAX_POWERS; i = latex.indexOf('^', i + 1)) {
    if (!exponentialBase(latex, i)) continue
    const variants = longerPower(latex, i) ?? shorterPower(latex, i)
    if (variants?.length) powers.push({ caret: i, variants })
  }
  return powers
}

/**
 * A power that is only a number ("3^2x", "3^12x", "e^0.5x", "e^{8}x"): the box may have cut it short.
 * Variants take in 1, 2, … of the atoms after it, never starting or ending on an operator. Null when the
 * power is not a number.
 */
function longerPower(latex: string, caret: number): Variant[] | null {
  // the box sends "3^12x" for 3^(12x); the parser already reads the whole number as the power
  const m = /^\s*\{\s*([0-9]+(?:\.[0-9]+)?)\s*\}/.exec(latex.slice(caret + 1)) ?? /^\s*([0-9]+(?:\.[0-9]+)?)/.exec(latex.slice(caret + 1))
  if (!m) return null
  const after = caret + 1 + m[0].length
  if (startsWithOperator(latex, after)) return []
  return atomsAfter(latex, after)
    .filter((a) => !startsWithOperator(latex, a.start))
    .map((a) => ({ from: caret, to: a.end, text: `^{${m[1]}${latex.slice(after, a.end).trim()}}` }))
}

/**
 * A braced power of two or more atoms ("e^{(x^2-3x)(2x-3)}", "e^{3x+1}"): after a bracket or a letter the box
 * stays in the power until the student presses →, so what came after the power may have gone into it.
 * Variants end the power after fewer atoms, the latest end first; the power never ends on an operator.
 */
function shorterPower(latex: string, caret: number): Variant[] {
  const open = skipSpaces(latex, caret + 1)
  if (latex[open] !== '{') return []
  // the box ends a power that starts with a digit by itself, so a long one like 3^{2x} was typed on purpose
  if (isDigit(latex[skipSpaces(latex, open + 1)])) return []
  const close = groupEnd(latex, open)
  if (close === -1) return []
  const atoms = atomsAfter(latex, open + 1)
  // only when the atoms cover the whole power (nothing odd left before its closing brace)
  if (atoms.length < 2 || skipSpaces(latex, (atoms[atoms.length - 1] as { end: number }).end) !== close - 1) return []
  const variants: Variant[] = []
  for (let j = atoms.length - 2; j >= 0; j--) {
    const last = atoms[j] as { start: number; end: number }
    if (startsWithOperator(latex, last.start)) continue
    variants.push({
      from: caret,
      to: close,
      text: `^{${latex.slice(open + 1, last.end).trim()}}${latex.slice(last.end, close - 1)}`,
    })
  }
  return variants
}

/**
 * The reading where power n uses variant choice[n] (-1: left as typed). Null when a reread power would
 * cover the ^ of another power that is not left as typed.
 */
function applyReading(latex: string, powers: Power[], choice: number[]): string | null {
  const edits: Variant[] = []
  let reach = -1
  for (let n = 0; n < powers.length; n++) {
    const p = powers[n] as Power
    const k = choice[n] as number
    if (p.caret < reach) {
      if (k !== -1) return null // inside an earlier reread power: leave it as typed
      continue
    }
    if (k === -1) continue
    const v = p.variants[k] as Variant
    edits.push(v)
    reach = v.to
  }
  if (edits.length === 0) return null
  let s = ''
  let at = 0
  for (const e of edits) {
    s += latex.slice(at, e.from) + e.text
    at = e.to
  }
  return s + latex.slice(at)
}
