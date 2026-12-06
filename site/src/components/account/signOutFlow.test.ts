/**
 * Signing out while some progress hasn't reached the account (offline, say) asks first, from every
 * Sign out button: the account menu, the account page and Settings. The flow is tested without React
 * (createSignOutFlow), the question as static markup (the tests run without a DOM), and each entry
 * point by its source. The final upload itself is tested with the sync engine (sync.test.ts).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { FinalUpload } from '../../lib/progress/sync'
import accountPageSource from '../../pages/AccountPage.tsx?raw'
import settingsPageSource from '../../pages/SettingsPage.tsx?raw'
import menuSource from './AccountMenu.tsx?raw'
import { UNSYNCED_SIGN_OUT_WARNING } from './copy'
import { SignOutConfirm } from './SignOutConfirm'
import { createSignOutFlow, type SignOutStep } from './useSignOutFlow'

const EM_DASH = String.fromCharCode(0x2014)
const noop = () => {}

/** A flow whose final upload answers `found` (or throws), recording its steps and sign-outs. */
function flowWith(found: FinalUpload | Error) {
  const steps: SignOutStep[] = []
  const finish = vi.fn(async () => {})
  const upload = vi.fn(async () => {
    if (found instanceof Error) throw found
    return found
  })
  const flow = createSignOutFlow({ upload, onStep: (s) => steps.push(s) })
  return { flow, steps, finish, upload }
}

describe('the sign-out flow', () => {
  it('signs out straight after an upload that reached the account', async () => {
    const { flow, steps, finish } = flowWith('synced')
    await flow.begin(finish)
    expect(finish).toHaveBeenCalledTimes(1)
    expect(steps).toEqual(['uploading', 'signing-out', 'idle'])
  })

  it('signs out when nobody is signed in any more (nothing to ask)', async () => {
    const { flow, steps, finish } = flowWith('signed-out')
    await flow.begin(finish)
    expect(finish).toHaveBeenCalledTimes(1)
    expect(steps).toEqual(['uploading', 'signing-out', 'idle'])
  })

  it('asks when it did not reach the account, and signs nobody out until the answer', async () => {
    const { flow, steps, finish } = flowWith('unsynced')
    await flow.begin(finish)
    expect(steps).toEqual(['uploading', 'asking'])
    expect(flow.step()).toBe('asking')
    expect(finish).not.toHaveBeenCalled()
  })

  it('"Sign out anyway" signs out', async () => {
    const { flow, steps, finish } = flowWith('unsynced')
    await flow.begin(finish)
    await flow.confirm(finish)
    expect(finish).toHaveBeenCalledTimes(1)
    expect(steps).toEqual(['uploading', 'asking', 'signing-out', 'idle'])
  })

  it('"Stay signed in" changes nothing, and a later press starts again with a fresh upload', async () => {
    const { flow, steps, finish, upload } = flowWith('unsynced')
    await flow.begin(finish)
    flow.cancel()
    expect(flow.step()).toBe('idle')
    // a stale "Sign out anyway" after it does nothing
    await flow.confirm(finish)
    expect(finish).not.toHaveBeenCalled()
    await flow.begin(finish)
    expect(upload).toHaveBeenCalledTimes(2)
    expect(steps).toEqual(['uploading', 'asking', 'idle', 'uploading', 'asking'])
  })

  it('starts one sign-out for two quick presses', async () => {
    const { flow, finish, upload } = flowWith('synced')
    await Promise.all([flow.begin(finish), flow.begin(finish)])
    expect(upload).toHaveBeenCalledTimes(1)
    expect(finish).toHaveBeenCalledTimes(1)
  })

  it('an upload that fails outright counts as not reaching the account', async () => {
    const { flow, finish } = flowWith(new Error('no'))
    await flow.begin(finish)
    expect(flow.step()).toBe('asking')
    expect(finish).not.toHaveBeenCalled()
  })

  it('is idle again after a sign-out that went wrong', async () => {
    const steps: SignOutStep[] = []
    const flow = createSignOutFlow({ upload: async () => 'synced', onStep: (s) => steps.push(s) })
    await expect(flow.begin(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom')
    expect(flow.step()).toBe('idle')
  })
})

describe('the question', () => {
  const html = renderToStaticMarkup(createElement(SignOutConfirm, { flow: { question: true, confirm: noop, cancel: noop } }))
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  it('says what happens, in short true words', () => {
    expect(UNSYNCED_SIGN_OUT_WARNING).toBe(
      'Some of your progress hasn’t reached your account yet. If you sign out now, it stays on this device and syncs the next time you sign in here.',
    )
    expect(text).toContain('Sign out now?')
    expect(text).toContain(UNSYNCED_SIGN_OUT_WARNING)
    expect(text).not.toContain(EM_DASH)
  })

  it('is a labelled, described dialog that starts on "Stay signed in"', () => {
    const dialog = /<dialog [^>]*>/.exec(html)?.[0] ?? ''
    const labelledBy = /aria-labelledby="([^"]+)"/.exec(dialog)?.[1] ?? ''
    const describedBy = /aria-describedby="([^"]+)"/.exec(dialog)?.[1] ?? ''
    expect(html).toMatch(new RegExp(`id="${labelledBy}"[^>]*>Sign out now\\?<`))
    expect(html).toMatch(new RegExp(`id="${describedBy}"[^>]*><p>${UNSYNCED_SIGN_OUT_WARNING}</p>`))
    const buttons = [...html.matchAll(/<button ([^>]*)>([^<]*)<\/button>/g)].map((m) => ({ attrs: m[1], label: m[2] }))
    expect(buttons.map((b) => b.label)).toEqual(['Stay signed in', 'Sign out anyway'])
    expect(buttons[0].attrs).toContain('data-autofocus')
  })

  it('is closed until the flow asks', () => {
    const closed = renderToStaticMarkup(createElement(SignOutConfirm, { flow: { question: false, confirm: noop, cancel: noop } }))
    expect(closed).not.toContain(UNSYNCED_SIGN_OUT_WARNING)
  })
})

