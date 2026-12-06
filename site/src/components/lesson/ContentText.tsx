/**
 * Content text that may hold powers typed with a caret, as a lesson's "I can …" goals do ("I can
 * find y″ for a product like xe^(2x)"): the power shows as a real superscript, on the lesson page as
 * on paper. Text with nothing to raise goes through MathText as before, so its $maths$, *emphasis*
 * and line breaks are unchanged; text with both $maths$ and a typed power keeps both (caretChunks
 * in caret.ts), laid out by MathText's own renderInline, so a full stop or bracket right against
 * the maths stays on its line ("… and $\ln x$.") as it does in MathText.
 */
import type { ReactNode } from 'react'
import { MathText } from '../math/MathText'
import type { InlineNode } from '../math/markdown'
import { renderInline } from '../math/renderInline'
import { caretChunks } from './caret'
import { CaretText } from './CaretText'

/** The private-use characters (U+E000 to U+F8FF) that stand in for held text (see holdPowers). */
const MARK = 0xe000
const LAST_MARK = 0xf8ff
const MARKS = /[\uE000-\uF8FF]/g

/**
 * renderInline lays the text out word by word (a word is what lies between spaces), so a bracketed
 * power with a space in it ("a^(ln g(x))") could reach CaretText cut in two, its caret left showing.
 * Each such power (the ones caretParts in caret.ts raises) is swapped for one mark character while
 * the words are laid out, and put back before CaretText draws them. A private-use character already
 * in the text is held too, as itself, so putting the powers back never turns it into one.
 */
function holdPowers(text: string, held: string[]): string {
  let out = ''
  let i = 0
  while (i < text.length) {
    const code = text.charCodeAt(i)
    if (code >= MARK && code <= LAST_MARK) {
      out += String.fromCharCode(MARK + held.length)
      held.push(text[i])
      i++
      continue
    }
    if (text[i] === '^' && i > 0 && /\S/.test(text[i - 1]) && text[i + 1] === '(') {
      let depth = 0
      let end = -1
      for (let j = i + 1; j < text.length && end < 0; j++) {
        if (text[j] === '(') depth++
        else if (text[j] === ')' && --depth === 0) end = j
      }
      const power = end > 0 ? text.slice(i, end + 1) : ''
      if (/\s/.test(power) && power.slice(2, -1).trim()) {
        out += String.fromCharCode(MARK + held.length)
        held.push(power)
        i = end + 1
        continue
      }
    }
    out += text[i]
    i++
  }
  return out
}

export function ContentText({ source }: { source: string }) {
  const chunks = caretChunks(source)
  if (!chunks) return <MathText source={source} />
  const held: string[] = []
  const nodes: InlineNode[] = chunks.map((c) =>
    c.kind === 'math' ? { type: 'math', latex: c.latex, display: false } : { type: 'text', value: holdPowers(c.text, held) },
  )
  const words = (value: string): ReactNode => <CaretText text={value.replace(MARKS, (m) => held[m.charCodeAt(0) - MARK] ?? m)} />
  return <span className="tg-mathtext">{renderInline(nodes, { text: words })}</span>
}
