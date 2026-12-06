/**
 * The account menu's items, rendered to static markup (the tests run without a DOM): "Admin
 * dashboard" (a link to /admin) only for an account flagged admin by the server. And the header's
 * account control folds with the nav after scrolling (imdday folds every item), keeping its name.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { Account, SyncStatus } from '../../lib/progress/types'
import { AccountMenuItems, UserMenu } from './AccountMenu'
import menuSource from './AccountMenu.tsx?raw'
import { chipName } from './copy'
import { SYNC_LABEL } from './syncStatus'

const noop = () => {}

function render(account: Account, signingOut = false): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(AccountMenuItems, { account, onNavigate: noop, onSignOut: noop, signingOut })),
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
    // the name: the username and the sync state, set as the button's aria-label, so it stays whole when folded
    expect(/aria-label="([^"]*)"/.exec(attrs)?.[1]).toBe(`sam, ${SYNC_LABEL.synced}`)
    // it starts with what the chip shows (voice control), and nothing else in the button is text
    const text = inner.replace(/<span aria-hidden="true"[\s\S]*?<\/span><\/span>/, '').replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '')
    expect(text).toBe('sam')
  })

  it('names the chip "sam, Synced", with no space before the comma, in every sync state', () => {
    // its text sat in separate flex items, which a browser reads with a space around each: "sam , Synced"
    const states = Object.keys(SYNC_LABEL) as SyncStatus[]
    expect(states).toHaveLength(5)
    for (const status of states) {
      const html = renderToStaticMarkup(
        createElement(MemoryRouter, null, createElement(UserMenu, { account: { username: 'sim-learner3', createdAt: 1 }, status, triggerRef: { current: null }, onSignedOut: noop })),
      )
      const label = /<button [^>]*aria-label="([^"]*)"/.exec(html)?.[1] ?? ''
      expect(label, status).toBe(chipName('sim-learner3', status))
      expect(label, status).toBe(`sim-learner3, ${SYNC_LABEL[status]}`)
      expect(label, status).not.toMatch(/\s,/)
      // the chip's own text holds no second copy of the state
      expect(/<button [^>]*aria-label="[^"]*"[^>]*>([\s\S]*?)<\/button>/.exec(html)?.[1] ?? '', status).not.toContain(SYNC_LABEL[status])
    }
  })

  it('keeps "Sign out" focusable while it works (aria-disabled, not disabled), so focus is never dropped', () => {
    const html = render({ username: 'sam', createdAt: 1 }, true)
    const signOut = /<button role="menuitem"[^>]*>[\s\S]*?<\/button>/.exec(html)?.[0] ?? ''
    expect(signOut).toContain('Signing out…')
    expect(signOut).toContain('aria-disabled="true"')
    expect(signOut).not.toMatch(/\sdisabled=""/)
    // the sign-out runs through the flow that asks when the final upload didn't reach the account
    expect(menuSource).toMatch(/useSignOutFlow\(/)
    expect(menuSource).toMatch(/<SignOutConfirm flow=\{signOutFlow\} \/>/)
    expect(menuSource).toMatch(/onSignOut=\{signOutFlow\.begin\}/)
    // a click elsewhere leaves the panel open while it works, but Tab still closes it as it moves
    // focus on, so the panel never stays open with focus outside it (Escape would not reach it)
    expect(menuSource).toMatch(/if \(!open \|\| keepOpen\) return\s+const onPointerDown/)
    expect(menuSource).toMatch(/e\.key === 'Tab'\) \{\s+setOpen\(false\)\s+\}/)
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
