import { afterEach, describe, expect, it, vi } from 'vitest'
import { activeCallouts, calloutSetKey, DEFAULT_CALLOUT_SEC, prepareCallouts } from './callouts'
import {
  autoQuality,
  effectiveQuality,
  NARROW_VIEWPORT_QUERY,
  readPlaybackEnv,
  SD_BELOW_VIEWPORT_PX,
  sourceFor,
  subscribePlaybackEnv,
  type PlaybackEnv,
} from './quality'
import qualitySrc from './quality.ts?raw'

describe('prepareCallouts', () => {
  it('sorts by start time and gives stable keys', () => {
    const out = prepareCallouts([
      { t: 30, until: 36, kind: 'key-step', text: 'b' },
      { t: 10, until: 14, kind: 'correction', text: 'a' },
    ])
    expect(out.map((c) => c.text)).toEqual(['a', 'b'])
    expect(out[0].key).toBe('correction@10#1')
    expect(prepareCallouts([{ t: 10, until: 14, kind: 'correction', text: 'a' }])[0].key).not.toBe(out[1].key)
  })

  it('drops empty or unusable callouts and repairs a bad `until`', () => {
    const out = prepareCallouts([
      { t: 5, until: 2, kind: 'title', text: 'Title' },
      { t: Number.NaN, until: 9, kind: 'title', text: 'x' },
      { t: 3, until: 9, kind: 'title', text: '   ' },
    ])
    expect(out).toHaveLength(1)
    expect(out[0].until).toBe(5 + DEFAULT_CALLOUT_SEC)
  })

  it('handles a missing list', () => {
    expect(prepareCallouts(undefined)).toEqual([])
  })
})

describe('activeCallouts', () => {
  const list = prepareCallouts([
    { t: 10, until: 15, kind: 'correction', text: 'a' },
    { t: 12, until: 20, kind: 'title', text: 'b' },
  ])
  it('is inclusive at the start and exclusive at the end', () => {
    expect(activeCallouts(list, 9.9)).toHaveLength(0)
    expect(activeCallouts(list, 10).map((c) => c.text)).toEqual(['a'])
    expect(activeCallouts(list, 13).map((c) => c.text)).toEqual(['a', 'b'])
    expect(activeCallouts(list, 15).map((c) => c.text)).toEqual(['b'])
    expect(activeCallouts(list, 20)).toHaveLength(0)
  })
  it('set key ignores order', () => {
    expect(calloutSetKey([list[1], list[0]])).toBe(calloutSetKey(list))
    expect(calloutSetKey([])).toBe('')
  })
})

describe('quality', () => {
  const desktop: PlaybackEnv = { narrowViewport: false, saveData: false, effectiveType: '4g' }
  it('plays 1080p on a wide viewport with a good connection', () => {
    expect(autoQuality(desktop)).toBe('hd')
    expect(autoQuality({ ...desktop, effectiveType: null })).toBe('hd')
  })
  it('plays 720p below 900 px, on data saver, or on 2g/3g', () => {
    expect(autoQuality({ ...desktop, narrowViewport: true })).toBe('sd')
    expect(autoQuality({ ...desktop, saveData: true })).toBe('sd')
    expect(autoQuality({ ...desktop, effectiveType: '3g' })).toBe('sd')
    expect(autoQuality({ ...desktop, effectiveType: '2g' })).toBe('sd')
    expect(autoQuality({ ...desktop, effectiveType: 'slow-2g' })).toBe('sd')
  })
  it('honours a manual choice, but only when a 720p file exists', () => {
    expect(effectiveQuality('sd', 'hd', true)).toBe('sd')
    expect(effectiveQuality('hd', 'sd', true)).toBe('hd')
    expect(effectiveQuality('auto', 'sd', true)).toBe('sd')
    expect(effectiveQuality('sd', 'sd', false)).toBe('hd')
  })
  it('picks the matching file', () => {
    const v = { src: '/a.mp4', srcSd: '/a-720p.mp4' }
    expect(sourceFor(v, 'sd')).toBe('/a-720p.mp4')
    expect(sourceFor(v, 'hd')).toBe('/a.mp4')
    expect(sourceFor({ src: '/a.mp4' }, 'sd')).toBe('/a.mp4')
  })
})

