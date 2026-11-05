import { describe, expect, it } from 'vitest'
import { REPORT_MESSAGE_MAX, cleanContext, cleanMessage, createIpHasher } from './reports.ts'

describe('cleanMessage', () => {
  it('trims, normalises line endings and strips control characters', () => {
    expect(cleanMessage('  a\r\nb\rc\u0000\u0007\u009B d\t ')).toBe('a\nb\nc d')
  })

  it('strips zero-width and bidi characters (they could make the admin output lie)', () => {
    expect(cleanMessage('pay\u202Eetnemyap\u202C done\u200B\u200D\u2066x\u2069\uFEFF')).toBe('payetnemyap donex')
  })

  it('treats empty and missing messages as null', () => {
    expect(cleanMessage(undefined)).toBeNull()
    expect(cleanMessage(null)).toBeNull()
    expect(cleanMessage('   \n ')).toBeNull()
  })

  it('rejects non-strings and messages over the limit (counted in characters)', () => {
    expect(cleanMessage(5)).toBeUndefined()
    expect(cleanMessage({ text: 'x' })).toBeUndefined()
    expect(cleanMessage('x'.repeat(REPORT_MESSAGE_MAX))).toHaveLength(REPORT_MESSAGE_MAX)
    expect(cleanMessage('x'.repeat(REPORT_MESSAGE_MAX + 1))).toBeUndefined()
    expect(cleanMessage('é'.repeat(REPORT_MESSAGE_MAX))).not.toBeUndefined()
  })
})

describe('cleanContext', () => {
  it('keeps whitelisted, well-formed fields only', () => {
    expect(
      cleanContext({ lessonId: 'mcv4u.u1.l2', skillId: 'quotient-rule', seed: 7, difficulty: 3, path: '/lesson/x?y=1#z', email: 'a@b.c', name: 'P' }),
    ).toEqual({ lessonId: 'mcv4u.u1.l2', skillId: 'quotient-rule', seed: 7, difficulty: 3, path: '/lesson/x?y=1' })
  })

  it('drops malformed values instead of failing', () => {
    expect(cleanContext({ lessonId: '<script>', skillId: '', seed: Number.MAX_SAFE_INTEGER + 2, difficulty: -1, path: '//evil.example' })).toEqual({})
    expect(cleanContext({ path: '/a b' })).toEqual({})
    expect(cleanContext({ path: `/${'a'.repeat(400)}` })).toEqual({})
    // C1 controls (e.g. CSI, which a terminal acts on), bidi overrides and zero-width characters
    for (const ch of ['\u009B', '\u0085', '\u202E', '\u2066', '\u200B', '\uFEFF']) expect(cleanContext({ path: `/x${ch}2J` }), JSON.stringify(ch)).toEqual({})
    expect(cleanContext({ path: '/lesson/%E2%80%AE?q=1' })).toEqual({ path: '/lesson/%E2%80%AE?q=1' })
  })

  it('accepts a missing context and rejects non-objects', () => {
    expect(cleanContext(undefined)).toEqual({})
    expect(cleanContext(null)).toEqual({})
    expect(cleanContext('x')).toBeUndefined()
    expect(cleanContext([])).toBeUndefined()
  })
})

describe('createIpHasher', () => {
  const DAY = 24 * 60 * 60 * 1000

  it('never returns the IP itself and is stable within a day', () => {
    let t = 10 * DAY + 1000
    const hasher = createIpHasher(() => t)
    const a = hasher.keys('203.0.113.9')
    expect(a.current).not.toContain('203.0.113.9')
    expect(a.current).toMatch(/^[A-Za-z0-9_-]{43}$/)
    t += DAY / 2
    expect(hasher.keys('203.0.113.9').current).toBe(a.current)
    expect(hasher.keys('203.0.113.10').current).not.toBe(a.current)
  })

  it('rotates the salt at UTC midnight and keeps yesterday’s key for counting only', () => {
    let t = 10 * DAY + 1000
    const hasher = createIpHasher(() => t)
    const day10 = hasher.keys('198.51.100.1')
    expect(day10.previous).toBeUndefined()
    t = 11 * DAY + 5
    const day11 = hasher.keys('198.51.100.1')
    expect(day11.current).not.toBe(day10.current)
    expect(day11.previous).toBe(day10.current)
    // after a gap of more than a day, nothing links back
    t = 13 * DAY
    const day13 = hasher.keys('198.51.100.1')
    expect(day13.previous).toBeUndefined()
    expect([day10.current, day11.current]).not.toContain(day13.current)
  })

  it('uses a different salt per process, so keys are not reproducible elsewhere', () => {
    const now = () => 5 * DAY
    expect(createIpHasher(now).keys('192.0.2.1').current).not.toBe(createIpHasher(now).keys('192.0.2.1').current)
  })
})
