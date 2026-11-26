/**
 * White text over the ring stays at 4.5:1 (WCAG 1.4.3). The covers are white whiteboards, so:
 * - the text on the card in front (stage.css, .tg-stage-card-text) sits on its own dark backing,
 *   checked against a pure white frame, brighter than any cover or teaser frame;
 * - page text over the ring is checked against every cover's brightest 1 percent, as the shader
 *   draws it (shadeGrey) with each preset's dim, on the face, at a bevelled edge and on the glass
 *   sides. The covers' figures are in __dev__/cover-light.json; after the covers change, run
 *   `node src/components/stage/__dev__/cover-light.mjs` from site/ (the first test says so).
 * The text shadows are not counted: WCAG does not.
 */
import { describe, expect, it } from 'vitest'
import { STAGE_PRESETS } from './presets'
import { shadeGrey } from './shaders'

interface NodeFs {
  readFileSync(path: URL, encoding: 'utf8'): string
  readFileSync(path: URL): Uint8Array<ArrayBuffer>
  readdirSync(path: URL): string[]
}
// the test runs under node, but src is type-checked with vite/client's types only: load fs untyped
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as NodeFs

interface CoverLight {
  percentile: number
  covers: Record<string, { sha256: string; p99: number }>
}
const coverLight = Object.values(import.meta.glob<CoverLight>('./__dev__/cover-light.json', { eager: true, import: 'default' }))[0]
const coversDir = new URL('../../../media/covers/', import.meta.url)
const css = fs.readFileSync(new URL('./stage.css', import.meta.url), 'utf8')
const overlaySource = fs.readFileSync(new URL('./StageOverlay.tsx', import.meta.url), 'utf8')

