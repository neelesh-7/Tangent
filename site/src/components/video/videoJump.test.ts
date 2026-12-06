/**
 * A "Watch this part" jump from the notes (or a line of the transcript) brings the player into view and
 * makes sure it lands there (revealPlayer in videoJump.ts, called by VideoPlayer's reveal). Simulations on
 * Dec 5 found the smooth scroll cut short on phones: at 390 x 844 the far jump on related-rates-cartesian
 * ended with the player's top at -16 px (target 72), at 375 x 812 on power-rule at -80, -57, 13 and 48, so
 * the picture sat under the 56 px header. The page's refresh no longer runs mid-scroll
 * (lib/motion/scroll.ts); this pins the second line of defence: once the scroll has ended, a player that
 * is not in place is scrolled to again. No DOM here: a stand-in page whose scroll position moves the
 * player.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createScrollWatch, SCROLL_STUCK_MS, type ScrollEvents } from '../../lib/motion'
import videoPlayerSrc from './VideoPlayer.tsx?raw'
import { JUMP_TRIES, jumpLanded, revealPlayer } from './videoJump'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const HEADER = 56 // 3.5rem
const PHONE_390 = { top: 72, bottom: 844 - 80 } // the room: under the header + 1rem, over the tab bar + 1rem
const PHONE_375 = { top: 72, bottom: 812 - 80 }
const LANDSCAPE = { top: 72, bottom: 375 - 80 }
const DESKTOP = { top: 72, bottom: 900 - 16 }
const band = (top: number, height: number) => ({ top, bottom: top + height })

describe('jumpLanded', () => {
  it('a jump that stopped with the picture under the header has not landed', () => {
    expect(jumpLanded(band(-16, 202), PHONE_390, HEADER, 16)).toBe(false) // the far jump at 390
    expect(jumpLanded(band(-95, 202), PHONE_390, HEADER, 16)).toBe(false)
    for (const top of [-80, -57, 13, 48]) expect(jumpLanded(band(top, 193), PHONE_375, HEADER, 16), String(top)).toBe(false)
    expect(jumpLanded(band(53, 202), PHONE_390, HEADER, 16)).toBe(false) // 3 px of the picture under the header
  })

  it('a player whole below the header has landed: where scroll padding puts it (72), or anywhere lower on screen', () => {
    expect(jumpLanded(band(72, 202), PHONE_390, HEADER, 16)).toBe(true)
    expect(jumpLanded(band(56, 193), PHONE_375, HEADER, 16)).toBe(true)
    expect(jumpLanded(band(55.6, 193), PHONE_375, HEADER, 16)).toBe(true) // under a pixel
    expect(jumpLanded(band(400, 193), PHONE_375, HEADER, 16)).toBe(true)
    expect(jumpLanded(band(72, 707), DESKTOP, HEADER, 16)).toBe(true)
  })

  it('a player whose control bar is under the tab bar has not landed (on a desktop, under the window’s edge)', () => {
    expect(jumpLanded(band(560, 193), PHONE_375, HEADER, 16)).toBe(false) // bottom 753, the tab bar from 748
    expect(jumpLanded(band(555, 193), PHONE_375, HEADER, 16)).toBe(true)
    expect(jumpLanded(band(200, 707), DESKTOP, HEADER, 16)).toBe(false)
  })

  it('a player taller than the room (a phone on its side) has landed once its control bar shows', () => {
    expect(jumpLanded(band(-26, 321), LANDSCAPE, HEADER, 16)).toBe(true)
    expect(jumpLanded(band(72, 321), LANDSCAPE, HEADER, 16)).toBe(false)
    expect(jumpLanded(band(-1049, 321), LANDSCAPE, HEADER, 16)).toBe(false)
  })
})

/**
 * The page at 390 x 844: the player 202 px tall at 564 px in the page, under a header and a tab bar.
 * `scrollIntoView` and `scrollBy` are recorded; the test moves the page to where each scroll ended and
 * fires the window's scroll events.
 */
