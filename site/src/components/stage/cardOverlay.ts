/**
 * The play overlay on an open card, in the units array and in the browse section (engine.ts;
 * docs/REDESIGN.md section 5): on the card itself, at its bottom left on a dark backing like the
 * cards' old overlay, "Lesson N.M · M min", the lesson's title and a round play button with "Watch
 * lesson". It is drawn into a texture the shader lays over the bottom of the card's face
 * (shaders.ts), so it moves, turns, grows and fades with the card in 3D, over its cover or its
 * teaser. A click anywhere on the open card opens the lesson; keyboard and screen readers use the
 * lesson rows (the canvas is aria-hidden).
 *
 * Sizes follow the card as drawn on screen (`cardPx`, its width in CSS px when fully open), like the
 * old overlay's container units: a smaller card has smaller text, never below a readable size; a
 * card too small for all of it (the browse section's open card on a phone) takes a compact layout
 * with the title kept at a readable size.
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

/** The two ways the overlay is laid out (drawCardOverlay). */
export type OverlayLayout = 'full' | 'compact'

/**
 * The compact layout's padding and play button (CSS px), for a card too small for the full one at
 * a readable size: the browse section's open card on a phone (about 140 to 215 px wide) or a far
 * cover opened on a laptop (about 195 px).
 */
export const OVERLAY_COMPACT = { pad: 8, disc: 24 } as const

/** What the compact layout's row above the title holds: the play button, the lesson ("Lesson N.M · M min"), or neither. */
interface CompactRow {
  disc: boolean
  meta: boolean
}

/** What fits on the card: the title's size and lines, the fade above the backing, and (compact) what the row above the title holds. */
interface OverlayFit extends CompactRow {
  titleSize: number
  lines: string[]
  fade: number
}

/**
 * Fits the title into a layout `height(titleSize, lineCount, fade)` tall (CSS px) on a canvas `H`
 * tall, at `k` canvas units per CSS px, the title `width` CSS px wide: on up to two lines, then, as
 * long as the whole would not fit, smaller (down to titleLeast), then (`order`) on one line (cut
 * short) or with a shorter fade, then the other ('two lines': only the shorter fade, never one
 * line). Null when even the last does not fit.
 */
function fitTitle(
  ctx: CanvasRenderingContext2D,
  title: string,
  m: OverlayMetrics,
  k: number,
  H: number,
  width: number,
  display: string,
  height: (size: number, count: number, fade: number) => number,
  order: 'lines first' | 'fade first' | 'two lines',
): Omit<OverlayFit, keyof CompactRow> | null {
  let titleSize = m.title
  let most = 2
  let fade = m.fade
  for (;;) {
    ctx.font = `500 ${titleSize * k}px ${display}`
    const lines = wrapLines(ctx, title, width * k, most)
    if (height(titleSize, lines.length, fade) * k <= H) return { titleSize, lines, fade }
    const oneLine = order !== 'two lines' && most > 1 && lines.length > 1
    const shortFade = fade > m.fade * 0.4
    if (titleSize > m.titleLeast) titleSize = Math.max(m.titleLeast, titleSize * 0.94)
    else if (oneLine && (order === 'lines first' || !shortFade)) most = 1
    else if (shortFade) fade = m.fade * 0.4
    else return null
  }
}

/** The full layout's height (CSS px): padding, the button row, a gap, the title, a gap, the lesson, padding and the fade. */
function fullHeight(m: OverlayMetrics, size: number, count: number, fade: number): number {
  return m.pad + m.disc + m.gap * 2.2 + count * size * 1.06 + m.gap + m.meta * 1.2 + m.pad + fade
}

/** The height of the compact layout's row above the title, with the gap under it (CSS px; 0 for an empty row). */
function compactRowHeight(m: OverlayMetrics, row: CompactRow): number {
  if (!row.disc && !row.meta) return 0
  return Math.max(row.disc ? OVERLAY_COMPACT.disc : 0, row.meta ? m.meta * 1.2 : 0) + m.gap * 1.5
}

/** The compact layout's height (CSS px): padding, the title, the row above it (the button and the lesson, as they fit) with its gap, padding and the fade. */
function compactHeight(m: OverlayMetrics, row: CompactRow, size: number, count: number, fade: number): number {
  return OVERLAY_COMPACT.pad + compactRowHeight(m, row) + count * size * 1.06 + OVERLAY_COMPACT.pad + fade
}

