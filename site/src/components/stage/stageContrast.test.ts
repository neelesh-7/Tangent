/**
 * White text over the ring stays at 4.5:1 (WCAG 1.4.3). The covers are white whiteboards, so:
 * - the text the ring itself shows (the unit labels and the open card's caption, stage.css) sits on
 *   its own dark backing, checked against a pure white frame, brighter than any cover or teaser;
 * - page text over the ring is checked against every cover's brightest 1 percent, as the shader
 *   draws it (shadeGrey) with each preset's dim, on the face, at a bevelled edge and on the glass
 *   sides. The covers' figures are in __dev__/cover-light.json; after the covers change, run
 *   `node src/components/stage/__dev__/cover-light.mjs` from site/ (the first test says so);
 * - on a phone, where the cards are drawn large, against a pure white board and the film grain;
 * - the ring sheds its dim only while no page text is on screen or near it (stageMath ringBright).
 * The text shadows are not counted: WCAG does not.
 */
import { describe, expect, it } from 'vitest'
import { CARD_OVERLAY } from './cardOverlay'
import { STAGE_PRESETS } from './presets'
import { FRAGMENT_SHADER, SHADE, shadeGrey } from './shaders'
import { RING_BRIGHT, ringBright } from './stageMath'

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
const engineSource = fs.readFileSync(new URL('./engine.ts', import.meta.url), 'utf8')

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

/** The alpha of a black backing written as rgb(0 0 0 / a). */
function blackAlpha(value: string): number {
  const m = /^rgb\(0 0 0 \/ ([\d.]+)\)$/.exec(value)
  if (!m) throw new Error(`a black backing: "${value}"`)
  return Number(m[1])
}

