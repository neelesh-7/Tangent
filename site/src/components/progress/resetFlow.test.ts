/**
 * Settings > Your data > "Reset progress" (DataControls.tsx, resetFlow.ts). Signed in, it used to
 * sign out and delete straight away, so offline, progress that never reached the account was erased
 * while the dialog said the account kept everything. Now it makes one last upload first, and deletes
 * progress the account doesn't have only after a question that says it will be lost. The flow is
 * tested without React (with fakes, then with the real sync engine against a small fake server), the
 * dialogs as static markup (the tests run without a DOM), and the panel's wiring by its source.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FinalUpload } from '../../lib/progress/sync'
import type { Attempt, ProgressState } from '../../lib/progress/types'
import { MemoryStorage } from '../../lib/progress/testStorage'
import confirmDialogSrc from './ConfirmDialog.tsx?raw'
import { ResetDialogs } from './DataControls'
import dataControlsSrc from './DataControls.tsx?raw'
import { RESET_IDLE, UNSYNCED_RESET_ADVICE, UNSYNCED_RESET_WARNING, createResetFlow, type ResetDeps, type ResetState } from './resetFlow'

const EM_DASH = String.fromCharCode(0x2014)
const noop = () => {}

/** A flow whose final upload answers `found` (or throws), recording what it did and each state. */
function flowWith(opts: { account?: string | null; found?: FinalUpload | Error | Promise<FinalUpload>; canSignOut?: boolean } = {}) {
  const calls: string[] = []
  const states: ResetState[] = []
  let account = opts.account === undefined ? 'sam' : opts.account
  const upload = vi.fn(async () => {
    calls.push('upload')
    const found = await (opts.found ?? 'synced')
    if (found instanceof Error) throw found
    return found
  })
  const deps: ResetDeps = {
    account: () => account,
    upload,
    canSignOut: () => {
      calls.push('canSignOut')
      return opts.canSignOut ?? true
    },
    signOut: async () => {
      calls.push('signOut')
      account = null
    },
    wipe: () => calls.push('wipe'),
    stopped: () => calls.push('stopped'),
  }
  const flow = createResetFlow(deps, (s) => states.push(s))
  return { flow, calls, states, upload, setAccount: (a: string | null) => (account = a) }
}

const shown = (states: ResetState[]) => states.map((s) => `${s.dialog}${s.busy ? ' (busy)' : ''}`)

