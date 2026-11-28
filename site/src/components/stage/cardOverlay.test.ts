/**
 * The play overlay on the units array's open card (cardOverlay.ts): the lesson, its title and a round
 * play button with "Watch lesson", at the card's bottom left, all of it on the dark backing and
 * inside the card, at every size the card is drawn; it fades in and out with the card.
 */
import { describe, expect, it } from 'vitest'
import { CARD_OVERLAY, drawCardOverlay, overlayMetrics, overlayShown, wrapLines } from './cardOverlay'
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

describe('the play overlay on the array’s open card', () => {
  it('shows the lesson, its title and a round play button with "Watch lesson", bottom left, on the backing and inside the card, for every lesson at every size', () => {
    expect(lessons.length).toBeGreaterThan(0)
    // the open card as the array draws it from 768 px (234 px wide at 768 x 600, 246 at 900, 320 at
    // 1024, 433 to 494 at 1440, 889 at 2560), and one smaller than any of them
    for (const cardPx of [200, 234, 246, 320, 433, 494, 700, 889]) {
      // (the smaller one fits by drawing everything smaller)
      const readable = cardPx >= 234
      const W = 1024
      const H = Math.round(((W * RING.cardH) / RING.cardW) * CARD_OVERLAY.share)
      const k = W / cardPx
      for (const lesson of lessons) {
        const r = recorder(W, H)
        drawCardOverlay(r.ctx, lesson, cardPx, FONTS)
        const at = `${lesson.id} on a card ${cardPx} px wide`
        const meta = r.texts.find((t) => t.text === lesson.meta)
        const cta = r.texts.find((t) => t.text === 'Watch lesson')
        const title = r.texts.filter((t) => t !== meta && t !== cta)
        expect(meta, at).toBeDefined()
        expect(cta, at).toBeDefined()
        expect(title.length, at).toBeGreaterThanOrEqual(1)
        expect(title.length, at).toBeLessThanOrEqual(2)
        // the whole title, or cut short with an ellipsis
        const shown = title.map((t) => t.text).join(' ')
        if (!shown.endsWith('…')) expect(shown, at).toBe(lesson.title)
        // in order down the card: the lesson, the title, the button row
        expect(meta!.y, at).toBeLessThan(title[0].y)
        expect(title[title.length - 1].y, at).toBeLessThan(cta!.y)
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
        // bottom left: the text starts at the padding on the left
        if (readable) expect(meta!.x, at).toBeCloseTo(overlayMetrics(cardPx).pad * k, 6)
        // the round play button, beside "Watch lesson", inside the card
        expect(r.discs.length, at).toBe(1)
        const disc = r.discs[0]
        expect(disc.x - disc.r, at).toBeGreaterThan(0)
        expect(disc.y + disc.r, at).toBeLessThanOrEqual(H + 1e-6)
        expect(disc.y - disc.r, at).toBeGreaterThanOrEqual(solidY)
        expect(cta!.x, at).toBeGreaterThan(disc.x + disc.r)
        expect(Math.abs(cta!.y - disc.y), at).toBeLessThan(disc.r * 0.2)
        // readable on screen: the smallest text at least 13 px, the button at least 28 px across
        if (readable) {
          expect(Math.min(...r.texts.map((t) => t.size)) / k, at).toBeGreaterThanOrEqual(13 - 1e-6)
          expect((2 * disc.r) / k, at).toBeGreaterThanOrEqual(28 - 1e-6)
        }
      }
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
