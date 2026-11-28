/**
 * The play overlay on the units array's open card (engine.ts; docs/REDESIGN.md section 5): on the
 * card itself, at its bottom left on a dark backing like the cards' old overlay, "Lesson N.M · M
 * min", the lesson's title and a round play button with "Watch lesson". It is drawn into a texture
 * the shader lays over the bottom of the card's face (shaders.ts), so it moves, turns, grows and fades
 * with the card in 3D, over its cover or its teaser. A click anywhere on the open card opens the
 * lesson; keyboard and screen readers use the lesson rows (the canvas is aria-hidden).
 *
 * Sizes follow the card as drawn on screen (`cardPx`, its width in CSS px when fully open), like the
 * old overlay's container units: a smaller card has smaller text, never below a readable size.
 */

/** The overlay's look (stageContrast.test.ts checks white text on its backing over a pure white frame). */
export const CARD_OVERLAY = {
  /** the share of the card's height, from its bottom, the overlay's texture covers */
  share: 0.8,
  /** the backing, across the card's width: clear at its top, `from` black once past its fade, `to` black at the bottom */
  from: 0.64,
  to: 0.84,
  /** the button's disc and its play mark */
  disc: '#ffffff',
  mark: '#141414',
  text: '#ffffff',
} as const

/** A size that follows the card's width, kept between a least and a most (CSS px). */
function clampPx(least: number, share: number, most: number, cardPx: number): number {
  return Math.min(most, Math.max(least, share * cardPx))
}

/** The overlay's sizes for a card `cardPx` wide on screen, in CSS px. */
export interface OverlayMetrics {
  pad: number
  fade: number
  meta: number
  title: number
  titleLeast: number
  gap: number
  disc: number
  cta: number
}

export function overlayMetrics(cardPx: number): OverlayMetrics {
  return {
    pad: clampPx(10, 0.045, 28, cardPx),
    fade: clampPx(14, 0.05, 32, cardPx),
    meta: clampPx(13, 0.028, 17, cardPx),
    title: clampPx(17, 0.058, 38, cardPx),
    titleLeast: 14,
    gap: clampPx(4, 0.014, 9, cardPx),
    disc: clampPx(28, 0.075, 50, cardPx),
    cta: clampPx(13, 0.03, 18, cardPx),
  }
}

/** The lines `text` wraps to at `width` with the context's font now, at most `most` (the last ends in an ellipsis if cut). */
export function wrapLines(ctx: { measureText(text: string): { width: number } }, text: string, width: number, most: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  if (lines.length <= most) return lines
  const kept = lines.slice(0, most)
  let last = `${kept[most - 1]} ${lines.slice(most).join(' ')}`
  while (last.length > 1 && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1).trimEnd()
  kept[most - 1] = `${last}…`
  return kept
}

/** The fonts the overlay uses: the page's own (index.css --font-sans, --font-display). */
export interface OverlayFonts {
  sans: string
  display: string
}

/** The lesson as the overlay shows it. */
export interface OverlayLesson {
  /** "Lesson 1.3 · 9 min" */
  meta: string
  title: string
}

/**
 * Draws the overlay for `lesson` into `ctx`'s whole canvas (cleared first): the canvas is the bottom
 * CARD_OVERLAY.share of a card's face, its width the card's; `cardPx` is the card's width on screen.
 */
