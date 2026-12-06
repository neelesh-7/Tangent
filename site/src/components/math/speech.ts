/**
 * Rough spoken form of the content markdown subset ($math$ + text), for
 * aria-labels where the browser can't compute a name from KaTeX's MathML
 * (e.g. a radio wrapped in a <label> that contains math). Covers what the
 * problem generators emit: fractions, powers, roots, primes, signs, brackets.
 */
import { parseMathMarkdown, type InlineNode } from './markdown'

const WORDS: Record<string, string> = {
  '\\pi': ' pi ',
  '\\theta': ' theta ',
  '\\infty': ' infinity ',
  '\\cdot': ' times ',
  '\\times': ' times ',
  '\\div': ' divided by ',
  '\\pm': ' plus or minus ',
  '\\le': ' less than or equal to ',
  '\\leq': ' less than or equal to ',
  '\\ge': ' greater than or equal to ',
  '\\geq': ' greater than or equal to ',
  '\\ne': ' not equal to ',
  '\\neq': ' not equal to ',
  '\\sin': ' sine ',
  '\\cos': ' cosine ',
  '\\tan': ' tangent ',
  '\\ln': ' natural log ',
  '\\log': ' log ',
  '\\to': ' approaches ',
  '\\Rightarrow': ' so ',
  '\\therefore': ' therefore ',
}