describe('the text the ring shows', () => {
  it('the unit labels: white on their own dark backing, 4.5:1 even over a pure white cover', () => {
    const label = rule('.tg-stage-label')
    expect(declaration(label, 'color')).toBe('#ffffff')
    // a white cover under black at `alpha` is a grey of 1 - alpha
    expect(onGrey(1 - blackAlpha(declaration(label, 'background')))).toBeGreaterThanOrEqual(4.5)
    expect(declaration(label, 'white-space')).toBe('nowrap')
    // decoration: inside the ring's layer, which is aria-hidden
    expect(overlaySource).toMatch(/className="tg-stage-label"/)
  })

  it('the caption beside the open card: white on its own dark backing, 4.5:1 even over a pure white frame', () => {
    const caption = rule('.tg-stage-caption')
    expect(declaration(caption, 'color')).toBe('#ffffff')
    expect(onGrey(1 - blackAlpha(declaration(caption, 'background')))).toBeGreaterThanOrEqual(4.5)
    // the lesson, its title and "Watch lesson" are laid out inside it
    for (const part of ['.tg-stage-caption-meta', '.tg-stage-caption-title', '.tg-stage-caption-cta']) {
      expect(rule(part), part).not.toMatch(/(?:^|\s)(?:position|transform|translate|top|bottom|inset):/)
    }
    for (const part of ['tg-stage-caption-meta', 'tg-stage-caption-title', 'tg-stage-caption-cta']) expect(overlaySource, part).toContain(part)
    expect(overlaySource).toContain('Watch lesson')
  })

  it('the browse section’s open card carries its title on its face, like the array’s (owner: the lesson title on it), and the caption beside it is the keyboard’s link, shown only with keyboard focus', () => {
    // the overlay shows where the array has formed beside the text, or where the browse section holds
    // the ring (on a phone too, never on its band behind the text)
    expect(engineSource).toContain('updateOverlays(Math.max(arrayLit * (1 - shape.browse), shape.browse * (frameA.narrow ? 1 - shape.layout : 1)))')
    expect(engineSource).toMatch(/const allowed = shown > 0\.001 && atlasReady\n/)
    // the caption: out of sight and out of the pointer's way unless it has keyboard focus
    const caption = rule('.tg-stage-caption')
    expect(declaration(caption, 'opacity')).toBe('0')
    expect(declaration(caption, 'pointer-events')).toBe('none')
    expect(css).not.toMatch(/\n\.tg-stage-caption\[data-shown\] \{/)
    const focused = rule('.tg-stage-caption[data-shown]:focus-visible')
    expect(declaration(focused, 'opacity')).toBe('1')
    expect(declaration(focused, 'pointer-events')).toBe('auto')
    // still a real link, focusable only while its card is open; labels give way to it only while it shows
    expect(overlaySource).toMatch(/tabIndex=\{shown \? 0 : -1\}/)
    expect(engineSource).toMatch(/const underCaption =\n\s*capShown &&\n\s*hold\.focus &&/)
  })

  it('the play overlay on the array’s open card: white on its dark backing, 4.5:1 over a pure white frame with the grain at its most', () => {
    expect(CARD_OVERLAY.text).toBe('#ffffff')
    // the text sits where the backing is at least `from` black (cardOverlay.test.ts); a white frame
    // under it is a grey of 1 - from, and the film grain adds up to SHADE.grain
    expect(onGrey(1 - CARD_OVERLAY.from + SHADE.grain)).toBeGreaterThanOrEqual(4.5)
    expect(CARD_OVERLAY.to).toBeGreaterThanOrEqual(CARD_OVERLAY.from)
    // laid over the card after its dim and lighting, so the card's own brightness never shows through the backing
    const overlayAt = FRAGMENT_SHADER.indexOf('o0.rgb * o0.a * w0')
    expect(overlayAt).toBeGreaterThan(FRAGMENT_SHADER.indexOf('col *= level'))
    expect(overlayAt).toBeGreaterThan(FRAGMENT_SHADER.indexOf('glass sides'))
    // the play button: its dark mark on a white disc (a white disc against white text's own contrast)
    expect(CARD_OVERLAY.disc).toBe('#ffffff')
    expect(CARD_OVERLAY.mark).toBe('#141414')
    expect(onGrey(0x14 / 255)).toBeGreaterThan(4.5)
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

  it('sheds the dim only while no page text is on screen (the browse section’s hold), so text never meets a brightened cover', () => {
    const covers = Object.entries(coverLight?.covers ?? {})
    for (const [name, preset] of Object.entries(STAGE_PRESETS)) {
      for (const [stem, { p99 }] of covers) {
        // with text on screen, or within the margin of it, nothing is shed, whatever the browse section's share
        for (const d of [0, RING_BRIGHT.margin / 2, RING_BRIGHT.margin]) {
          for (const browse of [0, RING_BRIGHT.from, 0.9, 1]) {
            const bright = ringBright(d, browse)
            expect(bright, `${d} px, browse ${browse}`).toBe(0)
            for (const look of [{}, { bevel: 1 }, { side: true }]) {
              const at = `${name} over ${stem} ${JSON.stringify(look)}, text ${d} px off screen`
              expect(onGrey(shadeGrey(p99, { dim: preset.dim, bright, ...look })), at).toBeGreaterThanOrEqual(4.5)
            }
          }
        }
      }
    }
    // shedding it all draws a cover at its own brightness: only where no text is
    for (const c of [0.4, 0.86, 1]) {
      expect(shadeGrey(c, { dim: 0.5, bright: 1 })).toBeCloseTo(c, 9)
      expect(shadeGrey(c, { dim: 0.5, bright: 0 })).toBeCloseTo(shadeGrey(c, { dim: 0.5 }), 12)
    }
    // the engine sheds it by how far the nearest page text is from the whole screen, and the browse section's share
    expect(engineSource).toContain('uniforms.uBright.value = brightness(now)')
    expect(engineSource).toContain('obstacles.distance(0, 0, vp.width, vp.height, RING_BRIGHT.margin + RING_BRIGHT.ramp)')
    expect(engineSource).toContain('return ringBright(away, shape.browse)')
    // and the shader as shadeGrey does
    expect(FRAGMENT_SHADER).toContain('float rest = (1.0 - uDim * (1.0 - uBright)) * vShade')
    expect(RING_BRIGHT.margin).toBeGreaterThanOrEqual(40)
  })

  it('on a phone stays at 4.5:1 with room to spare over a pure white board, grain included: every preset, the units band and its active card, a unit page', () => {
    // a phone draws the cards large (the units band is wider than the screen), so a whiteboard's
    // white reaches the text at full resolution: the covers' 1 percent figures are not enough there,
    // the test takes pure white and the film grain's most
    const unitPage = { ...STAGE_PRESETS.unit, set: { unit: 'any' } }
    const lower = { ...STAGE_PRESETS.units, set: { unit: 'any' } }
    const cases: [string, number, number][] = [
      ...Object.entries(STAGE_PRESETS).map(([name, p]): [string, number, number] => [name, p.dim, SHADE.phone]),
      // the units band: its active card keeps the phone's level, the rest of the band is darker still
      ['units band, active card', STAGE_PRESETS.array.dim, SHADE.phone],
      ['units band', STAGE_PRESETS.array.dim, SHADE.phone * SHADE.band],
      // a unit page: its own unit's cards (the others recede, darker)
      ['unit page', unitPage.dim, SHADE.phone],
      ['unit page, lower half', lower.dim, SHADE.phone],
    ]
    for (const [name, dim, shade] of cases) {
      for (const look of [{}, { bevel: 1 }, { side: true }]) {
        const grey = shadeGrey(1, { dim, shade, ...look }) + SHADE.grain
        expect(onGrey(grey), `${name} on a phone ${JSON.stringify(look)}`).toBeGreaterThanOrEqual(4.8)
      }
    }
    // the engine darkens the whole ring on a phone (not the browse section, where no text is), and the band more, all but its active card
    expect(engineSource).toMatch(/const phone = frameA\.narrow \? mix\(SHADE\.phone, 1, shape\.browse\) : 1/)
    expect(engineSource).toMatch(/mix\(1, SHADE\.band, poser\.morph\[i\] \* band \* \(1 - open\[i\]\)\) \* phone/)
    expect(engineSource).toContain('uGrain: { value: SHADE.grain * 2 }')
    // without the phone's step the band's active card failed (about 4:1, measured in the browser Nov 27)
    expect(onGrey(shadeGrey(1, { dim: STAGE_PRESETS.array.dim }) + SHADE.grain)).toBeLessThan(4.5)
  })

  it('lightens bevels and sides only towards the card’s own white, and leaves an open, lit card undimmed', () => {
    for (const dim of [0, 0.38, 0.5, 0.62]) {
      for (const c of [0, 0.4, 0.86, 1]) {
        const level = 1 - dim
        expect(shadeGrey(c, { dim })).toBeCloseTo(c * level, 9)
        expect(shadeGrey(c, { dim, bevel: 1 })).toBeLessThanOrEqual(level + 1e-9)
        expect(shadeGrey(c, { dim, side: true })).toBeLessThanOrEqual(level + 1e-9)
        expect(shadeGrey(c, { dim, bevel: 1 })).toBeGreaterThanOrEqual(c * level - 1e-9)
        expect(shadeGrey(c, { dim, lit: 1 })).toBeCloseTo(c, 9)
        // the rest of the ring only darkens while a card is open, and outside the unit a page brings out
        expect(shadeGrey(c, { dim, spot: 1 })).toBeLessThanOrEqual(c * level + 1e-9)
        expect(shadeGrey(c, { dim, shade: 0.62 })).toBeLessThanOrEqual(c * level + 1e-9)
      }
    }
  })
})
