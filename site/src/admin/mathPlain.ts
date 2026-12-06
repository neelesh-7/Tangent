/**
 * Content markdown ("Wrote $h(x)$ instead of $h'(x)$") as plain text that reads as maths: "Wrote
 * h(x) instead of h′(x)", "y = e^(3x²+7x)", "log₃(5x² - 2x)", "dy/dx". For the admin area's places
 * that hold only text: a tooltip, a re-timing row's label, a label the server keeps. KaTeX draws the
 * maths everywhere else, and screen readers get the words from speech.ts. Covers what the problem
 * generators and the notes write: fractions, powers, indices, roots, primes, Greek letters, signs
 * and function names, plus the sets, vectors and environments other courses would use.
 *
 * A fraction on one line keeps the maths it means: a part in brackets unless it is one thing
 * ("3/(2√x)", never "3/2√x"), and the whole fraction in brackets when a factor touches it
 * ("(1/3)πr²h", "2a(da/dt)"), as does a root with a power ("(√x)³"). Two formulas KaTeX keeps
 * apart (\qquad, a line break) stay apart with "; " ("f(x) = x⁻⁴; g(x) = 5x - 2"), never one
 * space, which reads as a product. Pure, unit-tested.
 */
import { parseMathMarkdown, type InlineNode } from '../components/math/markdown'

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
}

const SUBSCRIPT: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
}

/**
 * Where KaTeX keeps two formulas apart (\qquad, \\, a line break of the markdown, a display line):
 * a mark while the text is read, then "; " unless the text already parts them there (apart()).
 */
const APART = '\ue002'

/** Signs set between spaces, as KaTeX spaces them. */
const SPACED: Record<string, string> = {
  '\\cdot': '·',
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\mp': '∓',
  '\\le': '≤',
  '\\leq': '≤',
  '\\ge': '≥',
  '\\geq': '≥',
  '\\ne': '≠',
  '\\neq': '≠',
  '\\lt': '<',
  '\\gt': '>',
  '\\approx': '≈',
  '\\equiv': '≡',
  '\\sim': '∼',
  '\\cong': '≅',
  '\\propto': '∝',
  '\\in': '∈',
  '\\notin': '∉',
  '\\ni': '∋',
  '\\subset': '⊂',
  '\\subseteq': '⊆',
  '\\supset': '⊃',
  '\\supseteq': '⊇',
  '\\cup': '∪',
  '\\cap': '∩',
  '\\setminus': '∖',
  '\\perp': '⊥',
  '\\parallel': '∥',
  // composition, "(f ∘ g)(x)"; as a power it is the degree sign (scriptOrCaret)
  '\\circ': '∘',
  '\\to': '→',
  '\\rightarrow': '→',
  '\\leftarrow': '←',
  '\\gets': '←',
  '\\mapsto': '↦',
  '\\Rightarrow': '⇒',
  '\\implies': '⇒',
  '\\Leftarrow': '⇐',
  '\\Leftrightarrow': '⇔',
  '\\iff': '⇔',
  '\\therefore': '∴',
  '\\because': '∵',
}

const SYMBOLS: Record<string, string> = {
  '\\infty': '∞',
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\Gamma': 'Γ',
  '\\delta': 'δ',
  '\\Delta': 'Δ',
  '\\epsilon': 'ε',
  '\\varepsilon': 'ε',
  '\\zeta': 'ζ',
  '\\eta': 'η',
  '\\theta': 'θ',
  '\\Theta': 'Θ',
  '\\kappa': 'κ',
  '\\lambda': 'λ',
  '\\Lambda': 'Λ',
  '\\mu': 'μ',
  '\\nu': 'ν',
  '\\xi': 'ξ',
  '\\pi': 'π',
  '\\Pi': 'Π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\Sigma': 'Σ',
  '\\tau': 'τ',
  '\\phi': 'φ',
  '\\varphi': 'φ',
  '\\Phi': 'Φ',
  '\\chi': 'χ',
  '\\psi': 'ψ',
  '\\omega': 'ω',
  '\\Omega': 'Ω',
  '\\ell': 'ℓ',
  '\\partial': '∂',
  '\\nabla': '∇',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\int': '∫',
  '\\forall': '∀',
  '\\exists': '∃',
  '\\neg': '¬',
  '\\emptyset': '∅',
  '\\varnothing': '∅',
  '\\angle': '∠',
  '\\triangle': '△',
  '\\square': '□',
  '\\degree': '°',
  '\\prime': '′',
  '\\ldots': '…',
  '\\dots': '…',
  '\\cdots': '⋯',
  '\\vdots': '⋮',
  // \quad spaces the parts of one formula ("V = (1/3)πr²h (1)"); \qquad sets two side by side
  '\\quad': ' ',
  '\\qquad': APART,
  '\\vert': '|',
  '\\lvert': '|',
  '\\rvert': '|',
  '\\mid': '|',
  '\\Vert': '‖',
  '\\lbrace': '{',
  '\\rbrace': '}',
  '\\langle': '⟨',
  '\\rangle': '⟩',
  '\\lfloor': '⌊',
  '\\rfloor': '⌋',
  '\\lceil': '⌈',
  '\\rceil': '⌉',
}

