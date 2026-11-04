/**
 * Renders the content markdown subset ($inline$, $$display$$, **bold**, *italic*,
 * paragraphs) with KaTeX. Contract owned by the problem-UI builder.
 */
export interface MathTextProps {
  source: string
  /** render as block (paragraphs) instead of inline span */
  block?: boolean
  className?: string
}

export function MathText({ source, block, className }: MathTextProps) {
  const Tag = block ? 'div' : 'span'
  return <Tag className={className}>{source}</Tag>
}

/** Render a single LaTeX string (no markdown). */
export function Tex({ latex, display, className }: { latex: string; display?: boolean; className?: string }) {
  return (
    <span className={className} data-display={display ? 'true' : undefined}>
      {latex}
    </span>
  )
}
