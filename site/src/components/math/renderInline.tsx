/**
 * Lays out a run of inline content-markdown nodes (text, $maths$, **bold**, *italic*, line breaks)
 * as React nodes. Shared by MathText and the lesson notes (NotesMarkdown), so both keep a word on
 * one line where a browser would break it badly.
 *
 * XSS-safe: text goes through React (escaped); only KaTeX's output is injected, by Tex.
 */
import { Fragment, type ReactElement, type ReactNode } from 'react'
import { renderTex } from './katex'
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

/**
 * Inline maths up to this many symbols (about 11rem on a phone) is held on one line with the text
 * right against it. See canTie.
 */
const TIE_MAX_SYMBOLS = 14
const tieCache = new Map<string, boolean>()

/**
 * Whether inline maths may be held on one line with the text right against it ("$a + b$." or
 * "($x$)"). Holding it also holds KaTeX's own line breaks (after a + or = at the top level), so
 * maths that has any is held only while it is short enough for a phone's narrowest column: a long
 * formula keeps its breaks, and its full stop may still wrap.
 */
function canTie(latex: string): boolean {
  const hit = tieCache.get(latex)
  if (hit !== undefined) return hit
  const html = renderTex(latex, false)
  let ok = (html.match(/class="katex-base"/g)?.length ?? 1) <= 1
  if (!ok) {
    // how wide it is, roughly: the symbols KaTeX shows (its MathML, without the TeX annotation)
    const mathml = /<math[\s\S]*?<\/math>/.exec(html)?.[0] ?? ''
    const shown = mathml
      .replace(/<annotation[\s\S]*?<\/annotation>/g, '')
      .replace(/<[^>]*>/g, '')
      .replace(/&[#\w]+;/g, 'x')
      .replace(/[\s\u2061-\u2064]+/g, '')
    ok = [...shown].length <= TIE_MAX_SYMBOLS
  }
  if (tieCache.size >= 800) tieCache.clear()
  tieCache.set(latex, ok)
  return ok
}

type MathPart = { kind: 'math'; latex: string; element: ReactElement }
type WordPart = { kind: 'text'; value: string } | MathPart

/**
 * Lays out a run of inline nodes, keeping a word on one line where a browser would break it badly.
 * A word is what lies between spaces, maths included:
 *  - inline maths with text right against it ("$a + b$." or "($x$)" or "$x$-intercept"): Chrome may
 *    break straight after or before KaTeX's boxes, which left a full stop alone on the next line;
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
    const maths = parts.filter((p): p is MathPart => p.kind === 'math')
    if (parts.length > 1 && maths.length > 0 && maths.every((p) => canTie(p.latex))) {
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
        word.push({ kind: 'math', latex, element: <Tex key={key++} latex={latex} /> })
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
