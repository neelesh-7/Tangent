/**
 * The Report a mistake dialog uses the curly apostrophe the rest of the copy uses, and says it can’t
 * reach Tangent in the same words as the account messages, so one sentence never reads two ways.
 */
import { describe, expect, it } from 'vitest'
import { friendlyMessage } from '../../lib/progress/accountErrors'
import reportButtonSrc from './ReportButton.tsx?raw'

/** The code without its comments: only what a student reads is checked. */
const code = (src: string) => src.replace(/\{\/\*[\s\S]*?\*\/\}|\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

describe('the report dialog’s text', () => {
  const text = code(reportButtonSrc).replace(/\s+/g, ' ')

  it('uses the curly apostrophe everywhere', () => {
    expect(text).toContain('What’s wrong?')
    expect(text).toContain('You’re offline, so your report is saved on this device. It will be sent automatically when you’re back online.')
    expect(text).toContain('We don’t collect your name or email.')
    expect(text).toContain(' Because you’re signed in, the report is linked to your account.')
    // a letter, a straight apostrophe, a letter: a contraction or possessive in the copy
    expect(text).not.toMatch(/[A-Za-z]'[A-Za-z]/)
  })

  it('says it can’t reach Tangent in the account messages’ words', () => {
    const offline = /offline: '([^']*)'/.exec(text)?.[1]
    expect(offline).toBe('Can’t reach Tangent right now. Check your connection and try again.')
    expect(offline).toBe(friendlyMessage('network'))
  })
})