/** Sizing and spacing commands that draw nothing of their own (the delimiter after \left stays). */
const SILENT = /^\\(?:left|right|bigl|bigr|Bigl|Bigr|big|Big|displaystyle|textstyle|limits|nolimits)$/

/** Commands whose argument is shown as it is written (text), or read as maths in another font or with a frame or line. */
const TEXT_ARG = /^\\(?:text|textrm|textit|textbf|mbox)$/
const FONT_ARG = /^\\(?:mathrm|mathit|mathbf|mathsf|mathtt|mathcal|mathscr|mathfrak|boldsymbol|bm|boxed|underline|cancel|bcancel|xcancel)$/
/** Commands whose first argument draws nothing (a colour, a space): skipped, and what follows is read as usual. */
const HIDDEN_ARG = /^\\(?:color|textcolor|phantom|hphantom|vphantom|hspace|vspace|label)$/
/** Commands that set their first argument over or under the second: only the second is read ("\stackrel{?}{=}"). */
const OVER_ARG = /^\\(?:overset|underset|stackrel)$/

/** A mark drawn over the argument: kept as the combining character on each of its letters ("v⃗", "A̅B̅"). */
const ACCENTS: Record<string, string> = {
  '\\vec': '\u20d7',
  '\\overrightarrow': '\u20d7',
  '\\hat': '\u0302',
  '\\widehat': '\u0302',
  '\\bar': '\u0305',
  '\\overline': '\u0305',
  '\\tilde': '\u0303',
  '\\widetilde': '\u0303',
  '\\dot': '\u0307',
  '\\ddot': '\u0308',
}

/** The number sets: \mathbb{R} is ℝ. */
const DOUBLE_STRUCK: Record<string, string> = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ' }

/** Function names, written without their backslash and kept apart from the letters around them: "x³ log₅ x". */
const FUNCTIONS = new Set([
  '\\sin',
  '\\cos',
  '\\tan',
  '\\sec',
  '\\csc',
  '\\cot',
  '\\arcsin',
  '\\arccos',
  '\\arctan',
  '\\sinh',
  '\\cosh',
  '\\tanh',
  '\\ln',
  '\\log',
  '\\exp',
  '\\lim',
  '\\max',
  '\\min',
])

/** Every command name this file writes out as a word: the function names. Any other name left in a label is a command it doesn't know. */
export const SHOWN_NAMES: ReadonlySet<string> = new Set([...FUNCTIONS].map((f) => f.slice(1)))

/** Reads `{...}` starting at s[i] === '{'; returns [content, indexAfter]. A bare token is read as one char. */
function group(s: string, i: number): [string, number] {
  while (s[i] === ' ') i++
  if (s[i] !== '{') {
    if (s[i] === '\\') {
      const m = /^\\(?:[a-zA-Z]+|.)/.exec(s.slice(i))
      if (m) return [m[0], i + m[0].length]
    }
    return [s[i] ?? '', i + 1]
  }
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') {
      j++
      continue
    }
    if (s[j] === '{') depth++
    else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1]
  }
  // a group cut short (a label shortened inside its maths): the rest of the formula
  return [s.slice(i + 1), s.length]
}

