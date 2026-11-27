/**
 * Renders the content markdown subset ($inline$, $$display$$, **bold**, *italic*,
 * paragraphs) with KaTeX. Contract owned by the problem-UI builder.
 *
 * XSS-safe: text is rendered as React text nodes (escaped); the only raw HTML
 * is KaTeX's output for the math, rendered with `trust: false`.
 */
import { Fragment, useMemo, type ReactNode } from 'react'
import { renderTex } from './katex'
import { parseMathMarkdown, type InlineNode } from './markdown'
import './math-text.css'

export interface MathTextProps {
  source: string
  /** render as block (paragraphs) instead of inline span */
  block?: boolean
  className?: string
  /** render inline math in display style (full-size fractions), e.g. for answer choices */
  displayStyle?: boolean
}

const DISPLAY_STYLE = '\\displaystyle '

/** Primes and superscripts typed as plain text, as in "f′(x)", "y″" or "f⁽³⁾(x)". */
const PLAIN_MATH = /[′″‴⁽⁾⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻]/

/**
 * Plain-text math such as "f′(x)" stays on one line: browsers may break between a prime and the
 * bracket after it ("f′" / "(x)" on a narrow phone). Each whitespace-separated word holding a prime
 * or superscript gets a no-wrap span; text without one is returned as it is.
 */
export function keepPlainMathTogether(text: string): ReactNode {
  if (!PLAIN_MATH.test(text)) return text
  return text.split(/(\s+)/).map((part, i) =>
    PLAIN_MATH.test(part) ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

function renderInline(nodes: InlineNode[], displayStyle = false): ReactNode[] {
  return nodes.map((node, i) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={i}>{keepPlainMathTogether(node.value)}</Fragment>
      case 'break':
        return <br key={i} />
      case 'math':
        return <Tex key={i} latex={displayStyle && !node.display ? DISPLAY_STYLE + node.latex : node.latex} display={node.display} />
      case 'strong':
        return (
          <strong key={i} className="font-semibold">
            {renderInline(node.children, displayStyle)}
          </strong>
        )
      case 'em':
        return <em key={i}>{renderInline(node.children, displayStyle)}</em>
    }
  })
}

export function MathText({ source, block, className, displayStyle }: MathTextProps) {
  const paragraphs = useMemo(() => parseMathMarkdown(source), [source])

  if (block) {
    return (
      <div className={['tg-mathtext space-y-3', className].filter(Boolean).join(' ')}>
        {paragraphs.map((p, i) => (
          <p key={i}>{renderInline(p, displayStyle)}</p>
        ))}
      </div>
    )
  }

  return (
    <span className={['tg-mathtext', className].filter(Boolean).join(' ')}>
      {paragraphs.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {renderInline(p, displayStyle)}
        </Fragment>
      ))}
    </span>
  )
}

export interface TexProps {
  latex: string
  display?: boolean
  className?: string
}

/** Render a single LaTeX string (no markdown). */
export function Tex({ latex, display, className }: TexProps) {
  const html = useMemo(() => renderTex(latex, Boolean(display)), [latex, display])
  if (display) {
    return (
      <span
        className={['tg-tex-display block max-w-full overflow-x-auto overflow-y-hidden', className].filter(Boolean).join(' ')}
        data-display="true"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }
  return <span className={['tg-tex', className].filter(Boolean).join(' ')} dangerouslySetInnerHTML={{ __html: html }} />
}
