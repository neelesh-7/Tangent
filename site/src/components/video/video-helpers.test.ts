import { describe, expect, it } from 'vitest'
import { activeCallouts, calloutSetKey, DEFAULT_CALLOUT_SEC, prepareCallouts } from './callouts'
import { autoQuality, effectiveQuality, sourceFor, type PlaybackEnv } from './quality'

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
  const desktop: PlaybackEnv = { viewportWidth: 1440, saveData: false, effectiveType: '4g' }
  it('plays 1080p on a wide viewport with a good connection', () => {
    expect(autoQuality(desktop)).toBe('hd')
    expect(autoQuality({ ...desktop, effectiveType: null })).toBe('hd')
  })
  it('plays 720p below 900 px, on data saver, or on 2g/3g', () => {
    expect(autoQuality({ ...desktop, viewportWidth: 899 })).toBe('sd')
    expect(autoQuality({ ...desktop, viewportWidth: 900 })).toBe('hd')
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
