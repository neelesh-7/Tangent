/**
 * The content markdown subset ($inline$, $$display$$, **bold**, *italic*,
 * paragraphs) plus the notes' fill-in blanks, `[[word]]`:
 *  - screen: the word reads normally, with a subtle highlight;
 *  - blank (printable notes): a writing line instead of the word;
 *  - filled (printable notes): the word in the print accent colour.
 *
 * Same safety as MathText: text goes through React (escaped); only KaTeX output
 * is injected as HTML.
 */
import { Fragment, useMemo, type ReactNode } from 'react'
import { parseMathMarkdown, type InlineNode } from '../math/markdown'
import { Tex } from '../math/MathText'
import { cx } from '../ui/cx'
import { BLANK_OPEN, BLANK_TOKEN, markBlanks } from './notesText'
import './notes.css'

export type BlankMode = 'screen' | 'blank' | 'filled'

export interface NotesMarkdownProps {
  source: string
  mode?: BlankMode
  /** paragraphs (default) or one inline span */
  block?: boolean
  className?: string
}

function Blank({ word, mode }: { word: string; mode: BlankMode }) {
  if (mode === 'blank') {
    const width = Math.min(16, Math.max(5, Math.round(word.length * 0.62 + 2)))
    return (
      <span className="tg-blank-line" style={{ width: `${width}em` }}>
        <span className="sr-only">(blank)</span>
      </span>
    )
  }
  return <span className={mode === 'filled' ? 'tg-filled' : 'tg-fill'}>{word}</span>
}

function textWithBlanks(value: string, words: readonly string[], mode: BlankMode): ReactNode {
  if (!value.includes(BLANK_OPEN)) return value
  // split with a capture group: even entries are text, odd entries the blank's index
  const parts = value.split(new RegExp(BLANK_TOKEN.source))
  return parts.map((part, i) =>
    i % 2 === 0 ? (
      part ? <Fragment key={i}>{part}</Fragment> : null
    ) : (
      <Blank key={i} word={words[Number(part)] ?? ''} mode={mode} />
    ),
  )
}

function renderNodes(nodes: InlineNode[], words: readonly string[], mode: BlankMode): ReactNode[] {
  return nodes.map((node, i) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={i}>{textWithBlanks(node.value, words, mode)}</Fragment>
      case 'break':
        return <br key={i} />
      case 'math':
        return <Tex key={i} latex={node.latex} display={node.display} />
      case 'strong':
        return (
          <strong key={i} className="font-semibold">
            {renderNodes(node.children, words, mode)}
          </strong>
        )
      case 'em':
        return <em key={i}>{renderNodes(node.children, words, mode)}</em>
    }
  })
}

export function NotesMarkdown({ source, mode = 'screen', block = true, className }: NotesMarkdownProps) {
  const { paragraphs, words } = useMemo(() => {
    const marked = markBlanks(source)
    return { paragraphs: parseMathMarkdown(marked.md), words: marked.words }
  }, [source])

  if (block) {
    return (
      <div className={cx('tg-mathtext space-y-3', className)}>
        {paragraphs.map((p, i) => (
          <p key={i}>{renderNodes(p, words, mode)}</p>
        ))}
      </div>
    )
  }
  return (
    <span className={cx('tg-mathtext', className)}>
      {paragraphs.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? <br /> : null}
          {renderNodes(p, words, mode)}
        </Fragment>
      ))}
    </span>
  )
}
