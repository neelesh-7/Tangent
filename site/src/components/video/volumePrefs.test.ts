/**
 * The saved volume and mute hold on every load path: a fresh load, a reload, in-app navigation, back
 * and forward. Each lesson mounts a new <video>, which starts at full volume with sound; the player
 * used to copy that 1.0 into its state at mount and play it once the metadata arrived, so a saved
 * 0.60 played at 1.0 unless the metadata happened to be in first. The player now gives the element
 * the saved level before anything reads it back, and unmuting from a saved 0 saves the level the
 * sound comes back at, so the next lesson does not start muted again. A mute made with the Mute
 * button or the m key is saved too (it used to last only until a reload); the slider saves its own
 * mute as level 0, and a level above 0 ends a saved mute.
 * (Pure functions and source: the tests run without a DOM.)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEYS } from '../../config'
import { MemoryStorage } from '../../lib/progress/testStorage'
import playerSrc from './Html5Player.tsx?raw'
import { applyVolume, loadMuted, loadVolume, saveMuted, saveVolume } from './prefs'
import volumeSrc from './VolumeControl.tsx?raw'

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
    applyVolume(media, 0.6, false)
    expect(media).toEqual({ volume: 0.6, muted: true })
  })

  it('mutes a new element for a saved mute, keeping the saved level for when the sound comes back', () => {
    const media = newElement()
    applyVolume(media, 0.6, true)
    expect(media).toEqual({ volume: 0.6, muted: true })
    const full = newElement()
    applyVolume(full, 1, true)
    expect(full).toEqual({ volume: 1, muted: true })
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

describe('the saved mute', () => {
  let storage: MemoryStorage

  beforeEach(() => {
    storage = new MemoryStorage()
    vi.stubGlobal('window', { localStorage: storage })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('comes back as it was saved under its own key, sound on stored as nothing', () => {
    expect(STORAGE_KEYS.videoMuted).toBe('tangent.video.muted')
    expect(loadMuted()).toBe(false)
    saveMuted(true)
    expect(storage.getItem(STORAGE_KEYS.videoMuted)).toBe('on')
    expect(loadMuted()).toBe(true)
    saveMuted(false)
    expect(storage.getItem(STORAGE_KEYS.videoMuted)).toBeNull()
    expect(loadMuted()).toBe(false)
  })

  it('is kept apart from the level: a mute leaves the saved level as it was', () => {
    saveVolume(0.6)
    saveMuted(true)
    expect(loadVolume()).toBe(0.6)
    expect(loadMuted()).toBe(true)
  })
})

describe('the player', () => {
  // the media element effect, from adding its listeners to its cleanup
  const mount = /map\.forEach\(\(\[name, fn\]\) => media\.addEventListener\(name, fn\)\)([\s\S]*?)return \(\) =>/.exec(playerSrc)?.[1] ?? ''

  it('gives a new element the saved level before it reads the level back', () => {
    const apply = mount.indexOf('applyVolume(media, prefsRef.current.volume')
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

  // R592: a mute made with the Mute button or the m key used to be lost on a reload
  const toggleMute = /const toggleMute = \(\) => \{[\s\S]*?\n {2}\}\r?\n/.exec(playerSrc)?.[0] ?? ''
  const changeVolume = /const changeVolume = \(v: number\) => \{[\s\S]*?\n {2}\}\r?\n/.exec(playerSrc)?.[0] ?? ''

  it('saves the Mute button’s and the m key’s mute, and their unmute, as they flip it', () => {
    expect(toggleMute).toMatch(/v\.muted = !v\.muted\s*\/\/[^\n]*\n\s*saveMuted\(v\.muted\)/)
    // the m key and the button both come here
    expect(playerSrc).toMatch(/case 'm':\s*case 'M':\s*toggleMute\(\)/)
    expect(playerSrc).toContain('onToggleMute={toggleMute}')
    // unmuting from a saved 0 still brings the sound back at 0.5 (Dec 1)
    expect(toggleMute.indexOf('saveMuted(v.muted)')).toBeLessThan(toggleMute.indexOf('saveVolume(0.5)'))
  })

  it('ends a saved mute when the slider sets a level above 0 (a 0 saves its own mute, as level 0)', () => {
    expect(changeVolume).toMatch(/saveVolume\(v\)\s*\/\/[^\n]*\n\s*if \(v > 0\) saveMuted\(false\)/)
  })

  it('saves the mute only when the learner sets it, never what the element reports', () => {
    expect(playerSrc.match(/saveMuted\(/g)).toHaveLength(2)
    const onVolume = /const onVolume = \(\) => \{[\s\S]*?\}/.exec(playerSrc)?.[0] ?? ''
    expect(onVolume).toContain('setMuted(media.muted)')
    expect(onVolume).not.toContain('save')
  })

  it('gives a new element the saved mute with the saved level, before it reads them back', () => {
    const apply = mount.indexOf('applyVolume(media, prefsRef.current.volume, loadMuted() && muteButtonShown(containerRef.current))')
    expect(apply).toBeGreaterThanOrEqual(0)
    expect(apply).toBeLessThan(mount.indexOf('onMeta()'))
    expect(apply).toBeLessThan(mount.indexOf('onVolume()'))
  })

  it('applies a saved mute only where its Mute button shows, so a phone (no mute control) never starts silent for good', () => {
    // the button's wrapper is shown by the player's width (from 448 px): the player asks whether it has a box
    expect(volumeSrc).toMatch(/<div className="mr-1\.5 hidden items-center @md:flex" data-player-mute="">/)
    expect(playerSrc).toMatch(
      /function muteButtonShown\(player: HTMLElement \| null\): boolean \{\s*return \(player\?\.querySelector\('\[data-player-mute\]'\)\?\.getClientRects\(\)\.length \?\? 0\) > 0\s*\}/,
    )
  })
})
