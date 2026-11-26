/**
 * The site's /admin page before the dashboard shows: which state it is in (adminPageState), what
 * each state says (AdminGates, rendered to static markup: the tests run without a DOM), how the
 * admin API's answers map to states (checkAdminAccess), and the page itself signed out. Also the
 * session ending while the dashboard is in use (adminPageView, heldOutcome, SessionEndedPrompt),
 * and the API host's own build's check (checkHostAuth).
 */
import { createElement, type ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccountForm } from '../components/account/AccountForm'
import { DEFAULT_TIMEOUT_MS } from '../lib/api'
import AdminPage from '../pages/AdminPage'
import {
  adminPageState,
  adminPageView,
  checkAdminAccess,
  checkHostAuth,
  heldOutcome,
  sameUsername,
  type AdminAccess,
  type AdminPageState,
  type AdminPageView,
  type AdminPrompt,
  type HostAuth,
} from './access'
import { ME_TIMEOUT_MS } from './adminApi'
import { AdminGates } from './AdminGates'
import { SessionEndedCard, SessionEndedPrompt, SignIn, SignInForm } from './SignIn'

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
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** A host that never answers: every call waits until its own timeout aborts it. */
function hangingHost() {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_url: string, init: RequestInit = {}) =>
        new Promise<Response>((_, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError')))
        }),
    ),
  )
}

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

  it("the admin gate's answer shows without waiting for the site's own check of a remembered session", () => {
    const early = (access: AdminAccess) => adminPageState({ accounts: true, account: neel, ready: false, access })
    expect(early({ kind: 'ready', username: 'neel' })).toEqual({ kind: 'ready', username: 'neel' })
    expect(early({ kind: 'not-admin' })).toEqual({ kind: 'not-admin', username: 'neel' })
    expect(early({ kind: 'off' })).toEqual({ kind: 'off' })
    // a host that doesn't answer: the error card after one wait, not after GET /api/me gives up too
    expect(early({ kind: 'error', message: 'x' })).toEqual({ kind: 'error', message: 'x' })
    // a 401 waits for the site's check, which then signs out here (no "You were signed out" in between)
    expect(early({ kind: 'session-ended' })).toEqual({ kind: 'checking' })
    expect(early(checking)).toEqual({ kind: 'checking' })
  })
})

describe('a host that does not answer (the API host hangs)', () => {
  it("the site's page: the admin gate gives up first, and its error shows while GET /api/me still waits", async () => {
    vi.useFakeTimers()
    hangingHost()
    let access: AdminAccess = checking
    void checkAdminAccess().then((a) => {
      access = a
    })
    await vi.advanceTimersByTimeAsync(ME_TIMEOUT_MS - 1)
    expect(access).toEqual(checking)
    await vi.advanceTimersByTimeAsync(1)
    expect(access).toMatchObject({ kind: 'error', message: expect.stringContaining('took too long') })
    expect(adminPageState({ accounts: true, account: neel, ready: false, access })).toMatchObject({ kind: 'error' })
    expect(ME_TIMEOUT_MS).toBeLessThan(DEFAULT_TIMEOUT_MS)
  })

  it("the API host's own build: one wait (GET /api/me's), not two back to back", async () => {
    vi.useFakeTimers()
    hangingHost()
    let auth: HostAuth = { kind: 'checking' }
    void checkHostAuth().then((a) => {
      auth = a
    })
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUT_MS)
    expect(auth).toMatchObject({ kind: 'error', message: expect.stringContaining('took too long') })
  })
})

describe('checkHostAuth (the API host’s own build)', () => {
  /** Answers each URL when the test says so, and records the order of the calls. */
  function heldAnswers() {
    const asked: string[] = []
    const answer = new Map<string, (r: Response) => void>()
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        asked.push(url)
        return new Promise<Response>((resolve) => answer.set(url, resolve))
      }),
    )
    return { asked, answer: (url: string, r: Response) => answer.get(url)?.(r) }
  }

  it('asks who is signed in and the admin gate together', async () => {
    const host = heldAnswers()
    const result = checkHostAuth()
    expect(host.asked.sort()).toEqual(['/api/admin/me', '/api/me'])
    host.answer('/api/admin/me', json(200, { username: 'neel', admin: true }))
    host.answer('/api/me', json(200, { account: { username: 'neel', createdAt: 1, admin: true } }))
    await expect(result).resolves.toEqual({ kind: 'ready', username: 'neel' })
  })

  it('maps the answers as before', async () => {
    const run = async (me: Response, gate: Response) => {
      const host = heldAnswers()
      const result = checkHostAuth()
      host.answer('/api/me', me)
      host.answer('/api/admin/me', gate)
      return result
    }
    // a fresh Response each time: a body reads once
    const sam = () => json(200, { account: { username: 'sam', createdAt: 1 } })
    await expect(run(json(401, { error: 'unauthorized' }), json(401, { error: 'unauthenticated' }))).resolves.toEqual({ kind: 'signed-out' })
    await expect(run(sam(), json(403, { error: 'forbidden' }))).resolves.toEqual({ kind: 'not-admin', username: 'sam' })
    await expect(run(sam(), json(404, { error: 'not_found' }))).resolves.toEqual({ kind: 'off' })
    await expect(run(sam(), json(401, { error: 'unauthenticated' }))).resolves.toEqual({ kind: 'signed-out' })
    await expect(run(sam(), json(403, { error: 'cross_site_request' }))).resolves.toMatchObject({ kind: 'error' })
    await expect(run(json(500, { error: 'internal' }), json(200, { username: 'sam', admin: true }))).resolves.toMatchObject({ kind: 'error' })
  })
})