/** WCAG relative luminance of a grey (0..1, sRGB). */
function luminance(v: number): number {
  const c = Math.min(1, Math.max(0, v))
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
/** White text on a grey. */
function onGrey(v: number): number {
  return 1.05 / (luminance(v) + 0.05)
}

/** The body of the first rule whose selector is exactly `selector`. */
function rule(selector: string): string {
  const at = css.indexOf(`\n${selector} {`)
  if (at < 0) throw new Error(`stage.css has no "${selector}" rule`)
  const open = css.indexOf('{', at)
  return css.slice(open + 1, css.indexOf('\n}', open))
}

function declaration(body: string, property: string): string {
  const m = new RegExp(`(?:^|[;{\\s])${property.replace(/[-]/g, '\\-')}:\\s*([^;]+);`).exec(body)
  if (!m) throw new Error(`no ${property} declaration`)
  return m[1].trim()
}

describe('the text on the card in front', () => {
  const text = rule('.tg-stage-card-text')

  it('sits on its own backing at the bottom of the card, as tall as the text needs', () => {
    expect(declaration(text, 'position')).toBe('absolute')
    expect(declaration(text, 'inset')).toBe('auto 0 0')
    // the text starts below the backing's fade, a pad further down
    expect(declaration(text, 'padding')).toMatch(/^calc\(var\(--tg-card-fade\) \+ var\(--tg-card-pad\)\) /)
    expect(declaration(text, '--tg-card-fade')).toMatch(/^[\d.]+em$/)
    // the title, the meta line and the button are laid out inside it, not placed elsewhere
    for (const part of ['.tg-stage-card-title', '.tg-stage-card-meta', '.tg-stage-card-cta']) {
      expect(rule(part), part).not.toMatch(/(?:^|\s)(?:position|transform|translate|top|bottom|inset):/)
    }
    const inside = /<span className="tg-stage-card-text">([\s\S]*?)<\/span>\s*<\/Link>/.exec(overlaySource)?.[1] ?? ''
    for (const part of ['tg-stage-card-title', 'tg-stage-card-meta', 'tg-stage-card-cta']) expect(inside, part).toContain(part)
  })

  it('keeps white text at 4.5:1 from the end of the fade down, even over a pure white frame', () => {
    const bg = declaration(text, 'background')
    const m = /^linear-gradient\(to bottom, (.*)\)$/.exec(bg)
    expect(m, bg).not.toBeNull()
    const stops = (m?.[1] ?? '').split(/,\s*(?=rgb\()/).map((stop) => {
      const s = /^rgb\(0 0 0 \/ ([\d.]+)\) (.+)$/.exec(stop.trim())
      if (!s) throw new Error(`a black stop with a position: "${stop}"`)
      return { alpha: Number(s[1]), at: s[2] }
    })
    const fade = stops.findIndex((s) => s.at === 'var(--tg-card-fade)')
    expect(fade, 'a stop at var(--tg-card-fade)').toBeGreaterThan(0)
    expect(stops[stops.length - 1].at).toBe('100%')
    for (const s of stops.slice(fade)) {
      // a white frame under black at `alpha` is a grey of 1 - alpha
      expect(onGrey(1 - s.alpha), `white on white under ${s.alpha} black`).toBeGreaterThanOrEqual(4.5)
    }
    // never lighter further down
    for (let i = fade + 1; i < stops.length; i++) expect(stops[i].alpha).toBeGreaterThanOrEqual(stops[i - 1].alpha)
  })
})

describe('page text over the ring', () => {
  it('has brightness figures for exactly the covers the site has (else run __dev__/cover-light.mjs)', async () => {
    expect(coverLight, '__dev__/cover-light.json').toBeDefined()
    const files = fs.readdirSync(coversDir).filter((f) => f.endsWith('.webp') && !f.startsWith('atlas'))
    expect(files.length).toBeGreaterThan(0)
    expect(Object.keys(coverLight?.covers ?? {}).sort()).toEqual(files.map((f) => f.slice(0, -'.webp'.length)).sort())
    for (const f of files) {
      const digest = await crypto.subtle.digest('SHA-256', fs.readFileSync(new URL(f, coversDir)))
      const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
      expect(coverLight?.covers[f.slice(0, -'.webp'.length)]?.sha256, `${f} changed since cover-light.json was made`).toBe(hex)
    }
  })

  it('stays at 4.5:1 over every cover with every preset, on faces, bevelled edges and glass sides', () => {
    const covers = Object.entries(coverLight?.covers ?? {})
    expect(covers.length).toBeGreaterThan(0)
    expect(coverLight?.percentile).toBe(0.99)
    for (const [name, preset] of Object.entries(STAGE_PRESETS)) {
      for (const [stem, { p99 }] of covers) {
        const at = `${name} (dim ${preset.dim}) over ${stem}`
        expect(onGrey(shadeGrey(p99, { dim: preset.dim })), `${at}: face`).toBeGreaterThanOrEqual(4.5)
        expect(onGrey(shadeGrey(p99, { dim: preset.dim, bevel: 1 })), `${at}: bevelled edge`).toBeGreaterThanOrEqual(4.5)
        expect(onGrey(shadeGrey(p99, { dim: preset.dim, side: true })), `${at}: glass side`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('lightens bevels and sides only towards the card’s own white, and leaves the card in front undimmed', () => {
    for (const dim of [0, 0.38, 0.5, 0.62]) {
      for (const c of [0, 0.4, 0.86, 1]) {
        const level = 1 - dim
        expect(shadeGrey(c, { dim })).toBeCloseTo(c * level, 9)
        expect(shadeGrey(c, { dim, bevel: 1 })).toBeLessThanOrEqual(level + 1e-9)
        expect(shadeGrey(c, { dim, side: true })).toBeLessThanOrEqual(level + 1e-9)
        expect(shadeGrey(c, { dim, bevel: 1 })).toBeGreaterThanOrEqual(c * level - 1e-9)
        expect(shadeGrey(c, { dim, focus: 1 })).toBeCloseTo(c, 9)
        // the rest of the ring only darkens while a card is in front
        expect(shadeGrey(c, { dim, spot: 1 })).toBeLessThanOrEqual(c * level + 1e-9)
      }
    }
  })
})
