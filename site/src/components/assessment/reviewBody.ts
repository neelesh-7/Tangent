/**
 * The results' "Question by question" review, built as the learner gets to it. Every question's row
 * (its number, marks and status) is there at once, but its body (the question, the answers and the
 * full worked solution, dozens of KaTeX blocks) is built only once it comes near the screen while
 * open. Building all of them at hand-in (the exam: about 100,000 elements) froze a phone for 10 s.
 */
import { startTransition, useEffect, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import type { Problem } from '../../engine/types'

/** How far beyond the screen a body is built: about two phone screens, so scrolling rarely catches up. */
export const BUILD_AHEAD = '1600px 0px'

/**
 * A body's content height before it is built (inside its padding), in rem, on a phone and from md up:
 * its stand-in keeps the page about as long as it will be, so the scrollbar and anything below hardly
 * move. Fit to the exam's not-answered bodies: off by about 170 px on a phone and 140 px on a wide
 * screen on average (a single guess for all of them was off by 600 and 470).
 */
export function reviewBodyEstimate(problem: Pick<Problem, 'parts' | 'figure'>): { narrow: number; wide: number } {
  const parts = problem.parts.length
  const steps = problem.parts.reduce((n, p) => n + p.steps.length, 0)
  const figure = problem.figure ? 1 : 0
  const rem = (px: number) => Math.round(px / 16)
  return {
    narrow: rem(113 + 528 * parts + 173 * steps + 300 * figure),
    wide: rem(183 + 347 * parts + 135 * steps + 360 * figure),
  }
}

// One observer for every question (the exam has 69), each element with its own callback.
let observer: IntersectionObserver | null = null
const onNear = new Map<Element, () => void>()

/** Calls `callback` once, when `el` comes within BUILD_AHEAD of the screen; returns the cancel. */
function whenNear(el: Element, callback: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    let live = true
    queueMicrotask(() => live && callback())
    return () => {
      live = false
    }
  }
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const call = entry.isIntersecting ? onNear.get(entry.target) : undefined
        if (!call) continue
        stop(entry.target)
        call()
      }
    },
    { rootMargin: BUILD_AHEAD },
  )
  onNear.set(el, callback)
  observer.observe(el)
  return () => stop(el)
}

function stop(el: Element) {
  onNear.delete(el)
  observer?.unobserve(el)
}

/**
 * True once the element in `ref` has come within BUILD_AHEAD of the screen while `wanted` (built as a
 * transition, so a run of bodies coming into range is built in short slices, never one long task), or
 * the page is about to print while `wanted` (built at once, so it prints). It stays true from then on.
 * Without IntersectionObserver it turns true straight after the first render.
 */
export function useBuildWhenNear(ref: RefObject<Element | null>, wanted: boolean): boolean {
  const [built, setBuilt] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (built || !wanted || !el) return
    const beforePrint = () => flushSync(() => setBuilt(true))
    window.addEventListener('beforeprint', beforePrint)
    const cancel = whenNear(el, () => startTransition(() => setBuilt(true)))
    return () => {
      cancel()
      window.removeEventListener('beforeprint', beforePrint)
    }
  }, [ref, built, wanted])
  return built
}