describe('the session ends while the dashboard is in use', () => {
  const ready = (username: string): AdminPageState => ({ kind: 'ready', username })

  /** Runs the page through `steps`, keeping `held` as AdminPage does: the dashboard's admin, or null. */
  function walk(steps: [AdminPageState, string | null][]): AdminPageView[] {
    let held: string | null = null
    return steps.map(([state, signedIn]) => {
      const view = adminPageView(state, signedIn, held)
      held = view.kind === 'dashboard' ? view.username : null
      return view
    })
  }
  const dashboard = (prompt: AdminPrompt | null): AdminPageView => ({ kind: 'dashboard', username: 'neel', prompt })

  it('keeps the dashboard mounted under the sign-in prompt, and carries on when the same admin signs in again', () => {
    expect(
      walk([
        [ready('neel'), 'neel'],
        // an admin call answered 401: the site checks its session...
        [{ kind: 'session-ended' }, 'neel'],
        // ...which ended, so this browser is signed out
        [{ kind: 'signed-out' }, null],
        // signed in again (usernames are case-insensitive), the admin gate is asked
        [{ kind: 'checking' }, 'Neel'],
        [ready('neel'), 'Neel'],
      ]),
    ).toEqual([
      dashboard(null),
      dashboard({ kind: 'signed-out' }),
      dashboard({ kind: 'signed-out' }),
      dashboard({ kind: 'checking' }),
      dashboard(null),
    ])
  })

  it('an answer that is not an answer (no connection) keeps the dashboard, with the error to retry', () => {
    expect(
      walk([
        [ready('neel'), 'neel'],
        [{ kind: 'session-ended' }, 'neel'],
        [{ kind: 'error', message: 'No answer.' }, 'neel'],
        [{ kind: 'checking' }, 'neel'],
        [ready('neel'), 'neel'],
      ]),
    ).toEqual([dashboard(null), dashboard({ kind: 'signed-out' }), dashboard({ kind: 'error', message: 'No answer.' }), dashboard({ kind: 'checking' }), dashboard(null)])
  })

  it('another account signing in gets the usual gates, and the dashboard is let go', () => {
    const views = walk([
      [ready('neel'), 'neel'],
      [{ kind: 'signed-out' }, null],
      [{ kind: 'checking' }, 'sam'],
      [{ kind: 'not-admin', username: 'sam' }, 'sam'],
      // signing out and in again as the first admin later is a fresh start, not the old dashboard
      [{ kind: 'signed-out' }, null],
    ])
    expect(views.slice(2)).toEqual([
      { kind: 'gate', state: { kind: 'checking' } },
      { kind: 'gate', state: { kind: 'not-admin', username: 'sam' } },
      { kind: 'gate', state: { kind: 'signed-out' } },
    ])
  })

  it('another admin gets their own dashboard (the page keys the shell by name, so it is a fresh one)', () => {
    expect(adminPageView(ready('other_admin'), 'other_admin', 'neel')).toEqual({ kind: 'dashboard', username: 'other_admin', prompt: null })
    expect(walk([[ready('neel'), 'neel'], [{ kind: 'signed-out' }, null], [{ kind: 'checking' }, 'other_admin'], [ready('other_admin'), 'other_admin']]).slice(2)).toEqual([
      { kind: 'gate', state: { kind: 'checking' } },
      { kind: 'dashboard', username: 'other_admin', prompt: null },
    ])
  })

  it('the same account, no longer an admin, or the dashboard turned off: the gates', () => {
    expect(walk([[ready('neel'), 'neel'], [{ kind: 'session-ended' }, 'neel'], [{ kind: 'not-admin', username: 'neel' }, 'neel']])[2]).toEqual({
      kind: 'gate',
      state: { kind: 'not-admin', username: 'neel' },
    })
    expect(walk([[ready('neel'), 'neel'], [{ kind: 'signed-out' }, null], [{ kind: 'off' }, 'neel']])[2]).toEqual({ kind: 'gate', state: { kind: 'off' } })
  })

  it('a first load with no session, and a sign-out from the dashboard (the page lets go first), show the gates as before', () => {
    for (const state of [{ kind: 'checking' }, { kind: 'signed-out' }, { kind: 'session-ended' }, { kind: 'error', message: 'x' }] as const) {
      expect(adminPageView(state, null, null)).toEqual({ kind: 'gate', state })
    }
    expect(adminPageView(ready('neel'), 'neel', null)).toEqual(dashboard(null))
  })

  it("the API host's own build: what a check after signing in again means for the held dashboard", () => {
    expect(heldOutcome({ kind: 'ready', username: 'NEEL' }, 'NEEL', 'neel')).toBe('resume')
    expect(heldOutcome({ kind: 'ready', username: 'sam' }, 'sam', 'neel')).toBe('fallback')
    expect(heldOutcome({ kind: 'not-admin', username: 'neel' }, 'neel', 'neel')).toBe('fallback')
    expect(heldOutcome({ kind: 'not-admin', username: 'sam' }, 'sam', 'neel')).toBe('fallback')
    expect(heldOutcome({ kind: 'off' }, null, 'neel')).toBe('fallback')
    expect(heldOutcome({ kind: 'signed-out' }, null, 'neel')).toBe('prompt')
    expect(heldOutcome({ kind: 'error', message: 'x' }, null, 'neel')).toBe('prompt')
    expect(sameUsername('Neel', 'nEEL')).toBe(true)
    expect(sameUsername('neel', 'neel2')).toBe(false)
  })
})

