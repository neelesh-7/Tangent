/**
 * The account menu's items, rendered to static markup (the tests run without a DOM): "Admin
 * dashboard" (a link to /admin) only for an account flagged admin by the server. And the header's
 * account control folds with the nav after scrolling (imdday folds every item), keeping its name.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { Account } from '../../lib/progress/types'
import { AccountMenuItems, UserMenu } from './AccountMenu'
import menuSource from './AccountMenu.tsx?raw'
import { SYNC_LABEL } from './syncStatus'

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

  it('folds the signed-in chip with the header to its initial, keeping the username as its name', () => {
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(UserMenu, { account: { username: 'sam', createdAt: 1 }, status: 'synced', triggerRef: { current: null }, onSignedOut: noop })),
    )
    const chip = /<button ([^>]*)>([\s\S]*?)<\/button>/.exec(html)
    expect(chip, 'the chip').toBeTruthy()
    const [, attrs, inner] = chip!
    expect(/class="([^"]*)"/.exec(attrs)?.[1].split(' ')).toEqual(expect.arrayContaining(['tg-account', 'tg-account-chip', 'border']))
    // the avatar's initial (32 px, size-8) never folds
    expect(inner).toMatch(/^<span aria-hidden="true" class="[^"]*\bsize-8\b[^"]*">S</)
    // the username and the chevron each sit in a folding box (chrome.css closes them after scrolling)
    const folds = [...inner.matchAll(/<span class="tg-fold([^"]*)"><span class="([^"]*)">([\s\S]*?)<\/span><\/span>/g)]
    expect(folds.length).toBe(2)
    expect(folds[0][1].split(' ')).toEqual(expect.arrayContaining(['min-w-0', 'md:max-lg:sr-only']))
    expect(folds[0][2]).toBe('truncate')
    expect(folds[0][3]).toBe('sam')
    expect(folds[1][3]).toMatch(/^<svg [^>]*aria-hidden="true"/)
    // a long username gives way, never the chevron
    expect(folds[1][1].split(' ')).toContain('shrink-0')
    // the name: the username and the sync state, read from the text that stays in the button when folded
    const name = inner.replace(/<span aria-hidden="true"[\s\S]*?<\/span><\/span>/, '').replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '')
    expect(name).toBe(`sam, ${SYNC_LABEL.synced}`)
  })

  it('folds the signed-out "Save progress" label too (its cloud stays)', () => {
    expect(menuSource).toMatch(/className="tg-account inline-flex[^"]*"\s*>\s*<CloudIcon size=\{20\} \/>/)
    expect(menuSource).toMatch(/<span className="tg-fold">\s*<span>\s*Save<span className="[^"]*"> progress<\/span>/)
  })

  it('leaves it out for everyone else', () => {
    const html = render({ username: 'sam', createdAt: 1 })
    expect(items(html)).toEqual(['My progress', 'Account', 'Settings', 'Sign out'])
    expect(html).not.toContain('/admin')
    expect(html).not.toContain('Admin dashboard')
  })
})
