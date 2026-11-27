/**
 * The player's settings button says and shows what its menu holds: a speedometer named "Playback
 * speed" when the menu is speed alone (every lesson on the static site, which publishes one
 * quality), a gear named "Settings" when it also holds Quality. The gear is a closed toothed
 * outline, never rays round a circle (that is the sun, which read as brightness).
 * (Rendered to static markup: the tests run without a DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CogIcon, GaugeIcon, SunIcon, type IconComponent } from '../ui/Icon'
import type { SettingsMenuProps } from './SettingsMenu'
import { SettingsMenu } from './SettingsMenu'

const BUTTON = 'grid size-11 shrink-0 place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-player-focus'
const noop = () => {}
const render = (props: Partial<SettingsMenuProps> = {}) =>
  renderToStaticMarkup(createElement(SettingsMenu, { rate: 1, onRate: noop, buttonClassName: BUTTON, ...props }))
const svgOf = (icon: IconComponent) => renderToStaticMarkup(createElement(icon, { size: 22 }))
/** The inner drawing of an icon (its paths and circles), to find it inside a larger markup. */
const drawing = (svg: string) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
const trigger = (html: string) => html.match(/<button [^>]*aria-haspopup="menu"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? ''

const gauge = drawing(svgOf(GaugeIcon))
const gear = drawing(svgOf(CogIcon))

describe('settings button, speed alone', () => {
  const html = render({ rate: 1.5 })
  const button = trigger(html)

  it('is named for speed and shows the current speed', () => {
    expect(button).toContain('aria-label="Playback speed (1.5×)"')
    expect(html).toMatch(/role="tooltip"[^>]*>Playback speed</)
    expect(html).not.toMatch(/Settings/)
  })

  it('draws the speedometer, not the gear', () => {
    expect(button).toContain(gauge)
    expect(button).not.toContain(gear)
  })

  it('keeps the player button classes (44 px, focus outline)', () => {
    expect(button).toContain(`class="${BUTTON} relative"`)
  })

  it('steps aside from sm up, where the bar has its own "1×" speed button (one speed control)', () => {
    expect(html.startsWith('<div class="inline-flex sm:hidden"')).toBe(true)
  })
})

describe('settings button, quality and speed', () => {
  const html = render({ rate: 1, quality: { pref: 'auto', playing: 'sd', auto: 'sd', onChange: noop } })
  const button = trigger(html)

  it('is named Settings with the quality and speed playing now', () => {
    expect(button).toContain('aria-label="Settings (quality 720p, speed 1×)"')
    expect(html).toMatch(/role="tooltip"[^>]*>Quality and speed</)
  })

  it('draws the gear, not the speedometer', () => {
    expect(button).toContain(gear)
    expect(button).not.toContain(gauge)
  })

  it('shows at every width (quality lives only here)', () => {
    expect(html.startsWith('<div class="inline-flex"')).toBe(true)
  })
})

describe('icons', () => {
  it('the gear is one closed toothed outline round a hole, unlike the sun', () => {
    const paths = [...gear.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1])
    expect(paths).toHaveLength(1)
    // one subpath, closed: not separate ray strokes
    expect(paths[0].match(/M/gi)).toHaveLength(1)
    expect(paths[0].trim().endsWith('Z')).toBe(true)
    expect(gear).not.toBe(drawing(svgOf(SunIcon)))
  })

  it('every player icon keeps the set stroke (1.9 px, round, currentColor)', () => {
    for (const svg of [svgOf(GaugeIcon), svgOf(CogIcon)]) {
      expect(svg).toContain('stroke="currentColor"')
      expect(svg).toContain('stroke-width="1.9"')
      expect(svg).toContain('stroke-linecap="round"')
      expect(svg).toContain('width="22"')
    }
  })
})