/**
 * Draws the overlay for `lesson` into `ctx`'s whole canvas (cleared first): the canvas is the bottom
 * CARD_OVERLAY.share of a card's face, its width the card's; `cardPx` is the card's width on screen.
 * Returns the layout it used:
 * - full (every open card the units array draws, from 234 px wide): bottom left, the lesson, the
 *   title (up to two lines) and the round play button with "Watch lesson";
 * - compact (a smaller card, such as the browse section's open card on a phone): the title on up
 *   to two lines, the text still at least 13 px, and above it the round play button with the
 *   lesson beside it. The title comes first: where the card has no room for all of that, the
 *   button is left out, then the lesson too (a 320 px phone's cards), never a line of the title.
 * Only a card smaller than any the site opens cuts the title to one line under the lesson, and
 * draws everything smaller if need be.
 */
export function drawCardOverlay(ctx: CanvasRenderingContext2D, lesson: OverlayLesson, cardPx: number, fonts: OverlayFonts): OverlayLayout {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  ctx.clearRect(0, 0, W, H)
  const m = overlayMetrics(cardPx)
  // canvas units per CSS px on screen
  let k = W / Math.max(1, cardPx)
  const full = fitTitle(ctx, lesson.title, m, k, H, cardPx - 2 * m.pad, fonts.display, (s, n, f) => fullHeight(m, s, n, f), 'lines first')
  if (full) {
    drawFull(ctx, lesson, m, k, { ...full, disc: true, meta: true }, fonts)
    return 'full'
  }
  // the play button beside the lesson, if both fit across the card
  ctx.font = `400 ${m.meta * k}px ${fonts.sans}`
  const disc = ctx.measureText(lesson.meta).width / k + OVERLAY_COMPACT.disc + m.gap * 2 <= cardPx - 2 * OVERLAY_COMPACT.pad
  const compact = (kk: number, row: CompactRow, order: 'fade first' | 'two lines') =>
    fitTitle(ctx, lesson.title, m, kk, H, cardPx - 2 * OVERLAY_COMPACT.pad, fonts.display, (s, n, f) => compactHeight(m, row, s, n, f), order)
  // the title keeps its two lines: the row above it holds the button and the lesson where they fit,
  // else the lesson alone, else nothing
  const rows: CompactRow[] = [{ disc, meta: true }, ...(disc ? [{ disc: false, meta: true }] : []), { disc: false, meta: false }]
  for (const row of rows) {
    const fit = compact(k, row, 'two lines')
    if (fit) {
      drawCompact(ctx, lesson, m, k, { ...fit, ...row }, fonts)
      return 'compact'
    }
  }
  // a card smaller than any the site opens: the title on one line under the lesson, everything
  // smaller if even that does not fit
  const row: CompactRow = { disc, meta: true }
  let fit = compact(k, row, 'fade first')
  if (!fit) {
    k *= H / Math.max(H, compactHeight(m, row, m.titleLeast, 1, m.fade * 0.4) * k)
    ctx.font = `500 ${m.titleLeast * k}px ${fonts.display}`
    fit = compact(k, row, 'fade first') ?? {
      titleSize: m.titleLeast,
      lines: wrapLines(ctx, lesson.title, (cardPx - 2 * OVERLAY_COMPACT.pad) * k, 1),
      fade: m.fade * 0.4,
    }
  }
  drawCompact(ctx, lesson, m, k, { ...fit, ...row }, fonts)
  return 'compact'
}

/** The backing across the card's width: clear at `top`, `from` black at `solid`, `to` black at the bottom. */
function drawBacking(ctx: CanvasRenderingContext2D, top: number, solid: number) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const grad = ctx.createLinearGradient(0, top, 0, H)
  const at = H > top ? (solid - top) / (H - top) : 0
  grad.addColorStop(0, 'rgba(0,0,0,0)')
  grad.addColorStop(Math.min(1, Math.max(0, at)), `rgba(0,0,0,${CARD_OVERLAY.from})`)
  grad.addColorStop(1, `rgba(0,0,0,${CARD_OVERLAY.to})`)
  ctx.fillStyle = grad
  ctx.fillRect(0, top, W, H - top)
}

/** The round white play button, centred at (cx, cy), `disc` across (canvas units; `k` canvas units per CSS px). */
function drawPlay(ctx: CanvasRenderingContext2D, cx: number, cy: number, disc: number, k: number) {
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 8 * k
  ctx.shadowOffsetY = 1 * k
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
}

