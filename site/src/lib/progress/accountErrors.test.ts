/**
 * The account's client-side checks follow the server's rules exactly (server/auth.ts), so a password
 * the server would refuse is refused here first, with a message that says what is wrong.
 */
import { describe, expect, it } from 'vitest'
import authSource from '../../../server/auth.ts?raw'
import { AccountError, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, checkPassword, errorField, friendlyMessage, passwordLength } from './accountErrors'
import accountErrorsSource from './accountErrors.ts?raw'

const EM_DASH = String.fromCharCode(0x2014)
const serverLimit = (name: string) => Number(new RegExp(`export const ${name} = (\\d+)`).exec(authSource)?.[1])

describe('a new password (sign-up, change password)', () => {
  it('has the server’s limits', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(serverLimit('PASSWORD_MIN'))
    expect(MAX_PASSWORD_LENGTH).toBe(serverLimit('PASSWORD_MAX'))
    // and counts like the server: code points
    expect(authSource).toContain('const len = [...password].length')
  })

  it('takes 6 to 200 characters', () => {
    expect(checkPassword('', 'signup')).toBe('missing_password')
    expect(checkPassword('12345', 'signup')).toBe('weak_password')
    expect(checkPassword('123456', 'signup')).toBeNull()
    expect(checkPassword('x'.repeat(200), 'signup')).toBeNull()
    // the server answered weak_password for this, shown as "Use at least 6 characters."
    expect(checkPassword('Zq7' + 'x'.repeat(198), 'signup')).toBe('password_too_long')
  })

  it('counts characters as a person sees them, as the server does (an emoji is one)', () => {
    const emoji = '\u{1F600}'
    expect(emoji.length).toBe(2)
    expect(passwordLength(emoji.repeat(3))).toBe(3)
    // 6 UTF-16 units but 3 characters: the server refuses it, so does this
    expect(checkPassword(emoji.repeat(3), 'signup')).toBe('weak_password')
    expect(checkPassword(emoji.repeat(200), 'signup')).toBeNull()
    expect(checkPassword(emoji.repeat(201), 'signup')).toBe('password_too_long')
  })

  it('says it is too long under the password box, in its own words', () => {
    expect(friendlyMessage('password_too_long')).toBe('Use 200 characters or fewer.')
    expect(errorField('password_too_long')).toBe('password')
    const e = new AccountError('password_too_long')
    expect(e).toMatchObject({ code: 'password_too_long', field: 'password', message: 'Use 200 characters or fewer.' })
    expect(e.message).not.toContain(EM_DASH)
    // the short one keeps its message
    expect(friendlyMessage('weak_password')).toBe('Use at least 6 characters.')
  })
})

describe('the messages', () => {
  // every code in the MESSAGES table, read from the source so a new one is checked too
  const table = /const MESSAGES[^{]*\{([\s\S]*?)\n\}/.exec(accountErrorsSource)?.[1] ?? ''
  const codes = [...table.matchAll(/^\s+(\w+):/gm)].map((m) => m[1])

  it('write an apostrophe the curly way (’), as the rest of the site does', () => {
    expect(codes.length).toBeGreaterThan(20)
    for (const code of [...codes, 'unknown']) expect(friendlyMessage(code), code).not.toContain("'")
  })

  it('say a lost connection in short plain words', () => {
    expect(friendlyMessage('network')).toBe('Can’t reach Tangent right now. Check your connection and try again.')
    expect(friendlyMessage('timeout')).toBe(friendlyMessage('network'))
  })
})

describe('signing in', () => {
  it('only needs a password: a long one gets the server’s answer (no account can have it)', () => {
    expect(checkPassword('', 'signin')).toBe('missing_password')
    expect(checkPassword('x'.repeat(201), 'signin')).toBeNull()
    expect(checkPassword('123', 'signin')).toBeNull()
  })
})
