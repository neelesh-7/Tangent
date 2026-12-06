/**
 * Scroll cue for a line of maths that is wider than its box. Such a line scrolls sideways inside
 * its box (index.css), and a phone shows no scroll bar, so a cut that fell between two terms looked
 * like the whole line. While more of it is hidden to the right, the box gets data-scroll-cue="more"
 * and scroll-cue.css fades its right edge; scrolled to the end it gets "end" and the fade goes; a
 * line that fits gets no attribute at all.
 *
 * Tex watches the boxes it renders in (useScrollCue): one shared ResizeObserver, a scroll listener
 * on each box that can scroll, and a look at every box again once the KaTeX fonts have loaded
 * (they change how wide the maths is without changing the box).
 */
import { useEffect, type RefObject } from 'react'

/** The boxes a line of maths scrolls in: KaTeX's display box, Tex's own display box, and answer choices' and worksheet lines' .tg-math-scroll. */
export const SCROLL_BOXES = '.katex-display, .tg-tex-display, .tg-math-scroll'

export const SCROLL_CUE_ATTR = 'data-scroll-cue'

export type ScrollCue = 'more' | 'end' | null

interface Scrollable {
  scrollWidth: number
  clientWidth: number
  scrollLeft: number
}

/** "more" while some of the line is hidden to the right, "end" once it is scrolled to the end, null when it fits. */
export function scrollCueFor(box: Scrollable): ScrollCue {
  const hidden = box.scrollWidth - box.clientWidth
  // a pixel of rounding is not a hidden line
  if (hidden <= 1) return null
  return Math.ceil(box.scrollLeft) >= hidden - 1 ? 'end' : 'more'
}

const watched = new Map<HTMLElement, number>()
let observer: ResizeObserver | null = null
let fontsHooked = false

/** Reads every box first, then writes, so a page of boxes costs one layout, not one per box. */
function refresh(boxes: Iterable<HTMLElement>) {
  const next: [HTMLElement, ScrollCue][] = []
  for (const box of boxes) if (box.isConnected) next.push([box, scrollCueFor(box)])
  for (const [box, cue] of next) {
    if (cue === null) {
      if (box.hasAttribute(SCROLL_CUE_ATTR)) box.removeAttribute(SCROLL_CUE_ATTR)
    } else if (box.getAttribute(SCROLL_CUE_ATTR) !== cue) box.setAttribute(SCROLL_CUE_ATTR, cue)
  }
}

function onScroll(event: Event) {
  refresh([event.currentTarget as HTMLElement])
}

function hookFonts() {
  if (fontsHooked || typeof document === 'undefined' || !document.fonts?.addEventListener) return
  fontsHooked = true
  document.fonts.addEventListener('loadingdone', () => refresh(watched.keys()))
}

/** Starts the cue on one box; the returned function stops it. Watching a box twice is counted, not doubled. */
export function watchScrollCue(box: HTMLElement): () => void {
  const count = watched.get(box) ?? 0
  watched.set(box, count + 1)
  if (count === 0) {
    box.addEventListener('scroll', onScroll, { passive: true })
    if (typeof ResizeObserver !== 'undefined') {
      // its first report, straight after observe(), sets the cue
      observer ??= new ResizeObserver((entries) => refresh(entries.map((e) => e.target as HTMLElement)))
      observer.observe(box)
    } else refresh([box])
    hookFonts()
  }
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    const left = (watched.get(box) ?? 1) - 1
    if (left > 0) {
      watched.set(box, left)
      return
    }
    watched.delete(box)
    box.removeEventListener('scroll', onScroll)
    observer?.unobserve(box)
    // React stops and starts a box's watch in one go when its maths changes: keep the cue meanwhile
    queueMicrotask(() => {
      if (!watched.has(box)) box.removeAttribute(SCROLL_CUE_ATTR)
    })
  }
}

/** The scroll boxes a piece of maths sits in: itself, KaTeX's display box straight inside it, and the nearest one around it. */
export function scrollBoxesAround(el: Element): HTMLElement[] {
  const boxes: HTMLElement[] = []
  if (el.matches(SCROLL_BOXES)) boxes.push(el as HTMLElement)
  for (const child of Array.from(el.children)) if (child.matches(SCROLL_BOXES)) boxes.push(child as HTMLElement)
  const around = el.parentElement?.closest<HTMLElement>(SCROLL_BOXES)
  if (around) boxes.push(around)
  return boxes
}

/** Keeps the scroll cue on the boxes around the element in `ref`; `content` is what it shows (a change looks again). */
export function useScrollCue(ref: RefObject<HTMLElement | null>, content: unknown) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const stops = scrollBoxesAround(el).map(watchScrollCue)
    return () => stops.forEach((stop) => stop())
  }, [ref, content])
}