describe('the reset flow', () => {
  it('signed out: deletes this device’s progress, with no upload and no sign-out', async () => {
    const { flow, calls, states } = flowWith({ account: null })
    flow.open()
    expect(flow.state()).toEqual({ dialog: 'confirm', busy: false, account: null })
    await flow.confirm()
    expect(calls).toEqual(['wipe'])
    expect(shown(states)).toEqual(['confirm', 'confirm (busy)', 'none'])
  })

  it('signed in, and the upload reached the account: signs out, then deletes', async () => {
    const { flow, calls, states } = flowWith({ found: 'synced' })
    flow.open()
    expect(flow.state().account).toBe('sam')
    await flow.confirm()
    expect(calls).toEqual(['upload', 'canSignOut', 'signOut', 'wipe'])
    expect(shown(states)).toEqual(['confirm', 'confirm (busy)', 'none'])
  })

  it('signed in, and the upload did not reach the account: deletes nothing, signs nobody out, and asks', async () => {
    const { flow, calls, states } = flowWith({ found: 'unsynced' })
    flow.open()
    await flow.confirm()
    expect(calls).toEqual(['upload'])
    expect(flow.state()).toEqual({ dialog: 'unsynced', busy: false, account: 'sam' })
    expect(shown(states)).toEqual(['confirm', 'confirm (busy)', 'unsynced'])
  })

  it('"Reset anyway" signs out, then deletes', async () => {
    const { flow, calls, states } = flowWith({ found: 'unsynced' })
    flow.open()
    await flow.confirm()
    await flow.resetAnyway()
    expect(calls).toEqual(['upload', 'canSignOut', 'signOut', 'wipe'])
    expect(shown(states)).toEqual(['confirm', 'confirm (busy)', 'unsynced', 'unsynced (busy)', 'none'])
  })

  it('Cancel on the question changes nothing, and the next reset uploads again', async () => {
    const { flow, calls, upload } = flowWith({ found: 'unsynced' })
    flow.open()
    await flow.confirm()
    flow.cancel()
    expect(flow.state()).toEqual(RESET_IDLE)
    // a stale "Reset anyway" or confirm after it does nothing
    await flow.resetAnyway()
    await flow.confirm()
    expect(calls).toEqual(['upload'])
    flow.open()
    await flow.confirm()
    expect(upload).toHaveBeenCalledTimes(2)
    expect(calls).not.toContain('wipe')
  })

  it('an upload that fails outright counts as not reaching the account', async () => {
    const { flow, calls } = flowWith({ found: new Error('no') })
    flow.open()
    await flow.confirm()
    expect(flow.state().dialog).toBe('unsynced')
    expect(calls).toEqual(['upload'])
  })

  it('the session ended during the upload: nothing is deleted, and it says so', async () => {
    const { flow, calls } = flowWith({ found: 'signed-out' })
    flow.open()
    await flow.confirm()
    expect(calls).toEqual(['upload', 'stopped'])
    expect(flow.state()).toEqual(RESET_IDLE)
  })

  it('the session ended while the confirm was open: no upload, nothing deleted', async () => {
    const { flow, calls, setAccount } = flowWith()
    flow.open()
    setAccount(null)
    await flow.confirm()
    expect(calls).toEqual(['stopped'])
    // another account signed in meanwhile (another tab): the same
    const other = flowWith()
    other.flow.open()
    other.setAccount('alex')
    await other.flow.confirm()
    expect(other.calls).toEqual(['stopped'])
  })

  it('the session ended while the question was open: "Reset anyway" deletes, with nobody to sign out', async () => {
    const { flow, calls, setAccount } = flowWith({ found: 'unsynced' })
    flow.open()
    await flow.confirm()
    setAccount(null)
    await flow.resetAnyway()
    expect(calls).toEqual(['upload', 'wipe'])
    expect(flow.state()).toEqual(RESET_IDLE)
  })

  it('a sign-out guard that says no keeps everything (it runs only once the reset goes ahead)', async () => {
    const synced = flowWith({ found: 'synced', canSignOut: false })
    synced.flow.open()
    await synced.flow.confirm()
    expect(synced.calls).toEqual(['upload', 'canSignOut'])
    expect(synced.flow.state()).toEqual(RESET_IDLE)
    const asked = flowWith({ found: 'unsynced', canSignOut: false })
    asked.flow.open()
    await asked.flow.confirm()
    expect(asked.calls).toEqual(['upload'])
    await asked.flow.resetAnyway()
    expect(asked.calls).toEqual(['upload', 'canSignOut'])
    expect(asked.flow.state()).toEqual(RESET_IDLE)
  })

  it('starts one reset for two quick presses, and Cancel waits while it works', async () => {
    let answer: (found: FinalUpload) => void = noop
    const { flow, calls, upload } = flowWith({ found: new Promise<FinalUpload>((resolve) => (answer = resolve)) })
    flow.open()
    const first = flow.confirm()
    const second = flow.confirm()
    flow.cancel()
    expect(flow.state()).toEqual({ dialog: 'confirm', busy: true, account: 'sam' })
    answer('synced')
    await Promise.all([first, second])
    expect(upload).toHaveBeenCalledTimes(1)
    expect(calls).toEqual(['upload', 'canSignOut', 'signOut', 'wipe'])
  })

  it('opens one dialog at a time', () => {
    const { flow, states } = flowWith()
    flow.open()
    flow.open()
    expect(shown(states)).toEqual(['confirm'])
  })
})

// ---------------------------------------------------------------------------
// With the real sync engine and store
// ---------------------------------------------------------------------------

/** Just enough of the server (docs/ARCHITECTURE.md, Server API) for one account. */
class FakeServer {
  online = true
  session: string | null = null
  stored: { state: ProgressState | null; version: number } = { state: null, version: 0 }
  calls: string[] = []

  handle(method: string, path: string, body: Record<string, unknown>): { status: number; body: unknown } {
    this.calls.push(`${method} ${path}`)
    const account = { username: 'sam', createdAt: 1_700_000_000_000 }
    switch (`${method} ${path}`) {
      case 'POST /api/auth/signup':
      case 'POST /api/auth/login':
        this.session = 'sam'
        return { status: 200, body: { account } }
      case 'POST /api/auth/logout':
        this.session = null
        return { status: 200, body: { ok: true } }
      case 'GET /api/me':
        return this.session ? { status: 200, body: { account } } : { status: 401, body: { error: 'unauthorized' } }
      case 'GET /api/progress':
        return this.session ? { status: 200, body: this.stored } : { status: 401, body: { error: 'unauthorized' } }
      case 'PUT /api/progress': {
        if (!this.session) return { status: 401, body: { error: 'unauthorized' } }
        if (body.baseVersion !== this.stored.version) return { status: 409, body: { error: 'conflict', ...this.stored } }
        this.stored = { state: structuredClone(body.state as ProgressState), version: this.stored.version + 1 }
        return { status: 200, body: { version: this.stored.version } }
      }
      default:
        return { status: 404, body: { error: 'not_found' } }
    }
  }
}

