/**
 * The player's control bar on a touch screen while the video plays: a tap on one of its controls
 * (the speed button, captions, a speed in the menu) keeps the bar up, and the bar never hides while
 * one of its menus is open, with a mouse or on a touch screen. A finger fires pointerleave as it lifts
 * after every tap, so only a mouse leaving the player hides the bar at once (as before). A tap on the
 * picture while a menu is open only closes the menu; a mouse and the keyboard keep their behaviour.
 * (Read from the sources: the tests run without a DOM.)
 */
import { describe, expect, it } from 'vitest'
import selectMenuSrc from '../ui/SelectMenu.tsx?raw'
import playerSrc from './Html5Player.tsx?raw'
import settingsSrc from './SettingsMenu.tsx?raw'

/** the player's root element: its opening tag, from `ref={containerRef}` to its className */
const root = /ref=\{containerRef\}([\s\S]*?)className=\{cx\(/.exec(playerSrc)?.[1] ?? ''
/** the control bar's opening tag, up to its className */
const bar = /\{\/\* control bar \*\/\}\s*<div([\s\S]*?)className=\{cx\(/.exec(playerSrc)?.[1] ?? ''
/** a JSX element's attributes, from `<Name` to its closing `/>` */
const usage = (name: string) => new RegExp(`<${name}\\r?\\n([\\s\\S]*?)/>`).exec(playerSrc)?.[1] ?? ''

describe('the control bar while the video plays', () => {
  it('hides when a mouse leaves the player, never when a finger lifts', () => {
    expect(root).toMatch(/onPointerLeave=\{\(e\) => \{[\s\S]*?if \(playing && e\.pointerType === 'mouse'\) setIdle\(true\)/)
    // the only other way to hide it is the countdown
    expect(playerSrc.match(/setIdle\(true\)/g)).toHaveLength(2)
    expect(playerSrc).toContain('hideTimer.current = window.setTimeout(() => setIdle(true), HIDE_AFTER_MS)')
  })

  it('still comes up when a mouse moves over the player (and only a mouse: a tap goes through the tap surface)', () => {
    expect(root).toMatch(/onPointerMove=\{\(e\) => \{\s*if \(e\.pointerType === 'mouse'\) poke\(\)\s*\}\}/)
  })

  it('starts the countdown again on a tap on one of its controls', () => {
    expect(bar).toContain('onPointerUp={poke}')
    // hovering it with a mouse (or a finger on it) keeps it up, as before
    expect(bar).toContain('onPointerEnter={() => setKeepControls(true)}')
    expect(bar).toContain('onPointerLeave={() => setKeepControls(false)}')
  })

  it('stays up while one of its menus is open', () => {
    expect(playerSrc).toContain('const controlsShown = !playing || !idle || keepControls || menusOpen > 0 || ended || error')
    expect(usage('SelectMenu')).toContain('onOpenChange={onMenuOpenChange}')
    expect(usage('SettingsMenu')).toContain('onOpenChange={onMenuOpenChange}')
    // one count for both menus, so a menu closing never hides the bar while the other is open
    expect(playerSrc).toContain('setMenusOpen((n) => Math.max(0, n + (open ? 1 : -1)))')
  })
})

describe.each([
  ['the speed menu', selectMenuSrc],
  ['the settings menu', settingsSrc],
])('%s', (_name, src) => {
  it('says when it opens, and when it closes or goes away open, to the same listener', () => {
    expect(src).toMatch(
      /useEffect\(\(\) => \{\s*if \(!open\) return\s*const report = onOpenChangeRef\.current\s*report\?\.\(true\)\s*return \(\) => report\?\.\(false\)\s*\}, \[open\]\)/,
    )
    expect(src).toMatch(/useEffect\(\(\) => \{\s*onOpenChangeRef\.current = onOpenChange\s*\}\)/)
  })
})

describe('a tap on the picture while a menu of the bar is open', () => {
  /** the tap surface's opening tag */
  const surface = /\{\/\* click \/ tap surface \*\/\}\s*<div([\s\S]*?)\/>/.exec(playerSrc)?.[1] ?? ''
  /** a handler of the player, from `const name = ` to its closing brace */
  const handler = (name: string) => new RegExp(String.raw`const ${name} = [\s\S]*?\r?\n  \}\r?\n`).exec(playerSrc)?.[0] ?? ''
  const down = handler('onSurfacePointerDown')
  const up = handler('onSurfacePointerUp')

  it('only closes the menu on a touch screen: the bar stays up, without a fade, and the video plays on', () => {
    expect(surface).toContain('onPointerDown={onSurfacePointerDown}')
    expect(surface).toContain('onPointerUp={onSurfacePointerUp}')
    expect(down).toContain("tapClosesMenu.current = e.pointerType !== 'mouse' && menusOpen > 0")
    expect(down).toContain('if (tapClosesMenu.current) poke()')
    // the touch branch stops before it can play, pause or skip
    const early = up.indexOf('if (tapClosesMenu.current) {')
    expect(early).toBeGreaterThan(-1)
    expect(up.slice(early)).toMatch(/^if \(tapClosesMenu\.current\) \{\s*tapClosesMenu\.current = false\s*return\s*\}/)
    expect(early).toBeLessThan(up.indexOf('const wasShown = controlsShownRef.current'))
    expect(early).toBeLessThan(up.indexOf('seekBy('))
  })

  it('still plays or pauses with a mouse click, as before', () => {
    const mouse = up.indexOf("if (e.pointerType === 'mouse') {")
    expect(mouse).toBeGreaterThan(-1)
    expect(mouse).toBeLessThan(up.indexOf('if (tapClosesMenu.current) {'))
    expect(up.slice(mouse)).toMatch(/^if \(e\.pointerType === 'mouse'\) \{\s*if \(e\.button !== 0\) return\s*togglePlay\(\)\s*poke\(\)\s*return\s*\}/)
  })
})
