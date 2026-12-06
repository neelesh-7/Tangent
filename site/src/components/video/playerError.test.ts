/**
 * A video that fails to load shows "We couldn’t load this video." with its Try again, however early it
 * fails. The <video> starts loading as React creates it, a render before the player's listeners are on,
 * and a failure in that gap (an offline visit, or a cache read the browser refused) was missed: the
 * poster stayed, its Play did nothing, Forward only moved the time, and the failure was not counted in
 * "Videos that didn't load" (checks of Dec 6).
 * (Source: the tests run without a DOM.)
 */
import { describe, expect, it } from 'vitest'
import playerSrc from './Html5Player.tsx?raw'

/** the effect that puts the player's listeners on the <video> */
const effect = playerSrc.slice(playerSrc.indexOf('// ---- media element events'), playerSrc.indexOf('// Later deep links'))
/** the body of play(), which every Play goes through */
const playBody = /const play = useCallback\(\(\) => \{([\s\S]*?)\n {2}\}, \[raiseError\]\)/.exec(playerSrc)?.[1] ?? ''

describe('a video that fails before the player listens', () => {
  it('found the listeners and play()', () => {
    expect(effect).toContain("['error', onError]")
    expect(playBody).toContain('v.play()')
  })

  it('shows the error as soon as the listeners are on, as the error event would have', () => {
    const listening = effect.indexOf('map.forEach(([name, fn]) => media.addEventListener(name, fn))')
    const check = effect.indexOf('if (media.error) onError()')
    expect(listening).toBeGreaterThan(0)
    expect(check).toBeGreaterThan(listening)
    // the event's own handler: the error shows (through raiseError, which notes where focus was first)
    // and the spinners stop
    expect(effect).toMatch(/const onError = \(\) => \{\s*raiseError\(\)\s*setWaiting\(false\)\s*setSwitching\(false\)/)
    // as metadata that came in first is read
    expect(effect).toContain('if (media.readyState >= 1) onMeta()')
  })

  it('shows the error when Play is refused by an element that has failed, and only then', () => {
    expect(playBody).toMatch(/v\.play\(\)\.catch\(\(\) => \{[\s\S]*?if \(v\.error\) raiseError\(\)\s*\}\)/)
    // a refusal by the autoplay policy, or a play cut short by a pause, leaves no error on the element
    expect(playBody.match(/raiseError\(/g)).toHaveLength(1)
    expect(playBody).not.toContain('setError(')
  })

  it('then offers Try again, which clears the error and loads the video again, and counts the failure once', () => {
    expect(playerSrc).toMatch(/\{error \? \(\s*(?:\/\/[^\n]*\n\s*)*<div role="alert"/)
    expect(playerSrc).toContain('We couldn’t load this video.')
    // (the error message's block in playerLayout.test.ts pins where focus goes between the two)
    expect(playerSrc).toMatch(/flushSync\(\(\) => setError\(false\)\)\s*playPauseRef\.current\?\.focus\(\{ preventScroll: true \}\)\s*videoRef\.current\?\.load\(\)/)
    expect(playerSrc).toMatch(/if \(!error \|\| errorCounted\.current\) return\s*errorCounted\.current = true\s*statsVideoError\(lessonId\)/)
  })
})
