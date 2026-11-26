/**
 * The home page quotes stay off the live site until the owner and the teacher approve the words
 * (QUOTES_APPROVED in src/config.ts); in development they show with a "Draft" label.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DRAFT_LABEL, QUOTES, quotesMode } from './quoteRule'
import { Quotes } from './Quotes'

const render = (approved: boolean, dev: boolean) => renderToStaticMarkup(createElement(Quotes, { approved, dev }))

describe('the quotes', () => {
  it('follow the approval rule', () => {
    expect(quotesMode(false, false)).toBe('hidden')
    expect(quotesMode(false, true)).toBe('draft')
    expect(quotesMode(true, false)).toBe('live')
    expect(quotesMode(true, true)).toBe('live')
  })

  it('render nothing at all on a production build until approved', () => {
    expect(render(false, false)).toBe('')
  })

  it('show in development with the draft label', () => {
    const html = render(false, true)
    expect(html).toContain(DRAFT_LABEL)
    expect(DRAFT_LABEL).toBe('Draft: hidden on the live site until approved')
    for (const q of QUOTES) expect(html).toContain(`“${q.text}”`)
  })

  it('show without the label once approved', () => {
    const html = render(true, false)
    expect(html).not.toContain(DRAFT_LABEL)
    expect(html).toContain('Neelesh, builds Tangent')
    expect(html).toContain('the teacher, teaches the lessons')
  })

  it('are the drafted words, signed with a first name and a role on Tangent', () => {
    expect(QUOTES.map((q) => `${q.name}, ${q.role}`)).toEqual(['Neelesh, builds Tangent', 'the teacher, teaches the lessons'])
    expect(QUOTES[0].text).toBe(
      'I built Tangent because I wanted one place where calculus finally made sense: watch it explained, try it yourself, and see exactly where you went wrong.',
    )
    expect(QUOTES[1].text).toBe('Every lesson starts with why the idea works, not just the steps. Once you understand the why, applying it gets a lot easier.')
    for (const q of QUOTES) expect(q.text + q.role).not.toMatch(/—/)
  })
})
