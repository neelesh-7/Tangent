/**
 * Lays out a run of inline content-markdown nodes (text, $maths$, **bold**, *italic*, line breaks)
 * as React nodes. Shared by MathText and the lesson notes (NotesMarkdown), so both keep a word on
 * one line where a browser would break it badly.
 *
 * XSS-safe: text goes through React (escaped); only KaTeX's output is injected, by Tex.
 */
import { Fragment, type ReactElement, type ReactNode } from 'react'
import type { InlineNode } from './markdown'
import { Tex } from './Tex'
import './math-text.css'

export interface InlineOptions {
  /** inline maths in display style (full-size fractions), as in answer choices */
  displayStyle?: boolean
  /** how a run of text is shown (the notes turn their blanks into words or writing lines); as it is by default */
  text?: (value: string) => ReactNode
}

const DISPLAY_STYLE = '\\displaystyle '

/** Primes and superscripts typed as plain text, as in "f′(x)", "y″" or "f⁽³⁾(x)". */
const PLAIN_MATH = /[′″‴⁽⁾⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻]/

type MathPart = { kind: 'math'; element: ReactElement }
type WordPart = { kind: 'text'; value: string } | MathPart

/**
 * Lays out a run of inline nodes, keeping a word on one line where a browser would break it badly.
 * A word is what lies between spaces, maths included:
 *  - inline maths with text right against it ("$a + b$." or "($x$)" or "$x$-intercept"): Chrome may
 *    break straight after or before KaTeX's boxes, which left a full stop alone on the next line.
 *    Inside the tie the formula keeps KaTeX's own line breaks (after a top-level + or =,
 *    math-text.css), so a long one still fits a phone's column. What the tie always holds: a full
 *    stop, comma or closing bracket after the formula, and a bracket before it. A trailing word
 *    ("-intercept", "s") holds only when the formula ends in a plain glyph ("$x$-intercept"); after
 *    a raised or stacked end (a power, root or fraction) it may wrap to the next line on its own.
 *    No content has that shape today; a word joiner (U+2060) between the two would hold it;
 *  - plain-text maths such as "f′(x)": a browser may break between a prime and the bracket after it
 *    ("f′" / "(x)" on a narrow phone).
 * Each such word gets a no-wrap span; everything else is returned as it is, plain text as one string
 * (or as options.text shows it).
 */
export function renderInline(nodes: InlineNode[], options: InlineOptions = {}): ReactNode[] {
  const { displayStyle = false, text: showText } = options
  const out: ReactNode[] = []
  let text = ''
  let word: WordPart[] = []
  let key = 0

  const show = (value: string): ReactNode => (showText ? <Fragment key={key++}>{showText(value)}</Fragment> : value)
  const flush = () => {
    if (text) out.push(show(text))
    text = ''
  }
  const emit = (node: ReactNode) => {
    flush()
    out.push(node)
  }
  const plain = (value: string) => {
    if (PLAIN_MATH.test(value))
      emit(
        <span key={key++} className="whitespace-nowrap">
          {show(value)}
        </span>,
      )
    else text += value
  }
  const endWord = () => {
    const parts = word
    word = []
    if (parts.length === 0) return
    if (parts.length > 1 && parts.some((p) => p.kind === 'math')) {
      emit(
        <span key={key++} className="tg-tex-tie whitespace-nowrap">
          {parts.map((p) => (p.kind === 'math' ? p.element : show(p.value)))}
        </span>,
      )
      return
    }
    for (const p of parts) {
      if (p.kind === 'math') emit(p.element)
      else plain(p.value)
    }
  }
  const addText = (value: string) => {
    const last = word[word.length - 1]
    if (last?.kind === 'text') last.value += value
    else word.push({ kind: 'text', value })
  }

  for (const node of nodes) {
    switch (node.type) {
      case 'text':
        for (const part of node.value.split(/(\s+)/)) {
          if (!part) continue
          if (/^\s/.test(part)) {
            endWord()
            text += part
          } else addText(part)
        }
        break
      case 'math': {
        if (node.display) {
          endWord()
          emit(<Tex key={key++} latex={node.latex} display />)
          break
        }
        const latex = displayStyle ? DISPLAY_STYLE + node.latex : node.latex
        word.push({ kind: 'math', element: <Tex key={key++} latex={latex} /> })
        break
      }
      case 'break':
        endWord()
        emit(<br key={key++} />)
        break
      case 'strong':
        endWord()
        emit(
          <strong key={key++} className="font-semibold">
            {renderInline(node.children, options)}
          </strong>,
        )
        break
      case 'em':
        endWord()
        emit(<em key={key++}>{renderInline(node.children, options)}</em>)
        break
    }
  }
  endWord()
  flush()
  return out
}
