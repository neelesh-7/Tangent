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

function power(exp: string): string {
  const spoken = texToSpeech(exp).trim()
  if (spoken === '2') return ' squared '
  if (spoken === '3') return ' cubed '
  return ` to the power ${spoken} `
}

export function texToSpeech(tex: string): string {
  let out = ''
  let i = 0
  const s = tex.replace(/\\left|\\right|\\displaystyle|\\(?:no)?limits/g, '').replace(/\\[,;:! ]/g, ' ')
  while (i < s.length) {
    const ch = s[i]
    if (s.startsWith('\\frac', i) || s.startsWith('\\dfrac', i) || s.startsWith('\\tfrac', i)) {
      i += s.startsWith('\\frac', i) ? 5 : 6
      const [num, a] = group(s, i)
      const [den, b] = group(s, a)
      out += ` ${texToSpeech(num).trim()} over ${texToSpeech(den).trim()} `
      i = b
      continue
    }
    if (s.startsWith('\\sqrt', i)) {
      const [arg, a] = group(s, i + 5)
      out += ` square root of ${texToSpeech(arg).trim()} `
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
        i += m[0].length
        continue
      }
      i += 2
      continue
    }
    if (ch === '^') {
      const [exp, a] = group(s, i + 1)
      out += power(exp)
      i = a
      continue
    }
    if (ch === '_') {
      const [sub, a] = group(s, i + 1)
      out += ` sub ${texToSpeech(sub).trim()} `
      i = a
      continue
    }
    if (ch === "'") {
      out += ' prime '
      i++
      continue
    }
    if (ch === '(' && /[a-zA-Z]\s*'*\s*$/.test(out.replace(/ prime $/, "'"))) {
      out += ' of ('
      i++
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
    else out += ch
    i++
  }
  return out.replace(/\s+/g, ' ')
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
  return parseMathMarkdown(source)
    .map(inlineToSpeech)
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,?!])/g, '$1')
    .trim()
}
