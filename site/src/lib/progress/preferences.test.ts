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
