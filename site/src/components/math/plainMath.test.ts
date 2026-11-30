/**
 * Plain-text math such as "f′(x)" in lesson goals must not break across lines on a narrow phone
 * (a browser may break between the prime and the bracket), and the Up next card's facts wrap
 * between their " · " parts instead of being cut off. Rendered to static markup: no DOM.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import upNextSource from '../lesson/UpNextBar.tsx?raw'
import accountFormSource from '../account/AccountForm.tsx?raw'
import { MathText } from './MathText'

const html = (source: string) => renderToStaticMarkup(createElement(MathText, { source }))
const NOWRAP = /<span class="whitespace-nowrap">([^<]*)<\/span>/g

describe('plain-text math stays together', () => {
  it('wraps each word holding a prime or superscript in a no-wrap span', () => {
    const out = html('I can identify f(x) and g(x) by the brackets and take the two primes f′(x) and g′(x) first.')
    expect([...out.matchAll(NOWRAP)].map((m) => m[1])).toEqual(['f′(x)', 'g′(x)'])
    // the words around them, and the spaces between, are unchanged
    expect(out.replace(NOWRAP, '$1')).toContain('take the two primes f′(x) and g′(x) first.')
  })

  it('keeps nested brackets, double primes and superscripts whole', () => {
    expect([...html('find f′(g(x)) by putting g(x) in for x').matchAll(NOWRAP)].map((m) => m[1])).toEqual(['f′(g(x))'])
    expect([...html('as d²y/dx², y″, f″(x) or f⁽³⁾(x), with').matchAll(NOWRAP)].map((m) => m[1])).toEqual(['d²y/dx²,', 'y″,', 'f″(x)', 'f⁽³⁾(x),'])
  })

  it('leaves text without plain math exactly as before', () => {
    expect(html('Use the power rule on each term.')).toBe('<span class="tg-mathtext">Use the power rule on each term.</span>')
  })

  it('leaves $…$ math to KaTeX', () => {
    const out = html("Take $f'(x)$ first.")
    expect(out).not.toMatch(NOWRAP)
    expect(out).toContain('katex')
  })
})

describe('Up next facts and the sign-in tabs on a 320 px phone', () => {
  it('the Up next facts are not truncated: each " · " part is a no-wrap span', () => {
    expect(upNextSource).toMatch(/step\.meta\.split\(' · '\)/)
    expect(upNextSource).not.toMatch(/truncate[^"]*">\{step\.meta\}/)
  })

  it('the account tabs use less side padding on a phone so "Create account" fits its pill on one line', () => {
    expect(accountFormSource).toMatch(/min-h-11 rounded-full px-1\.5 [^']*whitespace-nowrap[^']*min-\[360px\]:px-2[^']*sm:px-3/)
  })
})
