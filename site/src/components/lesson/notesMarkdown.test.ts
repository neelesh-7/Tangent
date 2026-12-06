/**
 * The lesson notes lay out their paragraphs with MathText's renderInline, so a full stop or comma
 * right after inline maths stays on the maths' line there too (w0-practice-content/worksheet-orphan-period),
 * and a blank inside such a word still shows as the word, a writing line or the filled word.
 * Rendered to static markup: no DOM.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { renderTex } from '../math/katex'
import { NotesMarkdown, type BlankMode } from './NotesMarkdown'

const TIE = '<span class="tg-tex-tie whitespace-nowrap">'

/** The notes' markup with each inline formula's KaTeX swapped for "[latex]", so the words around it can be read. */
const read = (source: string, mode: BlankMode, ...latex: string[]) =>
  latex.reduce(
    (out, l) => out.split(`<span class="tg-tex">${renderTex(l)}</span>`).join(`[${l}]`),
    renderToStaticMarkup(createElement(NotesMarkdown, { source, mode })),
  )

describe('lesson notes keep the punctuation against inline maths (no full stop alone on a line)', () => {
  it('holds the comma and the full stop after the maths on its line', () => {
    expect(read('So $V = \\pi r^2 h$, and $h = 2r$.', 'screen', 'V = \\pi r^2 h', 'h = 2r')).toContain(
      `<p>So ${TIE}[V = \\pi r^2 h],</span> and ${TIE}[h = 2r].</span></p>`,
    )
  })

  it('holds brackets to the maths, and leaves maths between spaces and display maths alone', () => {
    expect(read('the slope ($m$) of $y = mx + b$ here', 'screen', 'm', 'y = mx + b')).toContain(
      `<p>the slope ${TIE}([m])</span> of [y = mx + b] here</p>`,
    )
    expect(read('so $$a + b$$.', 'screen')).not.toContain('tg-tex-tie')
  })

  it('shows a blank inside a held word as the word, the filled word or a writing line', () => {
    const source = 'Where it crosses, the $x$-[[intercept]], is a root.'
    expect(read(source, 'screen', 'x')).toContain(`<p>Where it crosses, the ${TIE}[x]-<span class="tg-fill">intercept</span>,</span> is a root.</p>`)
    expect(read(source, 'filled', 'x')).toContain(`${TIE}[x]-<span class="tg-filled">intercept</span>,</span> is a root.`)
    expect(read(source, 'blank', 'x')).toContain(
      `${TIE}[x]-<span class="tg-blank-line" style="width:8em"><span class="sr-only">(blank)</span></span>,</span> is a root.`,
    )
  })

  it('keeps text without maths, and blanks in it, as before', () => {
    expect(read('The [[derivative]] gives the slope.', 'screen')).toContain('<p>The <span class="tg-fill">derivative</span> gives the slope.</p>')
  })
})
