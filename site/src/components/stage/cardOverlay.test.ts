/**
 * The play overlay on an open card, in the units array and the browse section (cardOverlay.ts): the
 * lesson, its title and a round play button with "Watch lesson", at the card's bottom left, all of
 * it on the dark backing and inside the card, at every size the card is drawn, and the title still
 * readable on the browse section's smaller open cards (a phone's); it fades in and out with the card.
 */
import { describe, expect, it } from 'vitest'
import { CARD_OVERLAY, drawCardOverlay, OVERLAY_COMPACT, overlayMetrics, overlayShown, wrapLines } from './cardOverlay'
import { stageLessons } from './lessons'
import { RING } from './stageMath'

interface Text {
  text: string
  x: number
  y: number
  size: number
  baseline: string
  max?: number
}

/** A 2D context that records what is drawn; text is measured at half its size per character. */
function recorder(width: number, height: number) {
  const texts: Text[] = []
  const stops: { at: number; colour: string; top: number; bottom: number }[] = []
  const fills: { x: number; y: number; w: number; h: number }[] = []
  const discs: { x: number; y: number; r: number }[] = []
  const size = (font: string) => Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 10)
  const ctx = {
    canvas: { width, height },
    font: '10px sans-serif',
    fillStyle: '' as unknown,
    textBaseline: 'alphabetic',
    textAlign: 'left',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetY: 0,
    clearRect() {},
    measureText(text: string) {
      return { width: text.length * size(ctx.font) * 0.5 }
    },
    createLinearGradient(_x0: number, top: number, _x1: number, bottom: number) {
      return { addColorStop: (at: number, colour: string) => stops.push({ at, colour, top, bottom }) }
    },
    fillRect(x: number, y: number, w: number, h: number) {
      fills.push({ x, y, w, h })
    },
    fillText(text: string, x: number, y: number, max?: number) {
      texts.push({ text, x, y, size: size(ctx.font), baseline: ctx.textBaseline, max })
    },
    beginPath() {},
    arc(x: number, y: number, r: number) {
      discs.push({ x, y, r })
    },
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {},
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, stops, fills, discs }
}

const FONTS = { sans: 'sans-serif', display: 'sans-serif' }
const lessons = stageLessons()