describe('Reset with the real sync engine', () => {
  let server: FakeServer
  let storage: MemoryStorage

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 4, 12))
    server = new FakeServer()
    storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal(
      'fetch',
      vi.fn(async (path: string, init: RequestInit) => {
        if (!server.online) throw new TypeError('Failed to fetch')
        const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {}
        const res = server.handle(init.method ?? 'GET', path, body)
        return new Response(JSON.stringify(res.body), { status: res.status })
      }),
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  async function load() {
    vi.resetModules()
    const store = await import('../../lib/progress/store')
    const sync = await import('../../lib/progress/sync')
    const preferences = await import('../../lib/progress/preferences')
    const reset = await import('./resetFlow')
    const flow = reset.createResetFlow(reset.RESET_DEPS, noop)
    const answer = (): Attempt =>
      store.recordAttempt({ sessionId: 's', mode: 'practice', lessonId: 'L1', skillId: 'S1', seed: 1, difficulty: 1, correct: true, timeSec: 10, parts: [], stemSnapshot: '' })
    return { store, sync, preferences, flow, answer }
  }

  const ids = (s: ProgressState | null | undefined) => (s?.attempts ?? []).map((a) => a.id)

  it('offline: keeps what never reached the account and stays signed in; once synced, the reset goes ahead', async () => {
    const { store, sync, flow, answer } = await load()
    await sync.signUp('sam', 'secret1')
    server.online = false
    const a = answer()
    flow.open()
    await flow.confirm()
    // the question, and nothing lost: still on this device, still signed in
    expect(flow.state()).toEqual({ dialog: 'unsynced', busy: false, account: 'sam' })
    expect(ids(store.getProgress())).toEqual([a.id])
    expect(sync.getAccountSnapshot().account?.username).toBe('sam')
    expect(ids(server.stored.state)).toEqual([])
    // Cancel: it syncs as usual once the connection is back
    flow.cancel()
    server.online = true
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(ids(server.stored.state)).toEqual([a.id])
    // the account has it all now: signed out, this device emptied, the account keeps it
    flow.open()
    await flow.confirm()
    expect(flow.state()).toEqual(RESET_IDLE)
    expect(sync.getAccountSnapshot().account).toBeNull()
    expect(server.session).toBeNull()
    expect(store.getProgress().attempts).toEqual([])
    expect(ids(server.stored.state)).toEqual([a.id])
  })

  it('"Reset anyway" offline does what the question says: signed out, and the progress that never synced is gone', async () => {
    const { store, sync, preferences, flow, answer } = await load()
    await sync.signUp('sam', 'secret1')
    server.online = false
    answer()
    flow.open()
    await flow.confirm()
    vi.setSystemTime(new Date(2026, 10, 9, 12))
    await flow.resetAnyway()
    expect(flow.state()).toEqual(RESET_IDLE)
    expect(sync.getAccountSnapshot().account).toBeNull()
    expect(store.getProgress().attempts).toEqual([])
    expect(ids(server.stored.state)).toEqual([])
    // the Days active calendar starts again today
    expect(preferences.readFirstVisit()).toBe(new Date(2026, 10, 9, 12).getTime())
  })

  it('a session the server ended during the upload: nothing deleted', async () => {
    const { store, sync, flow, answer } = await load()
    await sync.signUp('sam', 'secret1')
    server.session = null
    const a = answer()
    flow.open()
    await flow.confirm()
    expect(flow.state()).toEqual(RESET_IDLE)
    expect(sync.getAccountSnapshot().account).toBeNull()
    expect(ids(store.getProgress())).toEqual([a.id])
  })

  it('signed out: deletes this device’s progress without a single request', async () => {
    const { store, flow, answer } = await load()
    answer()
    flow.open()
    expect(flow.state().account).toBeNull()
    await flow.confirm()
    expect(store.getProgress().attempts).toEqual([])
    expect(server.calls).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// The dialogs and the panel
// ---------------------------------------------------------------------------

function dialogs(state: ResetState) {
  const html = renderToStaticMarkup(createElement(ResetDialogs, { reset: { ...state, confirm: noop, resetAnyway: noop, cancel: noop } }))
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const buttons = [...html.matchAll(/<button ([^>]*)>([^<]*)<\/button>/g)].map((m) => ({ attrs: m[1], label: m[2] }))
  return { html, text, buttons }
}

describe('the reset’s dialogs', () => {
  it('signed in, the confirm says the progress syncs first, never that the account keeps everything', () => {
    const { text, buttons } = dialogs({ dialog: 'confirm', busy: false, account: 'sam' })
    expect(text).toContain('Reset progress on this device?')
    expect(text).toContain('Your progress syncs to your account first, then you’re signed out of sam . Signing in again brings it back.')
    expect(text).not.toMatch(/keeps everything|keeps its copy/)
    expect(buttons.map((b) => b.label)).toEqual(['Cancel', 'Reset progress'])
  })

  it('signed out, the confirm says it can’t be undone', () => {
    const { text } = dialogs({ dialog: 'confirm', busy: false, account: null })
    expect(text).toContain('It can’t be undone. Download your progress first if you might want it later.')
    expect(text).not.toContain('signed out of')
  })

  it('the question says what hasn’t reached the account is lost, and starts on Cancel', () => {
    expect(UNSYNCED_RESET_WARNING).toBe('Some of your progress hasn’t reached your account yet. If you reset now, you’ll lose it.')
    expect(UNSYNCED_RESET_ADVICE).toBe('To keep it, cancel and try again once it has synced, or download your progress first.')
    const { html, text, buttons } = dialogs({ dialog: 'unsynced', busy: false, account: 'sam' })
    expect(text).toContain('Reset progress now?')
    expect(text).toContain(`${UNSYNCED_RESET_WARNING} ${UNSYNCED_RESET_ADVICE}`)
    expect(text).not.toContain('This deletes everything saved on this device')
    expect(buttons.map((b) => b.label)).toEqual(['Cancel', 'Reset anyway'])
    expect(buttons[0].attrs).toContain('data-autofocus')
    // its dialog is described by the warning
    const described = [...html.matchAll(/<dialog [^>]*aria-describedby="([^"]+)"/g)].map((m) => m[1])
    expect(described).toHaveLength(2)
    expect(described.filter((id) => new RegExp(`id="${id}"[^>]*><p>${UNSYNCED_RESET_WARNING}</p>`).test(html))).toHaveLength(1)
  })

  it('waits while it works, its buttons aria-disabled but never disabled, so focus stays in the dialog', () => {
    for (const dialog of ['confirm', 'unsynced'] as const) {
      const { buttons } = dialogs({ dialog, busy: true, account: 'sam' })
      expect(buttons.map((b) => b.label), dialog).toEqual(['Cancel', 'Resetting…'])
      for (const b of buttons) {
        expect(b.attrs, dialog).toContain('aria-disabled="true"')
        // a disabled button drops focus to the page: a keyboard user was left outside the dialog
        expect(b.attrs, dialog).not.toMatch(/(?<!-)\bdisabled=""/)
      }
      expect(buttons[1].attrs, dialog).toContain('aria-busy="true"')
    }
    // and nothing is aria-disabled when it is not working
    for (const b of dialogs({ dialog: 'unsynced', busy: false, account: 'sam' }).buttons) expect(b.attrs).not.toMatch(/\saria-disabled="/)
  })

  it('ignores presses and Escape while it works (resetFlow also ignores them)', () => {
    expect(confirmDialogSrc).toContain('onClose={busy ? ignore : onCancel}')
    expect(confirmDialogSrc).toMatch(/onClick=\{busy \? ignore : onCancel\} aria-disabled=\{busy \|\| undefined\}/)
    expect(confirmDialogSrc).toMatch(/onClick=\{busy \? ignore : onConfirm\} aria-disabled=\{busy \|\| undefined\} aria-busy=\{busy \|\| undefined\}/)
    expect(confirmDialogSrc).not.toMatch(/(?<!-)\bdisabled=\{busy/)
  })

  it('shows nothing until the panel’s button opens one', () => {
    expect(dialogs(RESET_IDLE).text).toBe('')
  })

  it('has no em dash (spelling.test.ts checks the spelling)', () => {
    for (const state of [{ dialog: 'confirm', busy: false, account: 'sam' }, { dialog: 'unsynced', busy: false, account: 'sam' }] as const) {
      expect(dialogs(state).text).not.toContain(EM_DASH)
    }
  })
})

describe('the Your data panel', () => {
  it('resets through the flow, never by signing out and deleting itself', () => {
    expect(dataControlsSrc).toContain('const reset = useResetFlow()')
    expect(dataControlsSrc).toContain('onClick={reset.open}')
    expect(dataControlsSrc).toContain('<ResetDialogs reset={reset} afterReset={afterReset} />')
    expect(dataControlsSrc).not.toMatch(/\bsignOut\(\)|\bresetProgress\(\)/)
  })

  it('no longer promises the account keeps everything', () => {
    expect(dataControlsSrc).not.toMatch(/keeps everything|keeps its copy/)
    expect(dataControlsSrc).toContain('Clears this browser and signs you out. Your synced progress stays in your account.')
  })
})
