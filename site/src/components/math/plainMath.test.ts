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
import { renderTex } from './katex'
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

describe('inline maths keeps the punctuation against it (no full stop alone on a line)', () => {
  /** The markup with each inline formula's KaTeX swapped for "[latex]", so the words around it can be read. */
  const read = (source: string, ...latex: string[]) =>
    latex.reduce((out, l) => out.split(`<span class="tg-tex">${renderTex(l)}</span>`).join(`[${l}]`), html(source))
  const TIE = '<span class="tg-tex-tie whitespace-nowrap">'

  it('holds the full stop after the maths on its line (the Two Cars worksheet, Q7 option A)', () => {
    const out = read('The paths meet at a right angle, so $c = \\sqrt{a^2+b^2} = 150$ km, not $a + b$.', 'c = \\sqrt{a^2+b^2} = 150', 'a + b')
    expect(out).toBe(`<span class="tg-mathtext">The paths meet at a right angle, so [c = \\sqrt{a^2+b^2} = 150] km, not ${TIE}[a + b].</span></span>`)
  })

  it('holds brackets, commas and a joined word to the maths, and leaves maths between spaces alone', () => {
    expect(read('the slope ($m$), the $x$-intercept, then $y = 2$, and $\\frac{dc}{dt}$;', 'm', 'x', 'y = 2', '\\frac{dc}{dt}')).toBe(
      `<span class="tg-mathtext">the slope ${TIE}([m]),</span> the ${TIE}[x]-intercept,</span> then ${TIE}[y = 2],</span> and ${TIE}[\\frac{dc}{dt}];</span></span>`,
    )
    expect(read('Use $a$ and $b$ here', 'a', 'b')).toBe('<span class="tg-mathtext">Use [a] and [b] here</span>')
  })

  it('lets a long formula keep its own line breaks (after its + or =) rather than hold its full stop', () => {
    const long = '\\frac{dV}{dt} = \\frac{1}{3}\\pi\\left(2rh\\frac{dr}{dt} + r^2\\frac{dh}{dt}\\right)'
    expect(read(`so $${long}$.`, long)).toBe(`<span class="tg-mathtext">so [${long}].</span>`)
    // a formula KaTeX cannot break anyway is held whatever its length
    const one = '\\frac{a + b + c + d + e + f}{g + h + i + j}'
    expect(read(`so $${one}$.`, one)).toBe(`<span class="tg-mathtext">so ${TIE}[${one}].</span></span>`)
  })

  it('never holds display maths, and holds inline maths in an answer choice’s display style too', () => {
    expect(html('so $$a + b$$.')).not.toContain('tg-tex-tie')
    const choice = renderToStaticMarkup(createElement(MathText, { source: '$a + b$.', displayStyle: true }))
    expect(choice).toContain(`${TIE}<span class="tg-tex">${renderTex('\\displaystyle a + b')}</span>.</span>`)
  })

  it('still wraps plain-text math words on their own, and keeps primes next to maths together', () => {
    expect(html('f′(x) is new')).toBe('<span class="tg-mathtext"><span class="whitespace-nowrap">f′(x)</span> is new</span>')
    expect(read('then f′($x$) again', 'x')).toBe(`<span class="tg-mathtext">then ${TIE}f′([x])</span> again</span>`)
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