/** Reads `{...}` starting at s[i] === '{'; returns [content, indexAfter]. A bare token is read as one char. */
function group(s: string, i: number): [string, number] {
  if (s[i] !== '{') {
    if (s[i] === '\\') {
      const m = /^\\[a-zA-Z]+/.exec(s.slice(i))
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
  return [s.slice(i + 1), s.length]
}

/** Function names: a bracket straight after one is read "of (": \ln(3), \sin(x). */
const FUNCTION_WORDS = new Set(['\\ln', '\\log', '\\sin', '\\cos', '\\tan', '\\sec', '\\csc', '\\cot', '\\exp', '\\arcsin', '\\arccos', '\\arctan'])
/**
 * Letters the course uses as function names: f(x), g(x), h(x), P(x), V(t), and Leibniz's d(…). A
 * bracket after any other letter (x(…), e^{3x}(…)) or after an operator (· (…), = (…)) is a product or
 * a grouping, not "of". Any letter with a prime is a function too (y''(1)).
 */
const FUNCTION_LETTER = /^[dfghFGHPQRSV]$/

const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']

/**
 * A fraction's top or bottom that is read without saying where it ends: one number, letter or
 * constant (squared or cubed at most), a word in \text, or a Leibniz part ("dy", "d squared y",
 * "dx squared", "d of (3x)"). A fraction with anything longer says where it starts and ends: "the
 * fraction 5 over 2 square root of x, end fraction", never the same words as 5 over 2, times the
 * root ("5 over 2, times square root of x"). Any other power is longer too: "to the power 5" never
 * says where the power ends, so x to the power 5, over 2, and x to the power 5 over 2 would sound
 * the same.
 */
const PLAIN_POWER = String.raw`(?:\^(?:\{[23]\}|[23]))?`
const PLAIN_PARTS = [
  /^-?\d+(?:\.\d+)?$/,
  new RegExp(String.raw`^(?:[a-zA-Z]|\d+|\\pi|\\theta)${PLAIN_POWER}$`),
  /^\\(?:text|mathrm)\{[^{}]*\}$/,
  new RegExp(String.raw`^d${PLAIN_POWER}\s*(?:[a-zA-Z]${PLAIN_POWER})?$`),
  /^d\s*\(.*\)$/,
]
const isPlainPart = (tex: string): boolean => PLAIN_PARTS.some((re) => re.test(tex.trim()))

/** Whether s at i (after spaces) is a power: a power straight after a fraction is on all of it. */
const powerAt = (s: string, i: number): boolean => /^\s*\^/.test(s.slice(i))

/** d/dx and d²/dx² are an operator: a bracket after one is read "of (", never "times". */
const isLeibnizOperator = (numerator: string): boolean => /^d(?:\^\{?\d+\}?)?$/.test(numerator.trim())

/** Commands that start a factor: after a fraction, one is a product ("1 over 2, times square root of x"). */
const FACTOR_COMMANDS = new Set(['frac', 'dfrac', 'tfrac', 'sqrt', 'pi', 'theta', 'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'ln', 'log', 'exp', 'arcsin', 'arccos', 'arctan', 'lim'])

/** Whether s at i (after spaces) starts a factor: a number, a letter, a bracket, a root, a fraction or a function. */
function factorAt(s: string, i: number): boolean {
  let j = i
  while (s[j] === ' ') j++
  const ch = s[j]
  if (ch === undefined) return false
  if (/[a-zA-Z0-9(]/.test(ch)) return true
  const command = ch === '\\' ? /^\\([a-zA-Z]+)/.exec(s.slice(j)) : null
  return command ? FACTOR_COMMANDS.has(command[1] as string) : false
}

/** The words before a root's inside: \sqrt[3] is a cube root, \sqrt[5] a fifth root. */
function rootWords(index: string): string {
  const n = index.trim()
  if (n === '' || n === '2') return 'square root of'
  if (n === '3') return 'cube root of'
  const ordinal = /^\d+$/.test(n) ? ORDINALS[Number(n)] : ''
  return `${ordinal ? ordinal : `${texToSpeech(n).trim()}th`} root of`
}

function power(exp: string): string {
  // f^{(3)}(x) is the third derivative, not f cubed
  const order = /^\(\s*(\d+)\s*\)$/.exec(exp.trim())
  if (order) return ` ${ORDINALS[Number(order[1])] ?? `order ${order[1]}`} derivative `
  const spoken = texToSpeech(exp).trim()
  if (spoken === '2') return ' squared '
  if (spoken === '3') return ' cubed '
  return ` to the power ${spoken} `
}

export function texToSpeech(tex: string): string {
  let out = ''
  let i = 0
  // the last thing read was a function name (primes keep it): a bracket next is read "of ("
  let afterFunction = false
  const s = tex.replace(/\\left|\\right|\\displaystyle|\\(?:no)?limits/g, '').replace(/\\[,;:! ]/g, ' ')
  while (i < s.length) {
    const ch = s[i] as string
    if (ch === ' ') {
      out += ' '
      i++
      continue
    }
    if (ch === "'") {
      // a letter on its own with a prime is a function: 3f'(x), y''(1)
      if (/(^|[^a-zA-Z])[a-zA-Z]( prime )*\s*$/.test(out)) afterFunction = true
      out += ' prime '
      i++
      continue
    }
    if (ch === '(' && afterFunction) {
      out += ' of ('
      afterFunction = false
      i++
      continue
    }
    const wasFunction = afterFunction
    afterFunction = false
    if (s.startsWith('\\frac', i) || s.startsWith('\\dfrac', i) || s.startsWith('\\tfrac', i)) {
      i += s.startsWith('\\frac', i) ? 5 : 6
      const [num, a] = group(s, i)
      const [den, b] = group(s, a)
      const fraction = `${texToSpeech(num).trim()} over ${texToSpeech(den).trim()}`
      // a top or bottom of more than one thing says where the fraction starts and ends, and a factor
      // straight after it is a product: 5/(2√x) and (5/2)√x would otherwise sound the same. So does a
      // fraction with a power on it: (1/x)² is not 1/x²
      const plain = isPlainPart(num) && isPlainPart(den) && !powerAt(s, b)
      const words = plain ? fraction : `the fraction ${fraction}, end fraction`
      if (isLeibnizOperator(num)) {
        out += ` ${words} `
        afterFunction = true
      } else out += ` ${words}${factorAt(s, b) ? ', times' : ''} `
      i = b
      continue
    }
    if (s.startsWith('\\sqrt', i)) {
      // \sqrt[3]{x^{2}}: the index in square brackets names the root
      let at = i + 5
      let index = ''
      if (s[at] === '[') {
        const close = s.indexOf(']', at)
        index = s.slice(at + 1, close < 0 ? s.length : close)
        at = close < 0 ? s.length : close + 1
      }
      const [arg, a] = group(s, at)
      out += ` ${rootWords(index)} ${texToSpeech(arg).trim()} `
      i = a
      continue
    }
    if (s.startsWith('\\text', i) || s.startsWith('\\mathrm', i)) {
      const at = i + (s.startsWith('\\text', i) ? 5 : 7)
      const [arg, a] = group(s, at)
      out += ` ${arg} `
      i = a
      continue
    }
    if (s.startsWith('\\lim', i) && !/[a-zA-Z]/.test(s[i + 4] ?? '')) {
      // \lim_{h \to 0} → "the limit as h approaches 0 of"
      i += 4
      while (s[i] === ' ') i++
      if (s[i] === '_') {
        const [sub, a] = group(s, i + 1)
        out += ` the limit as ${texToSpeech(sub).trim()} of `
        i = a
      } else out += ' the limit of '
      continue
    }
    if (ch === '\\') {
      const m = /^\\[a-zA-Z]+/.exec(s.slice(i))
      if (m) {
        out += WORDS[m[0]] ?? ` ${m[0].slice(1)} `
        afterFunction = FUNCTION_WORDS.has(m[0])
        i += m[0].length
        continue
      }
      i += 2
      continue
    }
    if (ch === '^') {
      const [exp, a] = group(s, i + 1)
      out += power(exp)
      // \sin^2(x) is still the sine of x
      afterFunction = wasFunction
      i = a
      continue
    }
    if (ch === '_') {
      const [sub, a] = group(s, i + 1)
      out += ` sub ${texToSpeech(sub).trim()} `
      // \log_{3}(x) is still the log of x
      afterFunction = wasFunction
      i = a
      continue
    }
    if (ch === '{' || ch === '}') {
      i++
      continue
    }
    if (ch === '-') out += ' minus '
    else if (ch === '+') out += ' plus '
    else if (ch === '=') out += ' equals '
    else if (ch === '<') out += ' less than '
    else if (ch === '>') out += ' greater than '
    else if (ch === '(') out += ' ('
    else {
      out += ch
      // f(x) is "f of x", but only when the f is a name on its own, not the end of a word or number
      afterFunction = FUNCTION_LETTER.test(ch) && !/[a-zA-Z0-9]$/.test(out.slice(0, -1))
    }
    i++
  }
  return tidy(out)
}

/** One space between words, none inside a bracket's ends: "( minus 10 )" is read "(minus 10)". */
function tidy(spoken: string): string {
  return spoken.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')')
}

function inlineToSpeech(nodes: InlineNode[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
          return n.value
        case 'break':
          return ' '
        case 'math':
          return ` ${texToSpeech(n.latex)} `
        case 'strong':
        case 'em':
          return inlineToSpeech(n.children)
      }
    })
    .join('')
}

/** Spoken form of a content-markdown string (text with $math$). */
export function mathTextToSpeech(source: string): string {
  // maths is read with a space on each side, so punctuation and brackets in the text around it
  // ("Cancel every $h$: the limit", "($\ln x$)") are pulled back against it
  return tidy(parseMathMarkdown(source).map(inlineToSpeech).join(' '))
    .replace(/ ([.,;:?!])/g, '$1')
    .trim()
}
