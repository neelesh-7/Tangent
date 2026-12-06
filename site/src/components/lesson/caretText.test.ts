/**
 * Powers typed in plain text (the video's chapter titles, the notes' headings, the lesson goals) show
 * as real superscripts, never as caret notation beside typeset maths (edge-print, Dec 4:
 * "Video: 3:56 · Example 4: ln(xe^(2x))" printed with the caret).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import { CaretText } from './CaretText'
import { caretParts, caretToSpeech, hasCaret } from './caret'

const html = (text: string) => renderToStaticMarkup(createElement(CaretText, { text }))
/** What the page shows: the markup without its tags and without the screen-reader-only words. */
const shown = (markup: string) => markup.replace(/<span class="sr-only">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '')

describe('caretParts', () => {
  it('raises a bracketed power without its brackets, and a power of one word', () => {
    expect(caretParts('Example 1: y = e^(8x)')).toEqual([
      { kind: 'text', text: 'Example 1: y = e' },
      { kind: 'sup', text: '8x' },
    ])
    expect(caretParts('Example 4: y = ln(xe^(2x))')).toEqual([
      { kind: 'text', text: 'Example 4: y = ln(xe' },
      { kind: 'sup', text: '2x' },
      { kind: 'text', text: ')' },
    ])
    expect(caretParts('Example 4: √x = x^(1/2)')).toEqual([
      { kind: 'text', text: 'Example 4: √x = x' },
      { kind: 'sup', text: '1/2' },
    ])
    expect(caretParts('a^x is multiplied by a factor, ln a')).toEqual([
      { kind: 'text', text: 'a' },
      { kind: 'sup', text: 'x' },
      { kind: 'text', text: ' is multiplied by a factor, ln a' },
    ])
  })

  it('keeps brackets inside a power, and a minus at its start', () => {
    expect(caretParts('a^(ln g(x)) into fractions')[1]).toEqual({ kind: 'sup', text: 'ln g(x)' })
    expect(caretParts('16x^(−5/4)')[1]).toEqual({ kind: 'sup', text: '−5/4' })
    expect(caretParts('x^-1 and more')[1]).toEqual({ kind: 'sup', text: '-1' })
    expect(caretParts('e^(3x² + 7x) in Leibniz notation')).toEqual([
      { kind: 'text', text: 'e' },
      { kind: 'sup', text: '3x² + 7x' },
      { kind: 'text', text: ' in Leibniz notation' },
    ])
  })

  it('leaves a caret with no base, no power or an open bracket as typed', () => {
    for (const text of ['^2 on its own', 'x^ then', 'e^(2x is open', 'e^() empty', 'no powers at all: f′(x)']) {
      expect(caretParts(text), text).toEqual([{ kind: 'text', text }])
      expect(hasCaret(text)).toBe(false)
    }
  })
})

describe('caretToSpeech', () => {
  it('reads a power out as "to the power", as the spoken maths does', () => {
    expect(caretToSpeech('Example 1: y = e^(8x)')).toBe('Example 1: y = e to the power 8x')
    expect(caretToSpeech('y = ln(xe^(2x))')).toBe('y = ln(xe to the power 2x)')
    expect(caretToSpeech('The derivative of eˣ')).toBe('The derivative of eˣ')
  })
})

describe('CaretText', () => {
  it('shows the power as a superscript, read out as "to the power", with no caret left', () => {
    const out = html('Example 3: y = e^(3x² + 7x)')
    expect(out).toContain('<sup>')
    expect(shown(out)).toBe('Example 3: y = e3x² + 7x')
    expect(out).toContain('<span class="sr-only"> to the power </span>')
    expect(out).not.toContain('^')
  })

  it('keeps a word holding a power or a prime on one line', () => {
    const out = html('Example 5: y = xe^(2x), find y″')
    expect(out).toMatch(/<span class="whitespace-nowrap">xe<span class="sr-only"> to the power <\/span><sup>.*2x.*<\/sup>,<\/span>/)
    expect(out).toContain('<span class="whitespace-nowrap">y″</span>')
  })

  it('returns plain text as it is', () => {
    expect(html('Finding f(x + h)')).toBe('Finding f(x + h)')
  })

  it('leaves no caret in any title, chapter or goal of the course', () => {
    const lessons = courses.flatMap((c) => c.units.flatMap((u) => u.lessons))
    const texts = lessons.flatMap((l) => [
      l.title,
      ...(l.goals ?? []),
      ...(l.video?.chapters ?? []).map((c) => c.title),
      ...(l.notesDoc ?? []).flatMap((b) => (b.kind === 'section' || b.kind === 'rule' || b.kind === 'example' ? [b.title] : [])),
    ])
    const withCaret = texts.filter((t) => t.includes('^'))
    // the content does use the notation (the number e, ln, aˣ lessons), so this checks something
    expect(withCaret.length).toBeGreaterThan(5)
    expect(withCaret.filter((t) => shown(html(t)).includes('^'))).toEqual([])
  })
})
