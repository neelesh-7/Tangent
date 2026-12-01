/**
 * The saved volume (and a mute, saved as level 0) holds on every load path: a fresh load, a reload,
 * in-app navigation, back and forward. Each lesson mounts a new <video>, which starts at full volume;
 * the player used to copy that 1.0 into its state at mount and play it once the metadata arrived, so
 * a saved 0.60 played at 1.0 unless the metadata happened to be in first. The player now gives the
 * element the saved level before anything reads it back, and unmuting from a saved 0 saves the level
 * the sound comes back at, so the next lesson does not start muted again.
 * (Pure functions and source: the tests run without a DOM.)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEYS } from '../../config'
import { MemoryStorage } from '../../lib/progress/testStorage'
import playerSrc from './Html5Player.tsx?raw'
import { applyVolume, loadVolume, saveVolume } from './prefs'

/** a <video> as the browser makes it: full volume, not muted */
const newElement = () => ({ volume: 1, muted: false })

describe('applyVolume', () => {
  it('puts the saved level on a new element', () => {
    const media = newElement()
    applyVolume(media, 0.6)
    expect(media).toEqual({ volume: 0.6, muted: false })
  })

  it('mutes for a saved 0, as the slider does when it reaches 0', () => {
    const media = newElement()
    applyVolume(media, 0)
    expect(media).toEqual({ volume: 0, muted: true })
  })

  it('never unmutes a learner who muted with m', () => {
    const media = { volume: 0.6, muted: true }
    applyVolume(media, 0.6)
    expect(media).toEqual({ volume: 0.6, muted: true })
  })
})

describe('the saved level', () => {
  let storage: MemoryStorage

  beforeEach(() => {
    storage = new MemoryStorage()
    vi.stubGlobal('window', { localStorage: storage })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('comes back as it was saved, full volume stored as nothing', () => {
    saveVolume(0.6)
    expect(storage.getItem(STORAGE_KEYS.videoVolume)).toBe('0.60')
    expect(loadVolume()).toBe(0.6)
    saveVolume(0)
    expect(loadVolume()).toBe(0)
    saveVolume(1)
    expect(storage.getItem(STORAGE_KEYS.videoVolume)).toBeNull()
    expect(loadVolume()).toBe(1)
  })
})

describe('the player', () => {
  // the media element effect, from adding its listeners to its cleanup
  const mount = /map\.forEach\(\(\[name, fn\]\) => media\.addEventListener\(name, fn\)\)([\s\S]*?)return \(\) =>/.exec(playerSrc)?.[1] ?? ''

  it('gives a new element the saved level before it reads the level back', () => {
    const apply = mount.indexOf('applyVolume(media, prefsRef.current.volume)')
    expect(apply).toBeGreaterThanOrEqual(0)
    expect(apply).toBeLessThan(mount.indexOf('onMeta()'))
    expect(apply).toBeLessThan(mount.indexOf('onVolume()'))
  })

  it('saves the level only when the learner sets it, never what the element reports', () => {
    expect(playerSrc.match(/saveVolume\(/g)).toHaveLength(2)
    expect(playerSrc).toMatch(/const changeVolume = \(v: number\) => \{[^}]*saveVolume\(v\)/)
  })

  it('saves the 0.5 that unmuting from a saved 0 comes back at, so the next lesson has sound', () => {
    expect(playerSrc).toMatch(/if \(!v\.muted && v\.volume === 0\) \{\s*v\.volume = 0\.5\s*saveVolume\(0\.5\)\s*\}/)
  })
})