describe('the play overlay on an open card', () => {
  /** Draws `lesson`'s overlay for a card `cardPx` wide, and checks what every layout shares: the title (the lesson above it, when shown), every line on the solid backing and inside the card. */
  function drawn(lesson: (typeof lessons)[number], cardPx: number) {
    const W = 1024
    const H = Math.round(((W * RING.cardH) / RING.cardW) * CARD_OVERLAY.share)
    const k = W / cardPx
    const r = recorder(W, H)
    const layout = drawCardOverlay(r.ctx, lesson, cardPx, FONTS)
    const at = `${lesson.id} on a card ${cardPx} px wide (${layout})`
    const meta = r.texts.find((t) => t.text === lesson.meta)
    const cta = r.texts.find((t) => t.text === 'Watch lesson')
    const title = r.texts.filter((t) => t !== meta && t !== cta)
    expect(title.length, at).toBeGreaterThanOrEqual(1)
    expect(title.length, at).toBeLessThanOrEqual(2)
    // the whole title, or cut short with an ellipsis
    const shown = title.map((t) => t.text).join(' ')
    if (!shown.endsWith('…')) expect(shown, at).toBe(lesson.title)
    // the lesson above the title
    if (meta) expect(meta.y, at).toBeLessThan(title[0].y)
    // the backing: clear at its top, `from` black once past its fade, `to` at the card's bottom
    const solid = r.stops.find((s) => s.colour === `rgba(0,0,0,${CARD_OVERLAY.from})`)
    expect(solid, at).toBeDefined()
    expect(r.stops.at(-1)?.colour).toBe(`rgba(0,0,0,${CARD_OVERLAY.to})`)
    const solidY = solid!.top + solid!.at * (solid!.bottom - solid!.top)
    // every line of text on the solid part of the backing (its top: a line's baseline less its size)
    for (const t of r.texts) {
      const top = t.baseline === 'middle' ? t.y - t.size / 2 : t.y - t.size
      expect(top, `${at}: "${t.text}"`).toBeGreaterThanOrEqual(solidY - 1e-6)
      expect(t.x, at).toBeGreaterThan(0)
      expect(t.y, at).toBeLessThanOrEqual(H)
      // never wider than the card less its padding
      expect(Math.min(r.ctx.measureText(t.text).width, t.max ?? Infinity) + t.x, at).toBeLessThanOrEqual(W)
    }
    // the round play button (at most one), inside the card and on the backing
    expect(r.discs.length, at).toBeLessThanOrEqual(1)
    const disc = r.discs[0]
    if (disc) {
      expect(disc.x - disc.r, at).toBeGreaterThan(0)
      expect(disc.y + disc.r, at).toBeLessThanOrEqual(H + 1e-6)
      expect(disc.y - disc.r, at).toBeGreaterThanOrEqual(solidY)
    }
    return { layout, at, k, r, meta, cta, title, disc }
  }

  it('shows the lesson, its title and a round play button with "Watch lesson", bottom left, for every lesson at every size the units array opens a card', () => {
    expect(lessons.length).toBeGreaterThan(0)
    // the open card as the array draws it from 768 px (234 px wide at 768 x 600, 246 at 900, 320 at
    // 1024, 433 to 494 at 1440, 889 at 2560), and the browse section's front covers at 1440 (480 to 500)
    for (const cardPx of [234, 246, 320, 433, 494, 700, 889]) {
      for (const lesson of lessons) {
        const { layout, at, k, meta, cta, title, disc, r } = drawn(lesson, cardPx)
        expect(layout, at).toBe('full')
        expect(meta, at).toBeDefined()
        expect(cta, at).toBeDefined()
        // in order down the card: the lesson, the title, the button row
        expect(title[title.length - 1].y, at).toBeLessThan(cta!.y)
        // bottom left: the text starts at the padding on the left
        expect(meta!.x, at).toBeCloseTo(overlayMetrics(cardPx).pad * k, 6)
        // the round play button, beside "Watch lesson"
        expect(disc, at).toBeDefined()
        expect(cta!.x, at).toBeGreaterThan(disc!.x + disc!.r)
        expect(Math.abs(cta!.y - disc!.y), at).toBeLessThan(disc!.r * 0.2)
        // readable on screen: the smallest text at least 13 px, the button at least 28 px across
        expect(Math.min(...r.texts.map((t) => t.size)) / k, at).toBeGreaterThanOrEqual(13 - 1e-6)
        expect((2 * disc!.r) / k, at).toBeGreaterThanOrEqual(28 - 1e-6)
      }
    }
  })

  it('keeps the title readable, on two lines where it needs them, on a card too small for all of that: the browse section’s open card on a phone or a far one on a laptop', () => {
    // the browse section opens covers 138 to 159 px wide at 320 px, 175 to 192 at 375, 200 to 215
    // at 414, a far one 194 at 1024 (stageMath CardPoser, Dec 1)
    for (const cardPx of [138, 149, 159, 175, 192, 194, 200, 212]) {
      for (const lesson of lessons) {
        const { layout, at, k, meta, cta, title, disc, r } = drawn(lesson, cardPx)
        expect(layout, at).toBe('compact')
        expect(cta, at).toBeUndefined()
        // the text at least 13 px, the title on the left at the padding
        expect(Math.min(...r.texts.map((t) => t.size)) / k, at).toBeGreaterThanOrEqual(13 - 1e-6)
        expect(title[0].x, at).toBeCloseTo(OVERLAY_COMPACT.pad * k, 6)
        // the title first: never cut down to one line (one line only when that is all of it)
        if (title.length === 1) expect(title[0].text, at).toBe(lesson.title)
        // the lesson above it from a 375 px phone's cards (175 px), the play button beside it from
        // about 181 px; on a 320 px phone's, the room goes to the title's two lines
        if (cardPx >= 175) expect(meta, at).toBeDefined()
        if (cardPx >= 192) expect(disc, at).toBeDefined()
        if (disc) {
          expect(meta, at).toBeDefined()
          expect(meta!.x, at).toBeGreaterThan(disc.x + disc.r)
          expect(Math.abs(meta!.y - disc.y), at).toBeLessThan(disc.r * 0.2)
          expect((2 * disc.r) / k, at).toBeCloseTo(OVERLAY_COMPACT.disc, 6)
        } else if (meta) expect(meta.x, at).toBeCloseTo(OVERLAY_COMPACT.pad * k, 6)
      }
    }
    // the longest title on two lines, on a 375 px phone's card (192 px) and on a 320 px phone's smallest (138 px)
    const long = lessons.reduce((a, b) => (b.title.length > a.title.length ? b : a))
    expect(drawn(long, 192).title.length).toBe(2)
    expect(drawn(long, 138).title.length).toBe(2)
    // a short title keeps the lesson above it even there
    const short = lessons.reduce((a, b) => (b.title.length < a.title.length ? b : a))
    expect(drawn(short, 138).meta).toBeDefined()
  })

  it('draws everything smaller only on a card smaller than any the site opens', () => {
    for (const lesson of lessons) {
      const { layout, title } = drawn(lesson, 100)
      expect(layout).toBe('compact')
      expect(title).toHaveLength(1)
    }
  })

  it('wraps a title to the width, cutting it short with an ellipsis past the lines it may take', () => {
    const ctx = { measureText: (s: string) => ({ width: s.length * 10 }) }
    expect(wrapLines(ctx, 'The Product Rule', 1000, 2)).toEqual(['The Product Rule'])
    expect(wrapLines(ctx, 'The Product Rule', 120, 2)).toEqual(['The Product', 'Rule'])
    const cut = wrapLines(ctx, 'Related Rates with Circles Spheres and Squares', 120, 2)
    expect(cut).toHaveLength(2)
    expect(cut[1].endsWith('…')).toBe(true)
    for (const line of cut) expect(ctx.measureText(line).width).toBeLessThanOrEqual(120)
  })

  it('grows with the card, within readable bounds', () => {
    let prev = overlayMetrics(100)
    for (let px = 110; px <= 1200; px += 10) {
      const m = overlayMetrics(px)
      for (const key of Object.keys(m) as (keyof typeof m)[]) expect(m[key], `${key} at ${px}`).toBeGreaterThanOrEqual(prev[key])
      prev = m
    }
    expect(overlayMetrics(100).meta).toBe(13)
    expect(overlayMetrics(5000).title).toBeLessThanOrEqual(42)
  })

  it('fades in as its card opens and out as it closes, never before the card is half open', () => {
    expect(overlayShown(0)).toBe(0)
    expect(overlayShown(0.45)).toBe(0)
    expect(overlayShown(0.9)).toBe(1)
    expect(overlayShown(1)).toBe(1)
    let prev = 0
    for (let x = 0; x <= 1; x += 0.001) {
      const s = overlayShown(x)
      expect(s).toBeGreaterThanOrEqual(prev)
      expect(s - prev).toBeLessThan(0.01)
      prev = s
    }
  })
})