describe('SessionEndedPrompt', () => {
  // the children go in as createElement's third argument, as JSX passes them
  const props = (open: boolean) => ({ username: 'neel', open, onClose: noop }) as ComponentProps<typeof SessionEndedPrompt>
  function prompt(open: boolean) {
    return renderToStaticMarkup(createElement(SessionEndedPrompt, props(open), createElement('p', null, 'The sign-in form')))
  }
  const card = () => renderToStaticMarkup(createElement(SessionEndedCard, { onOpen: noop }))

  it('open: a dialog over the dashboard that says the session ended and that unsaved changes are kept', () => {
    const html = prompt(true)
    expect(html).toMatch(/^<dialog [^>]*aria-labelledby="[^"]+"[^>]*aria-describedby="[^"]+"/)
    expect(html).toMatch(/<h2 [^>]*>Your session ended<\/h2>/)
    expect(text(html)).toContain('Your unsaved changes are kept on this page. Sign in again as neel to carry on and save them.')
    expect(html).toMatch(/<span[^>]*>neel<\/span>/)
    expect(text(html)).toContain('The sign-in form')
    expect(html).toMatch(/<button type="button" aria-label="Close"/)
    // no card while the dialog shows
    expect(html).not.toContain('aria-label="Session ended"')
  })

  it('closed: the dashboard can be read, and a card opens the dialog again', () => {
    // the dialog is left empty; the card is its own part, which the host puts in the shell (shell.test.ts)
    const html = prompt(false)
    expect(html).toMatch(/^<dialog [^>]*><\/dialog>$/)
    expect(text(html)).not.toContain('The sign-in form')
    expect(html).not.toContain('aria-label="Session ended"')
    const shown = card()
    expect(shown).toMatch(/<section aria-label="Session ended"/)
    expect(text(shown)).toContain('Your session ended. Your unsaved changes are kept on this page.')
    expect(shown).toMatch(/<button type="button"[^>]*>Sign in again<\/button>/)
  })

  it('closed: the card sits under the phone sidebar scrim, and its spacer is phones only', () => {
    const html = card()
    const classes = /<section aria-label="Session ended" class="([^"]*)"/.exec(html)?.[1].split(' ') ?? []
    // the scrim (AdminShell) is z-40 and comes earlier in the page: a z-40 card would paint above it, undimmed
    expect(classes).toContain('z-30')
    expect(classes).not.toContain('z-40')
    // phones only: md:hidden keeps the md-up layout as it was (it does not mean the page end is clear of the card there)
    const spacer = /<div aria-hidden="true" class="([^"]*)"><\/div>/.exec(html)?.[1].split(' ') ?? []
    expect(spacer).toEqual(expect.arrayContaining(['h-40', 'md:hidden']))
  })

  it("the site's own sign-in form inside it, on its Sign in tab, focused when it opens", () => {
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(SessionEndedPrompt, props(true), createElement(AccountForm, { initialMode: 'signin', autoFocus: true }))),
    )
    expect(html).toMatch(/<button type="button" role="tab"[^>]*aria-selected="true"[^>]*>Sign in<\/button>/)
    expect(html).toMatch(/<input [^>]*data-autofocus=""/)
  })

  it("the API host's form: the same card on its own gate, and the bare form in the prompt", () => {
    const card = renderToStaticMarkup(createElement(SignIn, { onSignedIn: noop }))
    expect(card).toMatch(/<h1 [^>]*>Sign in<\/h1>/)
    expect(text(card)).toContain('Use an admin account.')
    expect(card).not.toContain('data-autofocus')
    const bare = renderToStaticMarkup(createElement(SignInForm, { onSignedIn: noop, autoFocus: true }))
    expect(bare).toMatch(/^<form /)
    expect(bare).not.toContain('<h1')
    expect(bare).toMatch(/<input [^>]*data-autofocus=""/)
  })

  it('no em dashes', () => {
    expect(prompt(true)).not.toContain(EM_DASH)
    expect(card()).not.toContain(EM_DASH)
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
