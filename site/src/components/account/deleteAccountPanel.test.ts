/**
 * The "Delete account" confirm panel, rendered to static markup (the tests run without a DOM):
 * the warning and the button labels the owner asked for, a labelled password box described by
 * the warning, and no em dashes anywhere in the copy.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { friendlyMessage } from '../../lib/progress/accountErrors'
import { ACCOUNT_DELETED_MESSAGE, DELETE_ACCOUNT_WARNING } from './copy'
import { DeleteAccountPanel } from './DeleteAccountPanel'

const EM_DASH = String.fromCharCode(0x2014)
const noop = () => {}
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function render(): string {
  return renderToStaticMarkup(createElement(DeleteAccountPanel, { id: 'delete-panel', onCancel: noop, onDeleted: noop }))
}

describe('DeleteAccountPanel', () => {
  const html = render()
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

  it('says what is deleted, what stays and that it is final', () => {
    expect(DELETE_ACCOUNT_WARNING).toBe(
      'This deletes your username and your saved progress from Tangent’s server. Progress in this browser stays. This can’t be undone.',
    )
    expect(text).toContain(DELETE_ACCOUNT_WARNING)
    expect(text).toContain('Delete my account')
    expect(text).toContain('Cancel')
  })

  it('has a labelled password box that the warning describes', () => {
    const input = /<input[^>]*type="password"[^>]*>/.exec(html)?.[0] ?? ''
    const id = /id="([^"]+)"/.exec(input)?.[1]
    expect(id).toBeTruthy()
    expect(html).toContain(`for="${id}"`)
    expect(text).toContain('Type your password to confirm')
    expect(input.toLowerCase()).toContain('autocomplete="current-password"')
    const describedBy = (/aria-describedby="([^"]+)"/.exec(input)?.[1] ?? '').split(' ')
    expect(describedBy).toHaveLength(1)
    expect(html).toMatch(new RegExp(`id="${escapeRegExp(describedBy[0])}"[^>]*>${escapeRegExp(DELETE_ACCOUNT_WARNING)}<`))
    expect(html).toContain('id="delete-panel"')
    expect(html).toContain('role="group"')
  })

  it('uses short, plain error and notice copy without em dashes', () => {
    expect(friendlyMessage('admin_account')).toBe('This account is an admin account, so it can’t be deleted here.')
    expect(ACCOUNT_DELETED_MESSAGE).toBe('Your account is deleted. Your progress in this browser is still here.')
    for (const s of [
      text,
      ACCOUNT_DELETED_MESSAGE,
      ...['wrong_password', 'rate_limited', 'admin_account', 'delete_unknown', 'delete_unknown_signed_out', 'delete_not_signed_in', 'delete_not_available'].map(
        friendlyMessage,
      ),
    ]) {
      expect(s).not.toContain(EM_DASH)
    }
  })

  it('never says nothing was deleted when it can’t know', () => {
    // no answer came back (the server may have deleted it), or a retry after a delete that went through
    for (const code of ['delete_unknown', 'delete_unknown_signed_out', 'delete_not_signed_in']) {
      expect(friendlyMessage(code)).not.toMatch(/nothing was deleted/i)
    }
    expect(friendlyMessage('delete_unknown')).toBe('We couldn’t tell if your account was deleted. Check your connection and try again.')
    expect(friendlyMessage('delete_not_signed_in')).toBe('You’re signed out on this device. Sign in again if you still want to delete your account.')
  })
})