describe('every Sign out button', () => {
  const entryPoints = { 'the account menu': menuSource, 'the account page': accountPageSource, Settings: settingsPageSource }

  it('goes through the flow, so each asks before signing out with progress that hasn’t synced', () => {
    for (const [name, source] of Object.entries(entryPoints)) {
      expect(source, name).toMatch(/const signOutFlow = useSignOutFlow\(/)
      expect(source, name).toContain('<SignOutConfirm flow={signOutFlow} />')
      // the button starts the flow, not the sign-out itself
      expect(source, name).toMatch(/(onClick|onSignOut)=\{signOutFlow\.begin\}/)
    }
  })

  it('stays focusable while it works (aria-disabled, not disabled), so the question can give focus back to it', () => {
    for (const [name, source] of Object.entries(entryPoints)) {
      // the Sign out button's opening tag (the menu's item calls the flow's begin as onSignOut)
      const tag = /<button\b[^>]*onClick=\{(?:signOutFlow\.begin|onSignOut)\}[^>]*>/.exec(source)?.[0] ?? ''
      expect(tag, name).toMatch(/aria-disabled=\{signingOut \|\| undefined\}/)
      expect(tag, name).not.toMatch(/(?<!-)disabled=\{signingOut/)
    }
  })

  it('checks the sign-out guards only once the student goes ahead (after the upload or the question)', () => {
    // canSignOut pauses an admin upload when it agrees: never for someone who then stays signed in
    for (const [name, source] of Object.entries(entryPoints)) {
      const finish = /useSignOutFlow\(async \(\) => \{[\s\S]*?\n {2}\}\)|async function finishSignOut\(\) \{[\s\S]*?\n {2}\}/.exec(source)?.[0] ?? ''
      expect(finish, name).toContain('canSignOut()')
      expect(source.split('canSignOut()').length - 1, name).toBe(1)
    }
  })
})
