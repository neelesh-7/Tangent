import { describe, expect, it } from 'vitest'
import { markdownToPlainText, parseMathMarkdown } from './markdown'

describe('parseMathMarkdown', () => {
  it('splits inline and display math', () => {
    expect(parseMathMarkdown('Find $f\'(x)$ if $$f(x) = x^2$$')).toEqual([
      [
        { type: 'text', value: 'Find ' },
        { type: 'math', latex: "f'(x)", display: false },
        { type: 'text', value: ' if ' },
        { type: 'math', latex: 'f(x) = x^2', display: true },
      ],
    ])
  })

  it('handles paragraphs and line breaks', () => {
    expect(parseMathMarkdown('one\ntwo\n\nthree')).toEqual([
      [{ type: 'text', value: 'one' }, { type: 'break' }, { type: 'text', value: 'two' }],
      [{ type: 'text', value: 'three' }],
    ])
  })

  it('parses bold and italic, including around math', () => {
    expect(parseMathMarkdown('**Power rule:** *if* **$x^n$**')).toEqual([
      [
        { type: 'strong', children: [{ type: 'text', value: 'Power rule:' }] },
        { type: 'text', value: ' ' },
        { type: 'em', children: [{ type: 'text', value: 'if' }] },
        { type: 'text', value: ' ' },
        { type: 'strong', children: [{ type: 'math', latex: 'x^n', display: false }] },
      ],
    ])
  })

  it('leaves spaced asterisks and unmatched delimiters literal', () => {
    expect(parseMathMarkdown('2 * 3 * 4 and **open')).toEqual([[{ type: 'text', value: '2 * 3 * 4 and **open' }]])
  })

  it('supports escaped dollars and asterisks', () => {
    expect(parseMathMarkdown('It costs \\$5 and \\*not italic\\*')).toEqual([[{ type: 'text', value: 'It costs $5 and *not italic*' }]])
    expect(parseMathMarkdown('$a \\$ b$')).toEqual([[{ type: 'math', latex: 'a \\$ b', display: false }]])
  })

  it('treats an unterminated dollar as text and never spans paragraphs with inline math', () => {
    expect(parseMathMarkdown('costs $5')).toEqual([[{ type: 'text', value: 'costs $5' }]])
    expect(parseMathMarkdown('a $x\n\ny$ b')).toEqual([[{ type: 'text', value: 'a $x' }], [{ type: 'text', value: 'y$ b' }]])
  })

  it('keeps HTML as plain text', () => {
    expect(parseMathMarkdown('<img src=x onerror=alert(1)>')).toEqual([[{ type: 'text', value: '<img src=x onerror=alert(1)>' }]])
  })

  it('produces plain text', () => {
    expect(markdownToPlainText('**Find** $x$\n\nnow')).toBe('Find x now')
  })
})
