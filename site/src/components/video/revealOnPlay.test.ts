/**
 * A tap that starts the video on a phone, or a jump from the notes, brings a control bar hidden under the
 * tab bar or the header back into view (revealOnPlay.ts). The numbers are the live site's at 375 x 812 and
 * on phones on their side: the room is the page's scroll padding, 72 px under the top (header + 1rem) and
 * 80 px over the bottom (tab bar + 1rem). (Pure functions and source: the tests run without a DOM.)
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import playerSrc from './Html5Player.tsx?raw'
import videoJumpSrc from './videoJump.ts?raw'
import { revealForPlay, revealScroll } from './revealOnPlay'

const PHONE = { top: 72, bottom: 812 - 80 } // 375 x 812
const LANDSCAPE = { top: 72, bottom: 375 - 80 } // 667 x 375

describe('revealScroll', () => {
  it('scrolls a control bar under the tab bar up just far enough', () => {
    // natural-logarithm, first visit: the control row at 768-812 under the tab bar at 748-812
    expect(revealScroll({ top: 623, bottom: 816 }, PHONE)).toBe(84)
    // quotient-rule, return visit (Your progress above the video): controls at 743-787
    expect(revealScroll({ top: 598, bottom: 791 }, PHONE)).toBe(59)
    // product-rule, return visit: video top 628, controls 773-817
    expect(revealScroll({ top: 628, bottom: 821 }, PHONE)).toBe(89)
    // 390 x 844: the button row half under the tab bar
    expect(revealScroll({ top: 603, bottom: 804 }, { top: 72, bottom: 844 - 80 })).toBe(40)
  })

  it('leaves a player that is already whole on screen where it is', () => {
    expect(revealScroll({ top: 495, bottom: 688 }, PHONE)).toBe(0)
    expect(revealScroll({ top: 72, bottom: 732 }, PHONE)).toBe(0)
    // under a pixel is not worth a scroll
    expect(revealScroll({ top: 400, bottom: 732.6 }, PHONE)).toBe(0)
  })

  it('leaves a control bar in the 1rem margin above the tab bar alone: it is not covered (local check of 2d65945)', () => {
    // natural-logarithm at 375 x 812, the player scrolled to 547-740: Pause at 692-736 is above the tab bar (748)
    expect(revealScroll({ top: 547, bottom: 740 }, PHONE)).toBe(0)
    expect(revealScroll({ top: 555, bottom: 748 }, PHONE)).toBe(0)
    // a pixel under the tab bar's top: then the whole player comes up into the room
    expect(revealScroll({ top: 556, bottom: 749 }, PHONE)).toBe(17)
    // under a pixel past it is not covered either (whole-pixel scrolling leaves 748.08 at best)
    expect(revealScroll({ top: 555.14, bottom: 748.08 }, PHONE)).toBe(0)
    // the margin is 1rem: a larger root font size widens it
    expect(revealScroll({ top: 560, bottom: 753 }, PHONE, 24)).toBe(0)
  })

  it('brings the bar back from under the header as soon as the player’s bottom is above the room', () => {
    // the bar sits above the player's bottom edge: with that edge at 60 (header 56), Pause is at 16-60,
    // almost all under the header
    expect(revealScroll({ top: -133, bottom: 60 }, PHONE)).toBe(-205)
    expect(revealScroll({ top: -122, bottom: 71 }, PHONE)).toBe(-194)
    expect(revealScroll({ top: -121.5, bottom: 71.5 }, PHONE)).toBe(0)
  })

  it('leaves a player whose top the learner scrolled under the header alone while its control bar shows', () => {
    // paused, scrolled down to read the notes: a tap on Play in the control bar does not move the page
    expect(revealScroll({ top: 40, bottom: 233 }, PHONE)).toBe(0)
    expect(revealScroll({ top: -40, bottom: 153 }, PHONE)).toBe(0)
  })

  it('brings a control bar hidden under the header back down: the whole player when it fits', () => {
    expect(revealScroll({ top: -150, bottom: 43 }, PHONE)).toBe(-222)
    // a phone on its side: the bottom lined up with the room's
    expect(revealScroll({ top: -400, bottom: -79 }, LANDSCAPE)).toBe(-374)
  })

  it('lines up the bottom of a player taller than the room, so its controls show', () => {
    // 667 x 375: the player is 321 px, the room 223
    expect(revealScroll({ top: 71, bottom: 392 }, LANDSCAPE)).toBe(97)
    // its controls already show: nothing moves, even with the top of the picture cut
    expect(revealScroll({ top: -26, bottom: 295 }, LANDSCAPE)).toBe(0)
    expect(revealScroll({ top: -60, bottom: 261 }, LANDSCAPE)).toBe(0)
  })
})

describe('revealForPlay', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function stubPage({ coarse = true, reduced = false, fullscreen = false } = {}) {
    const scrollBy = vi.fn()
    vi.stubGlobal('document', { documentElement: { hasAttribute: () => false }, fullscreenElement: fullscreen ? {} : null })
    vi.stubGlobal('getComputedStyle', () => ({ scrollPaddingTop: '72px', scrollPaddingBottom: '80px' }))
    vi.stubGlobal('window', {
      innerHeight: 812,
      scrollBy,
      matchMedia: (q: string) => ({ matches: q.includes('coarse') ? coarse : q.includes('reduce') ? reduced : false }),
    })
    return scrollBy
  }
  const player = (top: number, bottom: number) => ({ getBoundingClientRect: () => ({ top, bottom }) }) as unknown as HTMLElement

  it('scrolls once, smoothly, on a touch screen', () => {
    const scrollBy = stubPage()
    revealForPlay(player(623, 816))
    expect(scrollBy).toHaveBeenCalledTimes(1)
    expect(scrollBy).toHaveBeenCalledWith({ top: 84, behavior: 'smooth' })
  })

  it('jumps without the animation when motion is reduced', () => {
    const scrollBy = stubPage({ reduced: true })
    revealForPlay(player(623, 816))
    expect(scrollBy).toHaveBeenCalledWith({ top: 84, behavior: 'auto' })
  })

  it('never moves the page with a mouse, in fullscreen, or when the player is whole on screen', () => {
    const mouse = stubPage({ coarse: false })
    revealForPlay(player(623, 816))
    expect(mouse).not.toHaveBeenCalled()
    const full = stubPage({ fullscreen: true })
    revealForPlay(player(0, 812))
    expect(full).not.toHaveBeenCalled()
    const whole = stubPage()
    revealForPlay(player(495, 688))
    expect(whole).not.toHaveBeenCalled()
  })

  it('does nothing without a player', () => {
    const scrollBy = stubPage()
    revealForPlay(null)
    expect(scrollBy).not.toHaveBeenCalled()
  })
})

describe('a jump from the notes or the transcript (videoJump.ts, VideoPlayer.reveal)', () => {
  it('lines up the bottom of a player taller than the room, so its controls show once it plays', () => {
    // live, 667 x 375: "Watch this part" put the player at 72-393, Pause at 341-385 under the tab bar at 311;
    // 740 x 360: Pause at 373-417, below the screen. Lined up: the player at -26 to 295, Pause at 243-287
    expect(revealScroll({ top: 72, bottom: 393 }, LANDSCAPE)).toBe(98)
    // scrolled far down to the notes: the player is above the screen
    expect(revealScroll({ top: -1049, bottom: -728 }, LANDSCAPE)).toBe(-1023)
    // each jump scroll (the first and any correction: videoJump.test.ts)
    const jump = videoJumpSrc.slice(videoJumpSrc.indexOf('function scrollToPlayer('), videoJumpSrc.indexOf('export function revealPlayer('))
    expect(jump).toMatch(/if \(r\.bottom - r\.top > room\.bottom - room\.top\) \{\s*const d = revealScroll\(r, room, remPx\(\)\)/)
    // a player that fits (a phone upright, every screen from 768) still has its top lined up under the header
    expect(jump).toContain("el.scrollIntoView({ block: 'start', behavior })")
    expect(videoJumpSrc).toContain("scrollToPlayer(el, reduced || attempt === JUMP_TRIES ? 'auto' : 'smooth')")
  })
})

describe('the player', () => {
  it('reveals itself on every play the learner starts: Play, Resume, Start over, the big Play, a tap, a key, Replay', () => {
    expect(playerSrc).toMatch(/const startPlay = useCallback\(\(\) => \{\s*revealForPlay\(containerRef\.current\)\s*play\(\)/)
    // the surface tap, the control bar's Play and the k / Space keys all go through togglePlay
    expect(playerSrc).toMatch(/if \(v\.paused \|\| v\.ended\) startPlay\(\)/)
    // the poster's Play, Resume and the big Play
    expect(playerSrc.match(/onClick=\{\(\) => \{\s*startPlay\(\)/g)).toHaveLength(3)
    // Start over and Replay start from 0
    expect(playerSrc.match(/revealForPlay\(containerRef\.current\)\s*seek\(0, true\)/g)).toHaveLength(2)
  })

  it('never scrolls for a play the page starts or the media reports (a notes jump, a quality switch, picture-in-picture)', () => {
    const body = (from: string, to: string) => playerSrc.slice(playerSrc.indexOf(from), playerSrc.indexOf(to, playerSrc.indexOf(from)))
    expect(body('const play = useCallback', 'const startPlay')).not.toContain('revealForPlay')
    expect(body('const seek = useCallback', 'const seekBy')).not.toContain('revealForPlay')
    expect(body('const onPlay = () => {', 'const onPause')).not.toContain('revealForPlay')
    expect(body('const onMeta = () => {', 'const onPlay')).not.toContain('revealForPlay')
  })
})