/** White text with its soft shadow (`k` canvas units per CSS px). */
function textStyle(ctx: CanvasRenderingContext2D, k: number) {
  ctx.textAlign = 'left'
  ctx.fillStyle = CARD_OVERLAY.text
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 10 * k
  ctx.shadowOffsetY = 1 * k
}

/** The title's lines, the first one's top at `top` (canvas units). */
function drawTitle(ctx: CanvasRenderingContext2D, lines: string[], x: number, top: number, size: number, maxText: number, display: string) {
  ctx.textBaseline = 'alphabetic'
  ctx.font = `500 ${size}px ${display}`
  lines.forEach((line, i) => ctx.fillText(line, x, top + i * size * 1.06 + size * 0.9, maxText))
}

/** The full layout, from the bottom: padding, the button row, a gap, the title, a gap, the lesson, padding, and above them the fade (shorter if the card has no room for all of it, never over the text). */
function drawFull(ctx: CanvasRenderingContext2D, lesson: OverlayLesson, m: OverlayMetrics, k: number, fit: OverlayFit, fonts: OverlayFonts) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const pad = m.pad * k
  const gap = m.gap * k
  const disc = m.disc * k
  const maxText = W - 2 * pad
  const metaSize = m.meta * k
  const ctaSize = m.cta * k
  const titleSize = fit.titleSize * k

  const rowTop = H - pad - disc
  const titleTop = rowTop - gap * 2.2 - fit.lines.length * titleSize * 1.06
  const metaTop = titleTop - gap - metaSize * 1.2
  const solid = Math.max(0, metaTop - pad)
  drawBacking(ctx, Math.max(0, solid - fit.fade * k), solid)

  textStyle(ctx, k)
  ctx.textBaseline = 'alphabetic'
  ctx.font = `400 ${metaSize}px ${fonts.sans}`
  ctx.fillText(lesson.meta, pad, metaTop + metaSize * 0.95, maxText)
  drawTitle(ctx, fit.lines, pad, titleTop, titleSize, maxText, fonts.display)

  // the round play button and "Watch lesson" beside it
  const cy = rowTop + disc / 2
  drawPlay(ctx, pad + disc / 2, cy, disc, k)
  textStyle(ctx, k)
  ctx.font = `500 ${ctaSize}px ${fonts.sans}`
  ctx.textBaseline = 'middle'
  ctx.fillText('Watch lesson', pad + disc + gap * 2.4, cy + ctaSize * 0.04, maxText - disc - gap * 2.4)
  ctx.shadowColor = 'rgba(0,0,0,0)'
}

/** The compact layout, from the bottom: padding, the title, a gap and the row above it (the play button and the lesson, as they fit; none on the smallest cards), padding, and above them the fade. */
function drawCompact(ctx: CanvasRenderingContext2D, lesson: OverlayLesson, m: OverlayMetrics, k: number, fit: OverlayFit, fonts: OverlayFonts) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const pad = OVERLAY_COMPACT.pad * k
  const gap = m.gap * k
  const disc = fit.disc ? OVERLAY_COMPACT.disc * k : 0
  const metaSize = m.meta * k
  const titleSize = fit.titleSize * k

  const titleTop = H - pad - fit.lines.length * titleSize * 1.06
  const rowAndGap = compactRowHeight(m, fit) * k
  const rowH = rowAndGap - (rowAndGap > 0 ? gap * 1.5 : 0)
  const rowTop = titleTop - rowAndGap
  const solid = Math.max(0, rowTop - pad)
  drawBacking(ctx, Math.max(0, solid - fit.fade * k), solid)

  const cy = rowTop + rowH / 2
  if (fit.disc) drawPlay(ctx, pad + disc / 2, cy, disc, k)
  textStyle(ctx, k)
  if (fit.meta) {
    const metaX = fit.disc ? pad + disc + gap * 2 : pad
    ctx.font = `400 ${metaSize}px ${fonts.sans}`
    ctx.textBaseline = 'middle'
    ctx.fillText(lesson.meta, metaX, cy + metaSize * 0.04, W - metaX - pad)
  }
  drawTitle(ctx, fit.lines, pad, titleTop, titleSize, W - 2 * pad, fonts.display)
  ctx.shadowColor = 'rgba(0,0,0,0)'
}

/** How much of the overlay shows on a card this open (0..1): it fades in over the second half of the card's opening, and out the same way. */
export function overlayShown(open: number): number {
  const x = Math.min(1, Math.max(0, (open - 0.45) / 0.45))
  return x * x * (3 - 2 * x)
}