function phonePage({ reduced = false, scrollY = 7410 } = {}) {
  const listeners = new Map<string, Set<() => void>>()
  const win: ScrollEvents & { fire(type: string): void } = {
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(fn)
    },
    removeEventListener: (type, fn) => void listeners.get(type)?.delete(fn),
    fire: (type) => {
      for (const fn of [...(listeners.get(type) ?? [])]) fn()
    },
  }
  const page = { y: scrollY }
  const scrollBy = vi.fn()
  vi.stubGlobal('window', {
    ...win,
    innerHeight: 844,
    scrollBy,
    matchMedia: (q: string) => ({ matches: q.includes('reduce') ? reduced : false }),
  })
  vi.stubGlobal('document', { documentElement: { hasAttribute: () => false } })
  vi.stubGlobal('getComputedStyle', () => ({ fontSize: '16px', scrollPaddingTop: '72px', scrollPaddingBottom: '80px' }))
  const scrollIntoView = vi.fn()
  const player = { getBoundingClientRect: () => band(564 - page.y, 202), scrollIntoView } as unknown as HTMLElement
  /** a scroll that ends with the page at `y` */
  const scrollTo = (y: number) => {
    for (let i = 0; i < 10; i++) {
      page.y += (y - page.y) / 2
      win.fire('scroll')
    }
    page.y = y
    win.fire('scroll')
    win.fire('scrollend')
  }
  const watch = createScrollWatch(win, { refresh: () => {}, scrollEnd: true })
  return { win, watch, page, player, scrollIntoView, scrollBy, scrollTo }
}

describe('revealPlayer: a jump lands with the whole player under the header', () => {
  it('the far notes jump at 390 that stopped at -16 is scrolled again, and ends at 72', () => {
    vi.useFakeTimers()
    const { win, watch, page, player, scrollIntoView, scrollTo } = phonePage()
    revealPlayer(player, { watch, input: win })
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'start', behavior: 'smooth' })
    scrollTo(580) // cut short: the player's top at -16
    expect(scrollIntoView).toHaveBeenCalledTimes(2)
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'start', behavior: 'smooth' })
    scrollTo(492)
    expect(player.getBoundingClientRect().top).toBe(72)
    expect(scrollIntoView).toHaveBeenCalledTimes(2)
    expect(page.y).toBe(492)
  })

  it('if the correction is cut short too, the last one is instant, so it cannot be cut', () => {
    vi.useFakeTimers()
    const { win, watch, player, scrollIntoView, scrollTo } = phonePage()
    revealPlayer(player, { watch, input: win })
    scrollTo(580)
    scrollTo(560)
    expect(scrollIntoView).toHaveBeenCalledTimes(JUMP_TRIES + 1)
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'start', behavior: 'auto' })
    scrollTo(492)
    expect(scrollIntoView).toHaveBeenCalledTimes(JUMP_TRIES + 1)
  })

  it('with motion reduced every scroll is instant', () => {
    vi.useFakeTimers()
    const { win, watch, player, scrollIntoView, scrollTo } = phonePage({ reduced: true })
    revealPlayer(player, { watch, input: win })
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'start', behavior: 'auto' })
    scrollTo(492)
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
  })

  it('leaves the page alone once the learner scrolls during the jump', () => {
    vi.useFakeTimers()
    const { win, watch, player, scrollIntoView, scrollTo } = phonePage()
    revealPlayer(player, { watch, input: win })
    win.fire('touchstart')
    scrollTo(3000)
    vi.advanceTimersByTime(SCROLL_STUCK_MS * 2)
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
  })

  it('does not scroll at all when the player is already in place', () => {
    vi.useFakeTimers()
    const { win, watch, player, scrollIntoView, scrollBy } = phonePage({ scrollY: 492 })
    revealPlayer(player, { watch, input: win })
    expect(scrollIntoView).not.toHaveBeenCalled()
    expect(scrollBy).not.toHaveBeenCalled()
  })
})

describe('VideoPlayer wiring', () => {
  it('every jump (chapter, callout, the page’s seek) goes through revealPlayer, which stops the last check first', () => {
    const reveal = videoPlayerSrc.slice(videoPlayerSrc.indexOf('const reveal = () => {'), videoPlayerSrc.indexOf('const jumpTo'))
    expect(reveal).toMatch(/stopJump\.current\(\)\s*stopJump\.current = revealPlayer\(el\)/)
    expect(videoPlayerSrc).toMatch(/const jumpTo = \(t: number\) => \{\s*reveal\(\)/)
    // the check stops when the player goes
    expect(videoPlayerSrc).toContain('useEffect(() => () => stopJump.current(), [])')
    expect(videoPlayerSrc).toContain("import { revealPlayer } from './videoJump'")
  })
})
