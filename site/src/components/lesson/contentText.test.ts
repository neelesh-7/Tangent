/**
 * The lesson goals on the lesson page raise a power typed with a caret, as the printed goals do
 * (the page showed "I can find y″ for a product like xe^(2x)" and "I can break a^(ln g(x)) …" with the
 * caret), while a goal written with $maths$ draws exactly as before.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import { renderTex } from '../math/katex'
import { MathText } from '../math/MathText'
import { caretChunks } from './caret'
import { ContentText } from './ContentText'
import { LessonGoals } from './LessonGoals'

const lessons = courses.flatMap((c) => c.units.flatMap((u) => u.lessons))
const text = (source: string) => renderToStaticMarkup(createElement(ContentText, { source }))
const goals = (list: readonly string[]) => renderToStaticMarkup(createElement(LessonGoals, { goals: list }))
/** What the page shows: no tags, no screen-reader-only words, no KaTeX MathML (its TeX source). */
const shown = (markup: string) =>
  markup
    .replace(/<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, '')
    .replace(/<span class="sr-only">[^<]*<\/span>/g, '')
    .replace(/<[^>]+>/g, '')

describe('caretChunks', () => {
  it('cuts the words from the maths only when the words hold a power', () => {
    expect(caretChunks('I can find y″ for a product like xe^(2x).')).toEqual([{ kind: 'text', text: 'I can find y″ for a product like xe^(2x).' }])
    expect(caretChunks('I can differentiate $\\ln x$ and xe^(2x).')).toEqual([
      { kind: 'text', text: 'I can differentiate ' },
      { kind: 'math', latex: '\\ln x' },
      { kind: 'text', text: ' and xe^(2x).' },
    ])
  })

  it('leaves to MathText a power inside the maths, and words that use more markdown', () => {
    for (const source of ['I can find $x^2 + e^{3x}$.', 'I can find f′(x).', '*xe^(2x)* in italics', 'I can find $$x^2$$', 'two\nlines with e^x', 'a \\$5 bill and e^x']) {
      expect(caretChunks(source), source).toBeNull()
    }
  })
})

describe('the lesson goals on the lesson page', () => {
  it('found the goals typed with a power (the number e and aˣ lessons)', () => {
    const typed = lessons.flatMap((l) => l.goals ?? []).filter((g) => g.includes('^'))
    expect(typed).toEqual(expect.arrayContaining([expect.stringContaining('xe^(2x)'), expect.stringContaining('a^(ln g(x))')]))
  })

  it('raise the power as a superscript, read out as "to the power", with no caret left', () => {
    const lesson = lessons.find((l) => l.slug === 'the-number-e')
    const html = goals(lesson?.goals ?? [])
    expect(html).toContain('<sup>2x</sup>')
    expect(html).toContain('<span class="sr-only"> to the power </span>')
    expect(shown(html)).toContain('a product like xe2x, one term at a time.')
    expect(shown(goals(['I can break a^(ln g(x)) into three Leibniz fractions.']))).toContain('I can break aln g(x) into three Leibniz fractions.')
  })

  it('never show a caret in any goal of the course', () => {
    const all = lessons.flatMap((l) => l.goals ?? [])
    expect(all.length).toBeGreaterThan(20)
    expect(all.filter((g) => shown(goals([g])).includes('^'))).toEqual([])
  })

  it('draw a goal with nothing to raise exactly as MathText did, its $maths$ included', () => {
    for (const source of ['I can find f′(x).', 'I can find $\\frac{dy}{dx}$ for $x^2 + y^2 = 25$.', 'I can use the **chain rule**.']) {
      expect(text(source), source).toBe(renderToStaticMarkup(createElement(MathText, { source })))
    }
  })

  it('keep the maths typeset in a goal that also types a power', () => {
    const html = text('I can differentiate $\\ln x$ and xe^(2x).')
    expect(html).toContain('class="katex"')
    expect(html).toContain('<sup>2x</sup>')
    expect(shown(html)).not.toContain('^')
    expect(shown(html)).not.toContain('$')
  })
})

describe('a goal with both maths and a typed power keeps the punctuation against the maths', () => {
  /**
   * The markup with each inline formula's KaTeX swapped for "[latex]", as in plainMath.test.ts, and
   * without the empty comments React puts between two runs of text.
   */
  const read = (source: string, ...latex: string[]) =>
    latex.reduce((out, l) => out.split(`<span class="tg-tex">${renderTex(l)}</span>`).join(`[${l}]`), text(source).replaceAll('<!-- -->', ''))
  const TIE = '<span class="tg-tex-tie whitespace-nowrap">'

  it('holds the full stop after the maths on its line, as MathText does (no full stop alone)', () => {
    const out = read('I can find xe^(2x) and $\\ln x$.', '\\ln x')
    expect(out).toContain(`and ${TIE}[\\ln x].</span>`)
    expect(out).toContain('<sup>2x</sup>')
    // the same words without the typed power, through MathText, hold it the same way
    expect(renderToStaticMarkup(createElement(MathText, { source: 'I can find x and $\\ln x$.' }))).toContain(
      `${TIE}<span class="tg-tex">${renderTex('\\ln x')}</span>.</span>`,
    )
  })

  it('holds brackets and commas to the maths, and leaves maths between spaces alone', () => {
    const out = read('I can find the slope ($m$) of xe^(2x), then $y$ at $x = 0$, and $e$ here.', 'm', 'y', 'x = 0', 'e')
    expect(out).toContain(`slope ${TIE}([m])</span> of`)
    expect(out).toContain(`at ${TIE}[x = 0],</span> and [e] here.`)
    expect(out).toContain('then [y] at')
  })

  it('keeps a typed power with a space in it whole, beside a prime or right against the maths', () => {
    for (const [source, words] of [
      ['I can break a^(ln g′(x)) into $u$ and $v$.', 'I can break aln g′(x) into'],
      ['I can see that $y$=e^(ln x).', '=eln x.'],
      ['I can write $y$ = a^(ln x) and $e$.', '= aln x and'],
    ]) {
      const html = text(source)
      expect(shown(html), source).toContain(words)
      expect(shown(html), source).not.toContain('^')
      expect(html, source).toContain('<span class="sr-only"> to the power </span>')
    }
    expect(text('I can see that $y$=e^(ln x).')).toContain(TIE)
  })

  it('leaves a caret it does not raise as typed', () => {
    expect(shown(text('I can find e^(2 x and xe^(2x) with $y$.'))).toContain('e^(2 x and xe2x with')
  })

  it('leaves a private-use character in the words as typed, beside a held power', () => {
    const out = shown(text('I can break a^(ln x) into \uE000 and \uF8FF with $y$.'))
    expect(out).toContain('I can break aln x into \uE000 and \uF8FF with')
    expect(out).not.toContain('^')
  })
})
