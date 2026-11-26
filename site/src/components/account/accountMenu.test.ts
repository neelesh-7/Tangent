/**
 * The account menu's items, rendered to static markup (the tests run without a DOM): "Admin
 * dashboard" (a link to /admin) only for an account flagged admin by the server.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { Account } from '../../lib/progress/types'
import { AccountMenuItems } from './AccountMenu'
import menuSource from './AccountMenu.tsx?raw'

const noop = () => {}

function render(account: Account): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(AccountMenuItems, { account, onNavigate: noop, onSignOut: noop, signingOut: false })),
  )
}

const items = (html: string) => [...html.matchAll(/role="menuitem"[^>]*>(.*?)<\/(?:a|button)>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim())

describe('account menu', () => {
  it('shows Admin dashboard, linking to /admin, for an admin account', () => {
    const html = render({ username: 'neel', createdAt: 1, admin: true })
    expect(items(html)).toEqual(['My progress', 'Account', 'Settings', 'Admin dashboard', 'Sign out'])
    expect(html).toMatch(/<a [^>]*href="\/admin"[^>]*>.*Admin dashboard<\/a>/)
  })

  it('lets the sync status wrap inside the 256 px panel (the header around it is nowrap)', () => {
    const panel = /<div className="([^"]*\bw-64\b[^"]*)"/.exec(menuSource)?.[1] ?? ''
    expect(panel.split(' ')).toEqual(expect.arrayContaining(['absolute', 'w-64', 'whitespace-normal']))
  })

  it('leaves it out for everyone else', () => {
    const html = render({ username: 'sam', createdAt: 1 })
    expect(items(html)).toEqual(['My progress', 'Account', 'Settings', 'Sign out'])
    expect(html).not.toContain('/admin')
    expect(html).not.toContain('Admin dashboard')
  })
})
