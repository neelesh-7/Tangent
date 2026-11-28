import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryStorage } from './testStorage'

type Prefs = typeof import('./preferences')

let storage: MemoryStorage
let attrs: Map<string, string>

async function load(): Promise<Prefs> {
  vi.resetModules()
  return import('./preferences')
}

beforeEach(() => {
  storage = new MemoryStorage()
  attrs = new Map()
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('document', {
    documentElement: {
      setAttribute: (k: string, v: string) => attrs.set(k, v),
      removeAttribute: (k: string) => attrs.delete(k),
    },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('reduce motion', () => {
  it('defaults to matching the device and sets nothing on <html>', async () => {
    const p = await load()
    expect(p.getMotionPreference()).toBe('system')
    p.applyMotionPreference()
    expect(attrs.has(p.REDUCE_MOTION_ATTR)).toBe(false)
  })

  it('"Always reduce" is saved and puts data-reduce-motion on <html>; switching back removes it', async () => {
    const p = await load()
    p.setMotionPreference('reduce')
    expect(storage.getItem(p.PREF_KEYS.motion)).toBe('reduce')
    expect(attrs.get('data-reduce-motion')).toBe('true')
    // survives a reload
    const again = await load()
    expect(again.getMotionPreference()).toBe('reduce')
    again.setMotionPreference('system')
    expect(storage.getItem(p.PREF_KEYS.motion)).toBeNull()
    expect(attrs.has('data-reduce-motion')).toBe(false)
  })
})

describe('weekly streak visibility', () => {
  it('is shown by default and can be hidden (and shown again)', async () => {
    const p = await load()
    expect(p.isStreakHidden()).toBe(false)
    p.setStreakHidden(true)
    expect((await load()).isStreakHidden()).toBe(true)
    p.setStreakHidden(false)
    expect(storage.getItem(p.PREF_KEYS.streakHidden)).toBeNull()
  })

  it('keeps working when storage refuses writes (in memory for this page)', async () => {
    storage.failWrites = true
    const p = await load()
    p.setStreakHidden(true)
    expect(p.isStreakHidden()).toBe(true)
  })
})

describe('the first visit (where the Days active calendar starts)', () => {
  it('is noted as soon as the site loads, before anything is watched or answered, and kept after', async () => {
    vi.useFakeTimers({ now: new Date(2026, 1, 10, 9) })
    try {
      const p = await load()
      const first = new Date(2026, 1, 10, 9).getTime()
      expect(storage.getItem(p.PREF_KEYS.firstVisit)).toBe(String(first))
      expect(p.readFirstVisit()).toBe(first)
      // a later page load keeps the first one
      vi.setSystemTime(new Date(2026, 10, 28, 12))
      const later = await load()
      expect(later.readFirstVisit()).toBe(first)
      expect(later.recordFirstVisit()).toBe(first)
    } finally {
      vi.useRealTimers()
    }
  })

  it('takes the earlier time when the kept one lies ahead (a clock that was set wrong), and ignores junk', async () => {
    const p = await load()
    storage.setItem(p.PREF_KEYS.firstVisit, String(Date.now() + 86_400_000))
    const now = Date.now()
    expect(p.recordFirstVisit(now)).toBe(now)
    storage.setItem(p.PREF_KEYS.firstVisit, 'not a time')
    expect(p.readFirstVisit()).toBeNull()
  })

  it('starts again today after a reset', async () => {
    const p = await load()
    p.restartFirstVisit(5_000)
    expect(p.readFirstVisit()).toBe(5_000)
  })
})
