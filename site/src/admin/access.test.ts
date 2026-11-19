/**
 * The site's /admin page before the dashboard shows: which state it is in (adminPageState), what
 * each state says (AdminGates, rendered to static markup: the tests run without a DOM), how the
 * admin API's answers map to states (checkAdminAccess), and the page itself signed out.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AdminPage from '../pages/AdminPage'
import { adminPageState, checkAdminAccess, type AdminAccess, type AdminPageState } from './access'
import { AdminGates } from './AdminGates'

const EM_DASH = String.fromCharCode(0x2014)
const noop = () => {}
const sam = { username: 'sam', createdAt: 1 }
const neel = { username: 'neel', createdAt: 1, admin: true as const }
const checking: AdminAccess = { kind: 'checking' }

function gate(state: Exclude<AdminPageState, { kind: 'ready' }>): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(AdminGates, { state, onSignIn: noop, onRetry: noop, onSignOut: noop })))
}

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('adminPageState', () => {
  it('signed out: the sign-in panel', () => {
    expect(adminPageState({ accounts: true, account: null, ready: true, access: checking })).toEqual({ kind: 'signed-out' })
  })

  it('waits while a remembered session is still being checked', () => {
    expect(adminPageState({ accounts: true, account: sam, ready: false, access: checking })).toEqual({ kind: 'checking' })
  })

  it('signed in: whatever the admin API said, with the name for "not an admin"', () => {
    expect(adminPageState({ accounts: true, account: sam, ready: true, access: checking })).toEqual({ kind: 'checking' })
    expect(adminPageState({ accounts: true, account: sam, ready: true, access: { kind: 'not-admin' } })).toEqual({ kind: 'not-admin', username: 'sam' })
    expect(adminPageState({ accounts: true, account: neel, ready: true, access: { kind: 'ready', username: 'neel' } })).toEqual({ kind: 'ready', username: 'neel' })
  })

  it('the admin API decides, not the menu flag', () => {
    // flagged admin in the hint, refused by the gate
    expect(adminPageState({ accounts: true, account: neel, ready: true, access: { kind: 'not-admin' } })).toEqual({ kind: 'not-admin', username: 'neel' })
  })

  it('a build without accounts has no dashboard', () => {
    expect(adminPageState({ accounts: false, account: null, ready: true, access: checking })).toEqual({ kind: 'no-accounts' })
  })
})

describe('AdminGates', () => {
  it('signed out: a sign-in button here and a link to the Account page', () => {
    const html = gate({ kind: 'signed-out' })
    expect(text(html)).toContain('Sign in to continue')
    expect(html).toMatch(/<button[^>]*>Sign in<\/button>/)
    expect(html).toMatch(/<a [^>]*href="\/account"[^>]*>Account page<\/a>/)
    expect(text(html)).toContain('then open Admin dashboard from your account menu')
    // nobody to sign out
    expect(text(html)).not.toMatch(/sign out/i)
  })

  it("not an admin: says so, with the account's name, and signs out here to use another account", () => {
    const html = gate({ kind: 'not-admin', username: 'sam' })
    expect(text(html)).toContain("This account isn't an admin account.")
    expect(html).toMatch(/You are signed in as <span[^>]*>sam<\/span>\./)
    // /admin has no site header (and so no account menu) around the gates
    expect(html).toMatch(/<button type="button"[^>]*>Sign out and use another account<\/button>/)
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Back to the site<\/a>/)
  })

  it('only the not-an-admin gate signs out', () => {
    const others: Exclude<AdminPageState, { kind: 'ready' }>[] = [{ kind: 'checking' }, { kind: 'off' }, { kind: 'session-ended' }, { kind: 'error', message: 'x' }, { kind: 'no-accounts' }]
    for (const s of others) expect(text(gate(s))).not.toMatch(/sign out/i)
  })

  it('no em dashes in any state', () => {
    const states: Exclude<AdminPageState, { kind: 'ready' }>[] = [
      { kind: 'checking' },
      { kind: 'signed-out' },
      { kind: 'not-admin', username: 'sam' },
      { kind: 'off' },
      { kind: 'session-ended' },
      { kind: 'error', message: 'Something went wrong.' },
      { kind: 'no-accounts' },
    ]
    for (const s of states) expect(gate(s)).not.toContain(EM_DASH)
  })
})

describe('checkAdminAccess', () => {
  function answer(status: number, body: unknown) {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })),
    )
  }

  it('maps the gate answers to page states', async () => {
    answer(200, { username: 'neel', admin: true })
    await expect(checkAdminAccess()).resolves.toEqual({ kind: 'ready', username: 'neel' })
    answer(403, { error: 'forbidden' })
    await expect(checkAdminAccess()).resolves.toEqual({ kind: 'not-admin' })
    answer(401, { error: 'unauthenticated' })
    await expect(checkAdminAccess()).resolves.toEqual({ kind: 'session-ended' })
    answer(404, { error: 'not_found' })
    await expect(checkAdminAccess()).resolves.toEqual({ kind: 'off' })
    answer(403, { error: 'cross_site_request' })
    await expect(checkAdminAccess()).resolves.toMatchObject({ kind: 'error', message: expect.stringContaining('cross_site_request') })
  })

  it('no answer is an error to retry, never "not an admin"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(checkAdminAccess()).resolves.toMatchObject({ kind: 'error' })
  })
})

describe('the /admin page', () => {
  it('signed out, shows the sign-in panel and no dashboard', () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/admin#/jobs'] }, createElement(AdminPage)))
    expect(text(html)).toContain('Sign in to continue')
    expect(html).not.toContain('aria-label="Admin"')
  })
})
