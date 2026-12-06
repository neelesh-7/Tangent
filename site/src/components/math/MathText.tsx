/**
 * Renders the content markdown subset ($inline$, $$display$$, **bold**, *italic*,
 * paragraphs) with KaTeX. Contract owned by the problem-UI builder.
 *
 * XSS-safe: text is rendered as React text nodes (escaped); the only raw HTML
 * is KaTeX's output for the math, rendered with `trust: false` (Tex.tsx).
 */
import { Fragment, useMemo } from 'react'
import { parseMathMarkdown, type InlineNode } from './markdown'
import { renderInline } from './renderInline'
import { mathTextToSpeech } from './speech'
import './math-text.css'

export { Tex, type TexProps } from './Tex'

export interface MathTextProps {
  source: string
  /** render as block (paragraphs) instead of inline span */
  block?: boolean
  className?: string
  /** render inline math in display style (full-size fractions), e.g. for answer choices */
  displayStyle?: boolean
  /**
   * For text inside a name the browser builds from the content (a button, a heading): Chrome leaves
   * KaTeX's MathML out of such a name ("Didn't cancel the" for "Didn't cancel the $x$"). With maths
   * in the text, the shown text is hidden from screen readers and its words (speech.ts) are read instead.
   */
  spoken?: boolean
}

const hasMath = (nodes: InlineNode[]): boolean =>
  nodes.some((n) => n.type === 'math' || ((n.type === 'strong' || n.type === 'em') && hasMath(n.children)))

export function MathText({ source, block, className, displayStyle, spoken }: MathTextProps) {
  const paragraphs = useMemo(() => parseMathMarkdown(source), [source])
  const words = spoken && paragraphs.some(hasMath) ? mathTextToSpeech(source) : null
  const hidden = words !== null ? true : undefined

  const shown = block ? (
    <div className={['tg-mathtext space-y-3', className].filter(Boolean).join(' ')} aria-hidden={hidden}>
      {paragraphs.map((p, i) => (
        <p key={i}>{renderInline(p, { displayStyle })}</p>
      ))}
    </div>
  ) : (
    <span className={['tg-mathtext', className].filter(Boolean).join(' ')} aria-hidden={hidden}>
      {paragraphs.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {renderInline(p, { displayStyle })}
        </Fragment>
      ))}
    </span>
  )

  if (words === null) return shown
  return (
    <>
      {shown}
      <span className="sr-only">{words}</span>
    </>
  )
}
