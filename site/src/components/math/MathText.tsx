/**
 * Renders the content markdown subset ($inline$, $$display$$, **bold**, *italic*,
 * paragraphs) with KaTeX. Contract owned by the problem-UI builder.
 *
 * XSS-safe: text is rendered as React text nodes (escaped); the only raw HTML
 * is KaTeX's output for the math, rendered with `trust: false` (Tex.tsx).
 */
import { Fragment, useMemo } from 'react'
import { parseMathMarkdown } from './markdown'
import { renderInline } from './renderInline'
import './math-text.css'

export { Tex, type TexProps } from './Tex'

export interface MathTextProps {
  source: string
  /** render as block (paragraphs) instead of inline span */
  block?: boolean
  className?: string
  /** render inline math in display style (full-size fractions), e.g. for answer choices */
  displayStyle?: boolean
}

export function MathText({ source, block, className, displayStyle }: MathTextProps) {
  const paragraphs = useMemo(() => parseMathMarkdown(source), [source])

  if (block) {
    return (
      <div className={['tg-mathtext space-y-3', className].filter(Boolean).join(' ')}>
        {paragraphs.map((p, i) => (
          <p key={i}>{renderInline(p, { displayStyle })}</p>
        ))}
      </div>
    )
  }

  return (
    <span className={['tg-mathtext', className].filter(Boolean).join(' ')}>
      {paragraphs.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {renderInline(p, { displayStyle })}
        </Fragment>
      ))}
    </span>
  )
}
