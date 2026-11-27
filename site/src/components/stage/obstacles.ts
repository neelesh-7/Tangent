/**
 * Where the page has text, links and controls, so the ring's unit labels (which sit behind the
 * page) never show under any of it: the line boxes of every bit of visible text in <main>, and the
 * boxes of links, buttons, fields, icons and images (pick.ts's rule for what the ring may not be
 * picked through). Measured in page coordinates, so scrolling needs no new measurement; measured
 * again when the page changes (its content, its size, its fonts) and, while a label shows, every
 * half second (parallax moves a few things with the scroll). No allocation between measurements.
 */
import { boxDistance } from './stageMath'

const CONTROLS = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  'svg',
  'img',
  'video',
  'iframe',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/** Measured again this often while it is used (ms). */
const STALE_MS = 500

export interface TextObstacles {
  /** how far the on-screen box (px) is from the nearest text, link or control, up to `cap` (0: touching) */
  distance(left: number, top: number, width: number, height: number, cap: number): number
  /** measure again if the page changed, or the last measurement is old (call once a frame while a label shows) */
  refresh(now: number): void
  dispose(): void
}

export function createTextObstacles(): TextObstacles {
  let rects = new Float64Array(4 * 256)
  let count = 0
  let dirty = true
  let measuredAt = -Infinity
  let root: HTMLElement | null = null
  const range = document.createRange()

  const markDirty = () => {
    dirty = true
  }
  const mutations = new MutationObserver(markDirty)
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(markDirty)
  resize?.observe(document.body)
  window.addEventListener('resize', markDirty, { passive: true })
  document.fonts?.addEventListener?.('loadingdone', markDirty)

  function push(r: DOMRect, sx: number, sy: number) {
    if (!(r.width > 1 && r.height > 1)) return
    if (count * 4 + 4 > rects.length) {
      const grown = new Float64Array(rects.length * 2)
      grown.set(rects)
      rects = grown
    }
    const o = count * 4
    rects[o] = r.left + sx
    rects[o + 1] = r.top + sy
    rects[o + 2] = r.right + sx
    rects[o + 3] = r.bottom + sy
    count++
  }

  function measure(now: number) {
    dirty = false
    measuredAt = now
    count = 0
    const main = document.getElementById('main')
    if (main !== root) {
      mutations.disconnect()
      root = main
      if (main) mutations.observe(main, { childList: true, subtree: true, characterData: true })
    }
    if (!main) return
    const sx = window.scrollX
    const sy = window.scrollY
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent || node.textContent.trim() === '') continue
      const parent = node.parentElement
      // visually hidden text (sr-only) and anything inside the ring's own layers is not on the page
      if (!parent || parent.closest('.sr-only, [data-stage-layer], [data-stage-overlay]')) continue
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) push(r, sx, sy)
    }
    for (const el of main.querySelectorAll(CONTROLS)) {
      if (el.closest('.sr-only')) continue
      push(el.getBoundingClientRect(), sx, sy)
    }
  }

  return {
    distance(left, top, width, height, cap) {
      return boxDistance(left, top, width, height, rects, count, window.scrollX, window.scrollY, cap)
    },
    refresh(now) {
      if (dirty || now - measuredAt > STALE_MS) measure(now)
    },
    dispose() {
      mutations.disconnect()
      resize?.disconnect()
      window.removeEventListener('resize', markDirty)
      document.fonts?.removeEventListener?.('loadingdone', markDirty)
      root = null
    },
  }
}