/** The text in raised or lowered characters when every character has one, else null. */
function script(text: string, map: Record<string, string>): string | null {
  const t = text.replace(/\s+/g, '').replace(/−/g, '-')
  if (t === '') return null
  let out = ''
  for (const ch of t) {
    const c = map[ch]
    if (c === undefined) return null
    out += c
  }
  return out
}

/** A piece put next to ^ or _ in brackets, unless it is one symbol or one number. */
const bracketed = (text: string): string => (/^(?:.|\d+(?:\.\d+)?)$/u.test(text) ? text : `(${text})`)

/** Where the bracket opening at text[i] closes (the index after it), or -1. */
function groupEnd(text: string, i: number): number {
  if (text[i] !== '(') return -1
  let depth = 0
  for (let j = i; j < text.length; j++) {
    if (text[j] === '(') depth++
    else if (text[j] === ')' && --depth === 0) return j + 1
  }
  return -1
}

const RAISED = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ]/

/**
 * One thing a slash can stand next to with no brackets: a number, a letter (with its primes), a
 * bracket, a root of one of those ("√x", "³√(x⁵)") or a differential ("dx", "d²y", "d(r²)"), each
 * with a power or not ("x²", "e^(2x)", "(x² - 3)²", "dx²"). "2√x" or "xe^(2x)" is a product.
 */