describe('Auto quality in the browser', () => {
  /** listeners on the stub's media query lists */
  let listeners: { query: string; type: string; fn: () => void }[] = []
  /** A browser whose viewport is `width` px wide: its matchMedia answers a max-width query for that width. */
  const stubBrowser = (width: number, connection?: object) => {
    listeners = []
    const viewport = { width }
    const innerWidth = vi.fn(() => viewport.width)
    const matchMedia = vi.fn((query: string) => {
      const max = /^\(max-width: ([\d.]+)px\)$/.exec(query)
      expect(max, query).not.toBeNull()
      return {
        media: query,
        // live, as a browser's list is
        get matches() {
          return viewport.width <= Number(max![1])
        },
        addEventListener: (type: string, fn: () => void) => listeners.push({ query, type, fn }),
        removeEventListener: (type: string, fn: () => void) => {
          listeners = listeners.filter((l) => l.type !== type || l.fn !== fn)
        },
      }
    })
    const win = {
      get innerWidth() {
        return innerWidth()
      },
      matchMedia,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }
    vi.stubGlobal('window', win)
    vi.stubGlobal('navigator', { connection })
    return { win, innerWidth, matchMedia, viewport }
  }
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks whether the viewport is under 900 px with a media query (checks of Dec 6)', () => {
    expect(SD_BELOW_VIEWPORT_PX).toBe(900)
    expect(NARROW_VIEWPORT_QUERY).toBe('(max-width: 899.98px)')
  })

  it('starts a phone on 720p and a desktop on 1080p, as innerWidth under 900 px did, and never reads innerWidth', () => {
    // innerWidth laid the page out on a phone, inside React's commit on opening a lesson
    const cases = [
      [320, 'sd'],
      [375, 'sd'],
      [390, 'sd'],
      [768, 'sd'],
      [899, 'sd'],
      [900, 'hd'],
      [1024, 'hd'],
      [1280, 'hd'],
      [1440, 'hd'],
    ] as const
    for (const [width, quality] of cases) {
      const { innerWidth } = stubBrowser(width)
      expect(autoQuality(readPlaybackEnv()), `${width} px`).toBe(quality)
      expect(innerWidth).not.toHaveBeenCalled()
    }
    expect(qualitySrc).not.toContain('window.innerWidth')
  })

  it('still plays 720p on a wide viewport with data saver or a slow connection', () => {
    stubBrowser(1440, { saveData: true })
    expect(autoQuality(readPlaybackEnv())).toBe('sd')
    stubBrowser(1440, { effectiveType: '3g' })
    expect(autoQuality(readPlaybackEnv())).toBe('sd')
    stubBrowser(1440, { effectiveType: '4g', saveData: false })
    expect(autoQuality(readPlaybackEnv())).toBe('hd')
  })

  it('is told when the viewport crosses 900 px or the connection changes, not on every resize', () => {
    const conn = { addEventListener: vi.fn(), removeEventListener: vi.fn() }
    const { win } = stubBrowser(375, conn)
    const onChange = () => {}
    const stop = subscribePlaybackEnv(onChange)
    expect(listeners).toEqual([{ query: NARROW_VIEWPORT_QUERY, type: 'change', fn: onChange }])
    expect(conn.addEventListener).toHaveBeenCalledWith('change', onChange)
    expect(win.addEventListener).not.toHaveBeenCalled()
    expect(qualitySrc).not.toContain("'resize'")
    stop()
    expect(listeners).toEqual([])
    expect(conn.removeEventListener).toHaveBeenCalledWith('change', onChange)
  })

  it('makes the media query list once and reads it live, as React reads the Auto choice on every render', () => {
    const { matchMedia, viewport } = stubBrowser(768)
    const onChange = vi.fn()
    const stop = subscribePlaybackEnv(onChange)
    for (let i = 0; i < 5; i++) expect(readPlaybackEnv().narrowViewport).toBe(true)
    // a tablet turns: the list it listens to is the list that is read
    viewport.width = 1024
    for (const l of listeners) l.fn()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(autoQuality(readPlaybackEnv())).toBe('hd')
    stop()
    expect(listeners).toEqual([])
    expect(matchMedia).toHaveBeenCalledTimes(1)
  })

  it('outside a browser reads nothing and plays 1080p', () => {
    expect(typeof window).toBe('undefined')
    expect(readPlaybackEnv().narrowViewport).toBe(false)
    expect(subscribePlaybackEnv(() => {})).toBeTypeOf('function')
  })
})
