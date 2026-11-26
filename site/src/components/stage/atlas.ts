/**
 * The ring's covers as one texture: every lesson's cover drawn into a cell of one canvas, with each
 * cover's edge copied into a gutter around it so the blurred samples on the cards' glass sides never
 * pick up a neighbour.
 *
 * The covers come from the prebuilt atlas (docs/REDESIGN.md section 5: media/covers/atlas.webp,
 * mapped by atlas.json, both made by scripts/make-teasers.mjs), one request for them all. A cover
 * the atlas does not hold (a lesson published from the admin dashboard shows its poster), or every
 * cover when the atlas is missing or does not load, is loaded on its own: the cover, else the poster.
 * The overlay shows the same atlas cell (sprites), so the card in front needs no request either.
 */
import { atlasCell, atlasLayout, atlasSprites, coverStem, readPrebuiltAtlas, spriteInner, type AtlasLayout, type PrebuiltAtlas } from './stageMath'
import type { CoverSprite, Rect, StageLesson } from './types'

/** Where make-teasers.mjs writes the atlas map; deploy-pages.mjs publishes it with the covers. */
export const PREBUILT_ATLAS_URL = '/media/covers/atlas.json'

export interface Atlas {
  canvas: HTMLCanvasElement
  layout: AtlasLayout
  /** resolves when every cover has loaded or failed */
  settled: Promise<void>
  /** each lesson's cell in the prebuilt atlas image, once drawn from it (null: loaded on its own, or not yet) */
  sprites: (CoverSprite | null)[]
}

function sameOrigin(url: string): boolean {
  try {
    return new URL(url, window.location.href).origin === window.location.origin
  } catch {
    return false
  }
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    // a cover from another host must allow CORS, or the canvas could not be used as a texture
    if (!sameOrigin(url)) img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => {
      img.decode().then(
        () => resolve(img),
        () => resolve(img),
      )
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}

/** The cover, else the poster. */
async function loadCover(lesson: StageLesson): Promise<HTMLImageElement | null> {
  const cover = await loadImage(lesson.cover)
  if (cover || lesson.poster === lesson.cover) return cover
  return loadImage(lesson.poster)
}

/** atlas.json, or null when there is none (an older build, the dev server without media) or it is not readable. */
async function loadPrebuilt(): Promise<PrebuiltAtlas | null> {
  try {
    const res = await fetch(PREBUILT_ATLAS_URL)
    if (!res.ok) return null
    return readPrebuiltAtlas(await res.json())
  } catch {
    return null
  }
}

/** `src` (all of `img` by default) into cell `slot`, cropped to the cell's 16:9, its edge copied outwards into the gutter. */
function drawCover(ctx: CanvasRenderingContext2D, layout: AtlasLayout, slot: number, img: HTMLImageElement, src: Rect = { left: 0, top: 0, width: img.width, height: img.height }) {
  const cell = atlasCell(layout, slot)
  const g = layout.gutter
  const want = cell.width / cell.height
  let sw = src.width
  let sh = src.height
  if (sw / sh > want) sw = sh * want
  else sh = sw / want
  const sx = src.left + (src.width - sw) / 2
  const sy = src.top + (src.height - sh) / 2
  ctx.drawImage(img, sx, sy, sw, sh, cell.left - g, cell.top - g, cell.width + 2 * g, cell.height + 2 * g)
  ctx.drawImage(img, sx, sy, sw, sh, cell.left, cell.top, cell.width, cell.height)
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, layout: AtlasLayout, slot: number) {
  const cell = atlasCell(layout, slot)
  const g = layout.gutter
  const grad = ctx.createLinearGradient(cell.left, cell.top, cell.left + cell.width, cell.top + cell.height)
  grad.addColorStop(0, '#d9d9d9')
  grad.addColorStop(1, '#9a9a9a')
  ctx.fillStyle = grad
  ctx.fillRect(cell.left - g, cell.top - g, cell.width + 2 * g, cell.height + 2 * g)
}

/**
 * Starts loading the covers and returns the atlas at once (placeholders first). `onUpdate` runs
 * each time covers are drawn, so the texture can be uploaded again.
 */
export function buildAtlas(lessons: readonly StageLesson[], opts: { maxSize: number; small: boolean }, onUpdate: () => void): Atlas {
  const layout = atlasLayout(lessons.length, {
    cellW: opts.small ? 384 : 512,
    cellH: opts.small ? 216 : 288,
    gutter: opts.small ? 12 : 16,
    maxSize: Math.min(opts.maxSize, 4096),
  })
  const canvas = document.createElement('canvas')
  canvas.width = layout.width
  canvas.height = layout.height
  const sprites: (CoverSprite | null)[] = lessons.map(() => null)
  const ctx = canvas.getContext('2d')
  if (!ctx) return { canvas, layout, settled: Promise.resolve(), sprites }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  lessons.forEach((_, slot) => drawPlaceholder(ctx, layout, slot))

  const loadOne = (slot: number) =>
    loadCover(lessons[slot]).then((img) => {
      if (!img) return
      try {
        drawCover(ctx, layout, slot, img)
        onUpdate()
      } catch {
        // a picture the canvas cannot draw keeps its placeholder
      }
    })

  // covers the atlas cannot hold start at once; the rest wait for atlas.json (small) and its image
  const inAtlas = lessons.map((l) => coverStem(l.cover) !== null)
  const own = lessons.flatMap((_, slot) => (inAtlas[slot] ? [] : [loadOne(slot)]))
  const fromAtlas = (async () => {
    const wanted = lessons.flatMap((_, slot) => (inAtlas[slot] ? [slot] : []))
    if (wanted.length === 0) return
    const prebuilt = await loadPrebuilt()
    const cells = prebuilt ? atlasSprites(prebuilt, lessons.map((l) => l.cover)) : lessons.map(() => null)
    const first = wanted.map((slot) => cells[slot]).find((c) => c !== null)
    const sheet = first ? await loadImage(first.image) : null
    // an image of another size than atlas.json says is not the one it maps
    const usable = sheet !== null && prebuilt !== null && sheet.naturalWidth === prebuilt.width && sheet.naturalHeight === prebuilt.height
    const rest: Promise<void>[] = []
    let drawn = false
    for (const slot of wanted) {
      const cell = cells[slot]
      if (usable && cell) {
        try {
          drawCover(ctx, layout, slot, sheet, spriteInner(cell))
          sprites[slot] = cell
          drawn = true
          continue
        } catch {
          // load it on its own instead
        }
      }
      rest.push(loadOne(slot))
    }
    if (drawn) onUpdate()
    await Promise.all(rest)
  })()
  const settled = Promise.all([...own, fromAtlas]).then(() => undefined)
  return { canvas, layout, settled, sprites }
}
