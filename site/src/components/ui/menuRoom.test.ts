/**
 * The player's speed menu (SelectMenu) has 44 px rows, 303 px in all, and opens above its button in
 * the overflow-hidden player. On a small player (a 640 px window: 551 x 310) that is more than the room
 * above the control bar, so the menu took the room it had and scrolled instead of running past the top
 * of the player, where the 0.75x row was cut off. (Numbers and source only: the tests run without a DOM.)
 */
import { describe, expect, it } from 'vitest'
import { MENU_EDGE, MENU_GAP, MENU_MIN, menuRoom, visibleBand } from './menuRoom'
import selectMenuSrc from './SelectMenu.tsx?raw'

const SPEED_MENU = 303

describe('menuRoom', () => {
  // a player at 640: its top at 100, the 44 px speed button 52 px above its bottom (310 tall)
  const player = { top: 100, bottom: 410 }
  const button = { top: 358, bottom: 402 }

  it('caps a menu that opens above its button at the room under the top edge, 8 px clear of it', () => {
    const room = menuRoom('top-end', button, player, SPEED_MENU)
    expect(room).toBe(button.top - MENU_GAP - MENU_EDGE - player.top)
    expect(room).toBe(242)
    // the menu's top then sits 8 px inside the player
    expect(button.top - MENU_GAP - (room ?? 0) - player.top).toBe(MENU_EDGE)
  })

  it('leaves a menu that fits uncapped, even when it comes closer than 8 px to the edge', () => {
    // a 767 px window: the speed menu fits with a pixel to spare
    expect(menuRoom('top-end', { top: 412, bottom: 456 }, { top: 100, bottom: 464 }, SPEED_MENU)).toBeNull()
    expect(menuRoom('top-end', { top: 600, bottom: 644 }, { top: 0, bottom: 700 }, SPEED_MENU)).toBeNull()
  })

  it('measures below the button for a menu that opens downward', () => {
    expect(menuRoom('bottom-start', { top: 500, bottom: 544 }, { top: 0, bottom: 800 }, SPEED_MENU)).toBe(800 - 544 - MENU_GAP - MENU_EDGE)
    expect(menuRoom('bottom-end', { top: 100, bottom: 144 }, { top: 0, bottom: 800 }, SPEED_MENU)).toBeNull()
  })

  it('never goes below its heading and two rows', () => {
    expect(menuRoom('top-end', { top: 60, bottom: 104 }, { top: 0, bottom: 800 }, SPEED_MENU)).toBe(MENU_MIN)
  })

  it('uses the part of the clipping box the window shows', () => {
    expect(visibleBand({ top: -200, bottom: 300 }, 900)).toEqual({ top: 0, bottom: 300 })
    expect(visibleBand({ top: 100, bottom: 1400 }, 900)).toEqual({ top: 100, bottom: 900 })
    expect(visibleBand(null, 900)).toEqual({ top: 0, bottom: 900 })
  })
})

describe('the SelectMenu popover', () => {
  const menuClasses = /ref=\{menuRef\}[\s\S]*?className=\{cx\(([\s\S]*?)\)\}/.exec(selectMenuSrc)?.[1] ?? ''

  it('scrolls its rows inside itself, not the page, with a dark scroll bar on the player', () => {
    expect(menuClasses).toMatch(/\boverflow-y-auto\b/)
    expect(menuClasses).toMatch(/\boverscroll-contain\b/)
    expect(/dark \? '([^']*)'/.exec(menuClasses)?.[1]).toContain('scheme-dark')
  })

  it('is fitted before paint and before focus moves in (so focus scrolls the menu, not the player)', () => {
    const layout = selectMenuSrc.indexOf('useLayoutEffect(() => {')
    const focus = selectMenuSrc.indexOf('itemRefs.current[selectedIndex]?.focus()')
    expect(layout).toBeGreaterThan(-1)
    expect(focus).toBeGreaterThan(layout)
    const fit = selectMenuSrc.slice(layout, focus)
    expect(fit).toContain('clippingAncestor(root)')
    expect(fit).toContain('menuRoom(placement')
    expect(fit).toContain('menu.style.maxHeight')
    // refits when the player or the window changes size while it is open
    expect(fit).toContain('new ResizeObserver(fit)')
    expect(fit).toMatch(/addEventListener\('resize', fit\)/)
  })
})