export function drawCardOverlay(ctx: CanvasRenderingContext2D, lesson: OverlayLesson, cardPx: number, fonts: OverlayFonts): void {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  ctx.clearRect(0, 0, W, H)
  const m = overlayMetrics(cardPx)
  // canvas units per CSS px on screen
  let k = W / Math.max(1, cardPx)
  // what fits on the card: the title on up to two lines, smaller while the whole would not fit (down
  // to titleLeast), then on one line (cut short), then a shorter fade, and only then (a card smaller
  // than any the array draws) everything smaller
  let titleSize = m.title
  let most = 2
  let fade = m.fade
  let lines: string[] = []
  const height = (size: number, count: number) => m.pad + m.disc + m.gap * 2.2 + count * size * 1.06 + m.gap + m.meta * 1.2 + m.pad + fade
  for (;;) {
    ctx.font = `500 ${titleSize * k}px ${fonts.display}`
    lines = wrapLines(ctx, lesson.title, W - 2 * m.pad * k, most)
    const over = height(titleSize, lines.length) * k - H
    if (over <= 0) break
    if (titleSize > m.titleLeast) titleSize = Math.max(m.titleLeast, titleSize * 0.94)
    else if (most > 1 && lines.length > 1) most = 1
    else if (fade > m.fade * 0.4) fade = m.fade * 0.4
    else {
      k *= H / (H + over)
      ctx.font = `500 ${titleSize * k}px ${fonts.display}`
      lines = wrapLines(ctx, lesson.title, W - 2 * m.pad * k, most)
      break
    }
  }
  const pad = m.pad * k
  const gap = m.gap * k
  const disc = m.disc * k
  const maxText = W - 2 * pad
  const metaSize = m.meta * k
  const ctaSize = m.cta * k
  titleSize *= k
  fade *= k
  const titleLine = titleSize * 1.06

  // from the bottom: padding, the button row, a gap, the title, a gap, the meta line, padding, and
  // above them the fade (shorter if the card has no room for all of it, never over the text)
  const rowTop = H - pad - disc
  const titleTop = rowTop - gap * 2.2 - lines.length * titleLine
  const metaTop = titleTop - gap - metaSize * 1.2
  const solid = Math.max(0, metaTop - pad)
  const top = Math.max(0, solid - fade)

  // the backing across the card's width
  const grad = ctx.createLinearGradient(0, top, 0, H)
  const at = H > top ? (solid - top) / (H - top) : 0
  grad.addColorStop(0, 'rgba(0,0,0,0)')
  grad.addColorStop(Math.min(1, Math.max(0, at)), `rgba(0,0,0,${CARD_OVERLAY.from})`)
  grad.addColorStop(1, `rgba(0,0,0,${CARD_OVERLAY.to})`)
  ctx.fillStyle = grad
  ctx.fillRect(0, top, W, H - top)

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = CARD_OVERLAY.text
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 10 * k
  ctx.shadowOffsetY = 1 * k

  ctx.font = `400 ${metaSize}px ${fonts.sans}`
  ctx.fillText(lesson.meta, pad, metaTop + metaSize * 0.95, maxText)

  ctx.font = `500 ${titleSize}px ${fonts.display}`
  lines.forEach((line, i) => ctx.fillText(line, pad, titleTop + i * titleLine + titleSize * 0.9, maxText))

  // the round play button and "Watch lesson" beside it
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 8 * k
  ctx.shadowOffsetY = 1 * k
  const cx = pad + disc / 2
  const cy = rowTop + disc / 2
  ctx.fillStyle = CARD_OVERLAY.disc
  ctx.beginPath()
  ctx.arc(cx, cy, disc / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowColor = 'rgba(0,0,0,0)'
  ctx.fillStyle = CARD_OVERLAY.mark
  const r = disc * 0.2
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.7, cy - r)
  ctx.lineTo(cx + r * 1.05, cy)
  ctx.lineTo(cx - r * 0.7, cy + r)
  ctx.closePath()
  ctx.fill()

  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 10 * k
  ctx.fillStyle = CARD_OVERLAY.text
  ctx.font = `500 ${ctaSize}px ${fonts.sans}`
  ctx.textBaseline = 'middle'
  ctx.fillText('Watch lesson', pad + disc + gap * 2.4, cy + ctaSize * 0.04, maxText - disc - gap * 2.4)
  ctx.shadowColor = 'rgba(0,0,0,0)'
}

/** How much of the overlay shows on a card this open (0..1): it fades in over the second half of the card's opening, and out the same way. */
export function overlayShown(open: number): number {
  const x = Math.min(1, Math.max(0, (open - 0.45) / 0.45))
  return x * x * (3 - 2 * x)
}
