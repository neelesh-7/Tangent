/**
 * The home page quote (the owner's, the only one) stays off the live site until he approves the
 * words (QUOTES_APPROVED in src/config.ts); in development it shows with a "Draft" label.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { QUOTES_APPROVED } from '../../config'
import { DRAFT_LABEL, QUOTE, quotesMode } from './quoteRule'
import { Quotes } from './Quotes'

const render = (approved: boolean, dev: boolean) => renderToStaticMarkup(createElement(Quotes, { approved, dev }))
const words = (text: string) => text.split(/\s+/).filter(Boolean).length

describe('the quote', () => {
  it('follows the approval rule, and is still a draft', () => {
    expect(quotesMode(false, false)).toBe('hidden')
    expect(quotesMode(false, true)).toBe('draft')
    expect(quotesMode(true, false)).toBe('live')
    expect(quotesMode(true, true)).toBe('live')
    expect(QUOTES_APPROVED).toBe(false)
  })

  it('renders nothing at all on a production build until approved', () => {
    expect(render(false, false)).toBe('')
  })

  it('shows in development with the draft label', () => {
    const html = render(false, true)
    expect(html).toContain(DRAFT_LABEL)
    expect(DRAFT_LABEL).toBe('Draft: hidden on the live site until approved')
    expect(html).toContain(`“${QUOTE.text}”`)
  })

  it('shows without the label once approved, as one quote with one signature', () => {
    const html = render(true, false)
    expect(html).not.toContain(DRAFT_LABEL)
    expect(html.match(/<figure/g)).toHaveLength(1)
    expect(html.match(/<figcaption/g)).toHaveLength(1)
    expect(html).toContain(`${QUOTE.name}, who makes Tangent`)
  })

  it('is the owner’s drafted words, signed with his first name and a short role', () => {
    expect(QUOTE.name).toBe('Neelesh')
    expect(QUOTE.role).toBe('who makes Tangent')
    expect(QUOTE.text).toBe(
      'I made Tangent so you can understand the idea first, then apply it. When you get a question wrong, it shows you why. And it’s free, in the same order school teaches it.',
    )
    expect(words(QUOTE.text)).toBeGreaterThanOrEqual(20)
    expect(words(QUOTE.text)).toBeLessThanOrEqual(35)
    expect(QUOTE.text + QUOTE.role).not.toMatch(/—/)
  })
})
