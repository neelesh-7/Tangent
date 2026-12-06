/**
 * One LaTeX string rendered with KaTeX (no markdown). MathText.tsx re-exports it, so it is
 * imported from there everywhere else.
 *
 * XSS-safe: the only raw HTML is KaTeX's output, rendered with `trust: false` (katex.ts).
 */
import { useMemo, useRef } from 'react'
import { renderTex } from './katex'
import { useScrollCue } from './scrollCue'
import './scroll-cue.css'

export interface TexProps {
  latex: string
  display?: boolean
  className?: string
}

/** Render a single LaTeX string (no markdown). */
export function Tex({ latex, display, className }: TexProps) {
  const html = useMemo(() => renderTex(latex, Boolean(display)), [latex, display])
  const ref = useRef<HTMLSpanElement>(null)
  // a line too wide for its box scrolls inside it: fade the edge while more is hidden (scrollCue.ts)
  useScrollCue(ref, html)
  if (display) {
    return (
      <span
        ref={ref}
        className={['tg-tex-display block max-w-full overflow-x-auto overflow-y-hidden', className].filter(Boolean).join(' ')}
        data-display="true"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }
  return <span ref={ref} className={['tg-tex', className].filter(Boolean).join(' ')} dangerouslySetInnerHTML={{ __html: html }} />
}
