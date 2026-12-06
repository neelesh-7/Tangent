/**
 * Powers typed in plain text, as in the video's chapter titles ("Example 1: y = e^(8x)",
 * "Example 4: √x = x^(1/2)", "a^x is multiplied by a factor"), shown as real superscripts:
 * `^(…)` raises what is inside the brackets (the brackets go), `^x` raises the next word.
 * Everything else stays as typed, and a word holding a power or a prime ("xe^(2x)", "f′(x)")
 * never splits across lines, as MathText keeps "f′(x)" together.
 *
 * Plain React, no KaTeX: for titles and labels that are plain text, never $…$ markdown.
 * The parsing (caretParts, hasCaret, caretToSpeech) lives in caret.ts.
 */
import { Fragment, type ReactNode } from 'react'
import { caretParts, PLAIN_MATH, type CaretPart } from './caret'

function renderParts(parts: CaretPart[]): ReactNode[] {
  const out: ReactNode[] = []
  let word: ReactNode[] = []
  let together = false
  const flush = () => {
    if (word.length === 0) return
    out.push(
      together ? (
        <span key={`w${out.length}`} className="whitespace-nowrap">
          {word}
        </span>
      ) : (
        <Fragment key={`w${out.length}`}>{word}</Fragment>
      ),
    )
    word = []
    together = false
  }
  parts.forEach((p, i) => {
    if (p.kind === 'sup') {
      // read out as "to the power …"; on screen and paper only the raised power shows
      word.push(
        <Fragment key={`s${i}`}>
          <span className="sr-only"> to the power </span>
          <sup>{renderParts(caretParts(p.text))}</sup>
        </Fragment>,
      )
      together = true
      return
    }
    for (const piece of p.text.split(/(\s+)/)) {
      if (!piece) continue
      if (/^\s+$/.test(piece)) {
        flush()
        out.push(piece)
      } else {
        word.push(piece)
        if (PLAIN_MATH.test(piece)) together = true
      }
    }
  })
  flush()
  return out
}

/** Plain text with its ^ powers raised (see the file's comment). */
export function CaretText({ text }: { text: string }) {
  return <>{renderParts(caretParts(text))}</>
}
