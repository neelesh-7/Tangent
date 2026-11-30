/**
 * The admin keeps the site's title sizes (owner: page titles text-large, section titles
 * text-medium): the gates shown instead of the dashboard ("Sign in to continue", "Not an admin
 * account") are page titles, and a lesson's name in Analytics is a section under the page's
 * "Analytics" title. (Static markup and source: the tests run without a DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AdminGates, type AdminGatesProps } from './AdminGates'
import lessonDetailSrc from './analytics/LessonDetail.tsx?raw'

const noop = () => {}
const gate = (state: AdminGatesProps['state']) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(AdminGates, { state, onSignIn: noop, onRetry: noop, onSignOut: noop })))

describe('admin title sizes', () => {
  it('gives every gate a page-sized (text-large) h1', () => {
    const states: AdminGatesProps['state'][] = [
      { kind: 'signed-out' },
      { kind: 'not-admin', username: 'sam' },
      { kind: 'off' },
      { kind: 'session-ended' },
      { kind: 'error', message: 'The server did not answer.' },
      { kind: 'no-accounts' },
    ]
    for (const state of states) {
      const html = gate(state)
      expect(html, state.kind).toMatch(/<h1 class="text-large text-ink">[^<]+<\/h1>/)
      expect(html, state.kind).not.toMatch(/<h1 class="[^"]*\btext-medium\b/)
    }
    expect(gate({ kind: 'signed-out' })).toContain('>Sign in to continue</h1>')
    expect(gate({ kind: 'not-admin', username: 'sam' })).toContain('>Not an admin account</h1>')
  })

  it('titles a lesson in Analytics as a section (text-medium), under the page’s text-large title', () => {
    const h2 = /<h2 className="([^"]*)">\{l\.name\}<\/h2>/.exec(lessonDetailSrc)?.[1].split(' ') ?? []
    expect(h2).toContain('text-medium')
    expect(h2).not.toContain('text-large')
  })
})
