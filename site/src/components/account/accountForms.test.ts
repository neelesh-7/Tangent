/**
 * The sign-up / sign-in form and the change-password form keep keyboard focus while they work, so an
 * error for the whole form (a wrong password, no connection) is heard from where the student was:
 * their submit button is aria-disabled while busy, never disabled (a disabled button drops focus to
 * the page), and onSubmit ignores presses meanwhile, as DeleteAccountPanel does. Static markup and
 * source checks (the tests run without a DOM).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { friendlyMessage } from '../../lib/progress/accountErrors'
import settingsPageSource from '../../pages/SettingsPage.tsx?raw'
import { AccountForm } from './AccountForm'
import accountFormSource from './AccountForm.tsx?raw'
import changePasswordSource from './ChangePasswordForm.tsx?raw'
import deletePanelSource from './DeleteAccountPanel.tsx?raw'

const forms = { AccountForm: accountFormSource, ChangePasswordForm: changePasswordSource }

/** The submit button's opening tag in a component's source. */
const submitTag = (source: string) => /<button\s+type="submit"[^>]*>/.exec(source)?.[0] ?? ''

describe('the account forms while they work', () => {
  it('keep the submit button focusable: aria-disabled, not disabled', () => {
    for (const [name, source] of Object.entries(forms)) {
      const tag = submitTag(source)
      expect(tag, name).toContain('aria-disabled={busy || undefined}')
      expect(tag, name).toContain('aria-busy={busy || undefined}')
      expect(tag, name).not.toMatch(/\sdisabled=/)
      // presses while busy do nothing
      expect(source, name).toMatch(/e\.preventDefault\(\)\s+if \(busy\) return/)
    }
    // the same pattern as the delete panel, which already kept focus
    expect(submitTag(deletePanelSource)).toContain('aria-disabled={busy || undefined}')
  })

  it('render a submit button with no disabled attribute', () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(AccountForm)))
    const button = /<button type="submit"([^>]*)>([^<]*)<\/button>/.exec(html)
    expect(button?.[2]).toBe('Create account')
    expect(button?.[1]).not.toMatch(/\sdisabled=""/)
  })

  it('say an error for the whole form in an alert, which a screen reader reads from the focused button', () => {
    for (const [name, source] of Object.entries(forms)) {
      expect(source, name).toMatch(/\{errors\.form \? \(\s*<div role="alert"/)
    }
  })
})

describe('changing the password ends the session (too many wrong tries, or it was already gone)', () => {
  it('says why in a long toast: Settings has switched to its signed-out view, so the form and its alert are gone', () => {
    expect(changePasswordSource).toMatch(/const SIGNED_OUT_CODES = new Set\(\['not_signed_in', 'password_tries_signed_out'\]\)/)
    expect(changePasswordSource).toMatch(/if \(SIGNED_OUT_CODES\.has\(ae\.code\)\) \{\s+showToast\(ae\.message, 'info', LONG_TOAST_MS\)/)
    expect(friendlyMessage('password_tries_signed_out')).toBe(
      'Too many wrong passwords, so you’ve been signed out on this device. Sign in again to change your password.',
    )
  })

  it('moves focus to the signed-out view’s link, as a sign-out does, and closes the form', () => {
    expect(settingsPageSource).toMatch(/if \(focusAfterSignOut\.current \|\| changing\) \{\s+focusAfterSignOut\.current = false\s+setChanging\(false\)\s+signedOutLinkRef\.current\?\.focus\(\)/)
  })
})