function isAtom(text: string): boolean {
  let i = 0
  const one = (): boolean => {
    const num = /^\d+(?:\.\d+)?/.exec(text.slice(i))
    if (num) {
      i += num[0].length
      return true
    }
    if (text[i] === '(') {
      const end = groupEnd(text, i)
      if (end === -1) return false
      i = end
      return true
    }
    if (/\p{L}/u.test(text[i] ?? '')) {
      i++
      while (/[′″‴]/.test(text[i] ?? '')) i++
      return true
    }
    return false
  }
  const root = /^[⁰¹²³⁴⁵⁶⁷⁸⁹]*[√∛∜]/.exec(text)
  if (root) i = root[0].length
  else if (/^d[²³]?(?:\p{L}|\()/u.test(text)) {
    i = 1
    while (/[²³]/.test(text[i] ?? '')) i++
  }
  if (!one()) return false
  while (RAISED.test(text[i] ?? '')) i++
  if (text[i] === '^') {
    i++
    if (text[i] === '(') {
      const end = groupEnd(text, i)
      if (end === -1) return false
      i = end
    } else i++
  }
  return i === text.length
}

/** What sits outside every bracket: "x^(-1/2)" has only "x^" there. */
function topLevel(text: string): string {
  let t = text
  for (let prev = ''; prev !== t; ) {
    prev = t
    t = t.replace(/\([^()]*\)/g, '')
  }
  return t
}

/**
 * A numerator in brackets when a sign, a space, a slash or a bare power sits outside its own
 * brackets ("(x+1)/2", "(e^x)/2"). A product needs none: "2h/k" can only be (2h)/k.
 */
const numerator = (text: string): string => (/[\s+\-−·×÷/=<>≤≥±∓→,]|\^[^(]/.test(topLevel(text)) ? `(${text})` : text)

/** A denominator in brackets unless it is one thing: "3/(2√x)", never "3/2√x", which reads as (3/2)√x. */
const denominator = (text: string): string => (text === '' || isAtom(text) ? text : `(${text})`)

/** Marks around each fraction while a formula is read, until what touches it is known. */
const FRAC_OPEN = '\ue000'
const FRAC_CLOSE = '\ue001'
/**
 * A factor a fraction can't touch without brackets: a letter, a number, a root, a bracket, another
 * fraction, a power or a prime. A power is any raised character ("(1/x)⁻¹", "(1/2)⁽³⁾"), or ^.
 */
const FACTOR_BEFORE = /[\p{L}\p{M}\p{N}′″‴)\]\ue001]/u
const FACTOR_AFTER = /[\p{L}\p{N}⁺⁻⁼⁽⁾√∛∜([^′″‴\ue000]/u

/** Each fraction of a formula in brackets when a factor touches it ("(1/3)h", "2a(da/dt)", "(1/2)(3/4)"), else as it is. */
function closeFractions(out: string): string {
  return out.replace(/\ue000([^\ue000\ue001]*)\ue001/g, (whole: string, frac: string, at: number, all: string) => {
    const before = all.slice(0, at).trimEnd().slice(-1)
    const after = all.slice(at + whole.length).trimStart().charAt(0)
    return FACTOR_BEFORE.test(before) || FACTOR_AFTER.test(after) ? `(${frac})` : frac
  })
}

/** A power or an index: raised or lowered characters when there are such, else ^(…) or _(…). */
function scriptOrCaret(tex: string, map: Record<string, string>, mark: '^' | '_'): string {
  const inner = texToPlain(tex)
  if (mark === '^' && /^′+$/.test(inner)) return inner
  // a ring raised is the degree sign: 90^\circ is "90°"
  if (mark === '^' && (inner === '°' || inner === '∘')) return '°'
  return script(inner, map) ?? `${mark}${bracketed(inner)}`
}

/** Signs that already part two lines, or that carry a line on from the one before ("= 3x² + 6xh", "x² +"). */
const PARTED_BEFORE = /[,;:.!?([{=≈≠<>≤≥≡∼≅∝→⇒⇔+\-−±∓·×÷]/
const PARTED_AFTER = /[,;:.!?)\]}…=≈≠<>≤≥≡∼≅∝→⇒⇔+\-−±∓·×÷]/
/** A sign that opens a line carries the line before on only as a sign between terms ("&+ 6xh"); on its term ("-3x = 6") it starts a new formula. */
const SIGN = /[+\-−±∓]/
/**
 * Short words that join two formulas into one sentence: "x = 1 and y = 2", "Then x = 1 so done".
 * After the mark only in small letters, as a capital starts a new sentence ("y′ = e^x; For a^x: …").
 */
const JOINING = 'and|or|so|then|where|when|with|if|for|since|but|thus|hence|as'
const JOINS_BEFORE = new RegExp(`(?:^|[^\\p{L}])(?:${JOINING})$`, 'iu')
const JOINS_AFTER = new RegExp(`^(?:${JOINING})(?!\\p{L})`, 'u')
/**
 * A line that opens a bracket of words is an aside to the line before ("(he reads e^(8x) as …)",
 * "(a volume per minute)", "(I think)"), not a factor. "(a + b)²" is maths.
 */
const ASIDE = /^\((?:[“"‘']|(\p{L}{2,})\s|[aAI] +(\p{L}{2,})[\s)])/u

/**
 * The text with each APART mark as "; ", or as a space where nothing stands on one side, a sign
 * already parts or joins the two, or a word joins them: "a = 1; b = 2", but "Key step: f(x)",
 * "f(x+h) = … = 3x² + 6xh" and "x = 1 and y = 2".
 */
function apart(text: string): string {
  return text
    .replace(/\s*\ue002[\s\ue002]*/g, APART)
    .replace(/\ue002/g, (_mark: string, at: number, all: string) => {
      const before = all.slice(0, at)
      const after = all.slice(at + 1)
      if (before === '' || after === '') return ' '
      const next = after.charAt(0)
      const carried = PARTED_AFTER.test(next) && !(SIGN.test(next) && /^.\S/su.test(after))
      const aside = ASIDE.exec(after)
      const isAside = aside !== null && !SHOWN_NAMES.has(aside[1] ?? aside[2] ?? '')
      const joined = JOINS_BEFORE.test(before) || JOINS_AFTER.test(after)
      return PARTED_BEFORE.test(before.slice(-1)) || carried || isAside || joined ? ' ' : '; '
    })
    .replace(/\s+/g, ' ')
    .trim()
}

/** One LaTeX formula as plain text. */
export function texToPlain(tex: string): string {
  return apart(readTex(tex))
}

/** A relation or a sign between terms, which KaTeX sets between spaces. */
const RELATION_OR_SIGN = /[=<>+\-−±∓·×÷≈≠≤≥→⇒⇔]/

/** One LaTeX formula as text, with an APART mark wherever KaTeX keeps two formulas apart. */
function readTex(tex: string): string {
  const s = tex.replace(/\r?\n/g, ' ')
  let out = ''
  let i = 0
  /** after a control word TeX skips the spaces */
  const skipSpaces = () => {
    while (s[i] === ' ') i++
  }
  /** The spaces after a symbol's or a name's command end the command ("2\pi r" is "2πr"), but a relation or a sign keeps its space: "π = 4πr²". */
  const endWord = () => {
    const from = i
    skipSpaces()
    if (i > from && RELATION_OR_SIGN.test(s[i] ?? '')) out += ' '
  }
  /**
   * A name written out (a function's, or a command's this file doesn't know), kept apart from a
   * letter, a number or a bracket before it and from a letter, a number or a command after it.
   */
  const named = (name: string) => {
    if (/[\p{L}\p{N})′″‴\ue001]$/u.test(out)) out += ' '
    out += name
    endWord()
    let j = i
    while (s[j] === '{' || s[j] === ' ') j++
    const next = s[j] ?? ''
    if (/[a-zA-Z0-9]/.test(next)) out += ' '
    else if (next === '\\') {
      const m = /^\\([a-zA-Z]+)/.exec(s.slice(j))
      if (m && !SILENT.test(`\\${m[1]}`)) out += ' '
    }
  }
  while (i < s.length) {
    const ch = s[i] as string
    if (ch === '\\') {
      const word = /^\\[a-zA-Z]+/.exec(s.slice(i))?.[0]
      if (!word) {
        // a control symbol: \, \; \: \  (spaces), \! (none), \\ (a line break), \{ \} \% \$ and the like
        const sym = s[i + 1] ?? ''
        out += /[,;: ]/.test(sym) ? ' ' : sym === '\\' ? APART : sym === '!' ? '' : sym === '|' ? '‖' : sym
        i += 2
        continue
      }
      i += word.length
      if (SILENT.test(word)) {
        skipSpaces()
        // \left. and \right. are empty delimiters
        if ((word === '\\left' || word === '\\right') && s[i] === '.') i++
        continue
      }
      if (word === '\\begin' || word === '\\end') {
        // an environment's name is not maths (nor an array's column list); its lines run on
        const [env, a] = group(s, i)
        i = word === '\\begin' && /^(?:array|tabular)\*?$/.test(env) ? group(s, a)[1] : a
        out += ' '
        continue
      }
      if (word === '\\frac' || word === '\\dfrac' || word === '\\tfrac') {
        const [num, a] = group(s, i)
        const [den, b] = group(s, a)
        out += `${FRAC_OPEN}${numerator(texToPlain(num))}/${denominator(texToPlain(den))}${FRAC_CLOSE}`
        i = b
        continue
      }
      if (word === '\\sqrt') {
        skipSpaces()
        let index = ''
        if (s[i] === '[') {
          const close = s.indexOf(']', i)
          index = texToPlain(close === -1 ? s.slice(i + 1) : s.slice(i + 1, close))
          i = close === -1 ? s.length : close + 1
        }
        const [arg, a] = group(s, i)
        const inner = texToPlain(arg)
        const root = `${index ? (script(index, SUPERSCRIPT) ?? `(${index})`) : ''}√${/^(?:\p{L}|\d+)$/u.test(inner) ? inner : `(${inner})`}`
        i = a
        // a power or a prime on the root is on all of it: "(√x)³", "(√x)′", as "√x³" reads as √(x³)
        if (/^ *[\^']/.test(s.slice(i))) {
          skipSpaces()
          out += `(${root})`
        } else out += root
        continue
      }
      if (TEXT_ARG.test(word) || FONT_ARG.test(word)) {
        const [arg, a] = group(s, i)
        out += TEXT_ARG.test(word) ? arg : texToPlain(arg)
        i = a
        continue
      }
      if (HIDDEN_ARG.test(word)) {
        i = group(s, i)[1]
        continue
      }
      if (OVER_ARG.test(word)) {
        const [arg, a] = group(s, group(s, i)[1])
        out += texToPlain(arg)
        i = a
        continue
      }
      if (word === '\\mathbb') {
        const [arg, a] = group(s, i)
        out += [...texToPlain(arg)].map((c) => DOUBLE_STRUCK[c] ?? c).join('')
        i = a
        continue
      }
      const accent = ACCENTS[word]
      if (accent !== undefined) {
        const [arg, a] = group(s, i)
        out += texToPlain(arg).replace(/[\p{L}\p{N}]/gu, (c) => `${c}${accent}`)
        i = a
        continue
      }
      if (word === '\\operatorname') {
        const [arg, a] = group(s, i)
        i = a
        named(texToPlain(arg))
        continue
      }
      const spaced = SPACED[word]
      if (spaced !== undefined) {
        out += ` ${spaced} `
        skipSpaces()
        continue
      }
      const symbol = SYMBOLS[word]
      if (symbol !== undefined) {
        out += symbol
        endWord()
        continue
      }
      // a function name, or a command this file doesn't know: its name, never run into the maths around it
      named(word.slice(1))
      continue
    }
    if (ch === "'") {
      out += '′'
      i++
      continue
    }
    if (ch === '^' || ch === '_') {
      const [arg, a] = group(s, i + 1)
      out += scriptOrCaret(arg, ch === '^' ? SUPERSCRIPT : SUBSCRIPT, ch)
      i = a
      continue
    }
    if (ch === '{' || ch === '}') {
      i++
      continue
    }
    if (ch === ' ') {
      // a power, an index or a prime sits on what is before it, spaced or not: "x ^{2}" is "x²", "(1/x)⁻¹"
      let j = i
      while (s[j] === ' ') j++
      if (s[j] === '^' || s[j] === '_' || s[j] === "'") {
        i = j
        continue
      }
    }
    out += ch === '~' || ch === '&' ? ' ' : ch
    i++
  }
  return closeFractions(out).replace(/′′′/g, '‴').replace(/′′/g, '″')
}

/**
 * A label shortened inside its maths ("Find $y = e^{3x…") has a $ with no partner, which the
 * markdown would show as a dollar sign before raw LaTeX: the maths is closed where it was cut.
 * Only a label shortened after its last $ (shorten() ends it with "…") was cut there; any other
 * lone $ is the markdown's literal dollar sign ("costs $5 a unit") and stays as it is.
 */
function closeCutMath(source: string): string {
  let count = 0
  let last = -1
  for (let k = 0; k < source.length; k++) {
    // \$ is a literal dollar sign (and a backslash in maths starts a command, never a $)
    if (source[k] === '\\') k++
    else if (source[k] === '$') {
      count++
      last = k
    }
  }
  if (count % 2 === 0) return source
  const cut = source.lastIndexOf('…')
  return cut > last ? `${source.slice(0, cut)}$${source.slice(cut)}` : source
}

type Leaf = Extract<InlineNode, { type: 'text' | 'math' | 'break' }>

/** A paragraph's text, maths and line breaks in order, bold and italic opened up. */
function leaves(nodes: InlineNode[]): Leaf[] {
  return nodes.flatMap((n) => (n.type === 'strong' || n.type === 'em' ? leaves(n.children) : [n]))
}

function walk(nodes: InlineNode[]): string {
  const all = leaves(nodes)
  /**
   * Display maths is a line of its own: kept apart from a formula or a line beside it, but read on
   * with the words of a sentence it stands in ("Then x = 1 so done", "Solve x² = 4 by hand").
   */
  const side = (k: number, step: 1 | -1): string => {
    let j = k + step
    for (let n = all[j]; n?.type === 'text' && n.value.trim() === ''; n = all[j]) j += step
    return all[j]?.type === 'text' ? ' ' : APART
  }
  return all
    .map((n, k) => {
      switch (n.type) {
        case 'text':
          return n.value
        case 'math':
          return n.display ? `${side(k, -1)}${readTex(n.latex)}${side(k, 1)}` : readTex(n.latex)
        case 'break':
          return APART
      }
    })
    .join('')
}

/**
 * Content markdown (text with $math$, **bold**, *italic*) as one line of plain text with readable
 * maths. Its lines and paragraphs stay apart as a formula's do: "f′(x) = 2x; g′(x) = 9x² - 1".
 */
export function mathTextToPlain(source: string): string {
  return apart(parseMathMarkdown(closeCutMath(source)).map(walk).join(APART))
}
