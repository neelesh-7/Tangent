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
import reviewPageSource from '../../pages/ReviewPage.tsx?raw'

// math-text.css is handed over empty by vitest (vite.config.ts), so it is read from disk; src is
// type-checked with vite/client's types only, so fs loads untyped (as in scrollCue.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const mathTextCss = fs.readFileSync(new URL('./math-text.css', import.meta.url), 'utf8')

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

  it('holds the full stop of a long formula too, which keeps its own line breaks inside the tie', () => {
    const long = '\\frac{dV}{dt} = \\frac{1}{3}\\pi\\left(2rh\\frac{dr}{dt} + r^2\\frac{dh}{dt}\\right)'
    expect(read(`so $${long}$.`, long)).toBe(`<span class="tg-mathtext">so ${TIE}[${long}].</span></span>`)
    // the implicit differentiation worksheet, question 3: wider than a 320 px phone's column in text-lg
    const stem = 'xy^2 - 2y^2 + 6 = -x'
    expect(read(`Given $${stem}$. Find $y$.`, stem, 'y')).toBe(`<span class="tg-mathtext">Given ${TIE}[${stem}].</span> Find ${TIE}[y].</span></span>`)
    const one = '\\frac{a + b + c + d + e + f}{g + h + i + j}'
    expect(read(`so $${one}$.`, one)).toBe(`<span class="tg-mathtext">so ${TIE}[${one}].</span></span>`)
  })

  it('lets the formula in a tie break where KaTeX breaks it, but never before the text against it', () => {
    // inside the no-wrap tie the formula wraps again (after a top-level + or =). Chrome takes the break
    // after a box from the box's parent, so the last box is inline and its own no-wrap holds the full stop.
    const css = mathTextCss.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).toMatch(/\.tg-tex-tie > \.tg-tex \{\s*white-space: normal;\s*\}/)
    expect(css).toMatch(/\.tg-tex-tie > \.tg-tex \.katex-html > \.katex-base:last-child \{\s*display: inline;\s*\}/)
    // set on the formula's span, never on .katex: a list that holds its formulas whole (the Review page's mistakes) still does
    expect(css).not.toMatch(/\.tg-tex-tie[^{]*\.katex\s*\{/)
    expect(reviewPageSource).toContain('[&_.katex]:whitespace-nowrap')
  })

  it('keeps a tie on one line inside a place that keeps to one line (a truncated bar label)', () => {
    // the rules above are unlayered, so without these a tie inside a truncate or no-wrap ancestor (the
    // admin mistake bars' "Subtracted in the wrong order ($fg' - f'g$)") broke onto a second line there
    const css = mathTextCss.replace(/\/\*[\s\S]*?\*\//g, '')
    const ONE_LINE = String.raw`:is\(\.truncate, \.whitespace-nowrap, \.text-nowrap\) \.tg-tex-tie > \.tg-tex`
    const nowrap = new RegExp(String.raw`${ONE_LINE} \{\s*white-space: nowrap;\s*\}`)
    const inlineBlock = new RegExp(String.raw`${ONE_LINE} \.katex-html > \.katex-base:last-child \{\s*display: inline-block;\s*\}`)
    expect(css).toMatch(nowrap)
    expect(css).toMatch(inlineBlock)
    // after the rules they undo (they also outrank them), and a descendant selector, so the tie's own class never matches
    expect(css.search(nowrap)).toBeGreaterThan(css.search(/\.tg-tex-tie > \.tg-tex \{\s*white-space: normal;/))
    expect(css.search(inlineBlock)).toBeGreaterThan(css.search(/\.katex-base:last-child \{\s*display: inline;/))
    expect(css).not.toMatch(/\.whitespace-nowrap\.tg-tex-tie|\.tg-tex-tie\.whitespace-nowrap/)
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
