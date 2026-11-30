/**
 * The "Create account" / "Sign in" tabs stay on one line at 320 px, on the Account page and in the
 * header's sign-in dialog alike (owner item E5). "Create account" is 108 px wide in the 16 px body
 * size, and a tab leaves 100 px of text room at 320 px; under 360 px the labels take 15 px (101 px)
 * and 6 px side padding (104 px of room), and never wrap. (Static markup: no DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AccountForm } from './AccountForm'

describe('the account tabs', () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(AccountForm)))
  const tabs = [...html.matchAll(/<button [^>]*role="tab"[^>]*class="([^"]*)"[^>]*>([^<]*)<\/button>/g)].map((m) => ({ cls: m[1].split(' '), label: m[2] }))

  it('never wrap, and fit a 320 px screen with the smaller label size and padding', () => {
    expect(tabs.map((t) => t.label)).toEqual(['Create account', 'Sign in'])
    for (const { cls, label } of tabs) {
      expect(cls, label).toEqual(
        expect.arrayContaining(['whitespace-nowrap', 'min-h-11', 'px-1.5', 'text-[0.9375rem]', 'min-[360px]:px-2', 'min-[360px]:text-body', 'sm:px-3']),
      )
      expect(cls.filter((c) => c === 'px-2' || c === 'text-body'), label).toEqual([])
    }
    // 320 px: the page's panel and the dialog both leave a 246 px tab list, two tabs of 116 px
    const tab = (246 - 2 - 8 - 4) / 2
    expect(tab - 2 * 6).toBeGreaterThanOrEqual(Math.ceil((108.2 * 15) / 16))
  })
})
