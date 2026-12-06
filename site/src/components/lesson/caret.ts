/**
 * Powers typed in plain text, as in the video's chapter titles ("Example 1: y = e^(8x)",
 * "Example 4: √x = x^(1/2)", "a^x is multiplied by a factor"): `^(…)` raises what is inside
 * the brackets (the brackets go), `^x` raises the next word. CaretText.tsx draws them as real
 * superscripts; caretToSpeech gives the words a screen reader should hear. caretChunks finds the
 * powers in content text that may also hold $maths$ (ContentText.tsx).
 */
import { splitMath } from '../math/markdown'

export type CaretPart = { kind: 'text'; text: string } | { kind: 'sup'; text: string }

/** Primes and superscripts typed as plain text, as in "f′(x)", "y″" or "f⁽³⁾(x)" (MathText's set). */
export const PLAIN_MATH = /[′″‴⁽⁾⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻]/

/** The power that starts at `start` (just after a ^): a bracketed group, or one signed word. */
function readPower(text: string, start: number): { power: string; end: number } | null {
  if (text[start] === '(') {
    let depth = 0
    for (let j = start; j < text.length; j++) {
      if (text[j] === '(') depth++
      else if (text[j] === ')' && --depth === 0) {
        const power = text.slice(start + 1, j)
        return power.trim() ? { power, end: j + 1 } : null
      }
    }
    return null
  }
  const word = /^[-−]?[\p{L}\p{N}]+/u.exec(text.slice(start))
  return word ? { power: word[0], end: start + word[0].length } : null
}

/** Splits plain text at its ^ powers. A ^ with nothing before it, or no power after it, stays as typed. */
export function caretParts(text: string): CaretPart[] {
  const out: CaretPart[] = []
  let plain = ''
  let i = 0
  while (i < text.length) {
    const read = text[i] === '^' && i > 0 && /\S/.test(text[i - 1]) ? readPower(text, i + 1) : null
    if (read) {
      if (plain) out.push({ kind: 'text', text: plain })
      plain = ''
      out.push({ kind: 'sup', text: read.power })
      i = read.end
    } else {
      plain += text[i]
      i++
    }
  }
  if (plain) out.push({ kind: 'text', text: plain })
  return out
}

/** True when the text has a ^ power to raise. */
export function hasCaret(text: string): boolean {
  return caretParts(text).some((p) => p.kind === 'sup')
}

/** The text as it is read out: "y = e^(8x)" is "y = e to the power 8x" (the wording of math/speech.ts). */
export function caretToSpeech(text: string): string {
  return caretParts(text)
    .map((p) => (p.kind === 'sup' ? ` to the power ${caretToSpeech(p.text)}` : p.text))
    .join('')
}

/** A piece of content text (a goal, a summary): $inline maths$, or plain words that may hold ^ powers. */
export type ContentChunk = { kind: 'math'; latex: string } | { kind: 'text'; text: string }

/**
 * Content markdown cut into its inline maths and its plain words, when the words hold a ^ power to
 * raise ("I can find y″ for a product like xe^(2x)"). A ^ inside $…$ is the maths' own and never
 * counts. Null when there is nothing to raise, or when the words use more of the markdown than
 * plain text ($$display$$, *emphasis*, line breaks or escapes): MathText then draws it all as before.
 */
export function caretChunks(source: string): ContentChunk[] | null {
  const segments = splitMath(source)
  if (!segments.some((s) => s.type === 'text' && hasCaret(s.value))) return null
  // splitMath leaves an escape as "\*", and "\$" as a NUL-wrapped mark
  if (segments.some((s) => (s.type === 'math' ? s.display : /[*\n\\]/.test(s.value) || s.value.includes('\u0000')))) return null
  return segments.map((s) => (s.type === 'math' ? { kind: 'math', latex: s.latex } : { kind: 'text', text: s.value }))
}
