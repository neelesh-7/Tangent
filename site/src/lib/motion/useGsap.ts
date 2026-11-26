/**
 * useGsap: run GSAP code for one component, scoped and cleaned up the React way.
 *
 *   const ref = useRef<HTMLElement>(null)
 *   useGsap(ref, ({ gsap }, scope) => {
 *     gsap.from(scope.querySelectorAll('li'), { opacity: 0 })
 *   }, [items.length])
 *
 * - The setup runs inside gsap.context(scope), so selector strings resolve inside the scope and
 *   every tween, ScrollTrigger, SplitText and matchMedia it creates is reverted together.
 * - It runs in a layout effect (before paint) when GSAP is already loaded; otherwise as soon as the
 *   dynamic import resolves. On the server and in node tests it is a plain useEffect, which never
 *   runs there, so renderToStaticMarkup stays silent.
 * - Unmount, a dep change, or motion being turned off reverts everything to the markup React
 *   rendered. StrictMode's mount, unmount, mount in development is just that: revert, run again.
 * - When motion is not allowed the setup never runs, so content simply shows in its final state.
 * - A function returned by the setup runs on revert (for listeners the setup added).
 */
import { useEffect, useLayoutEffect, type DependencyList, type RefObject } from 'react'
import { useMotionAllowed } from './gate'
import { getGsap, loadGsap, type GsapKit } from './gsap'

/** useLayoutEffect in the browser, useEffect where there is no DOM (no server warnings). */
export const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

export type GsapSetup = (kit: GsapKit, scope: HTMLElement) => void | (() => void)

export interface GsapOptions {
  /**
   * Elements to keep invisible while GSAP is still downloading, so content that is about to be
   * animated in from hidden does not flash in its final state first. Only used on that slow path;
   * they are shown again right after the setup applies its starting states, or when the wait runs
   * out (PENDING_TIMEOUT_IN_VIEW_MS if one of them is on screen, PENDING_TIMEOUT_MS otherwise),
   * and that mount then skips its animation. Several hooks may hide the same element: it shows
   * again once the last of them lets go.
   */
  hideWhileLoading?: (scope: HTMLElement) => Element[]
}

/** How long hidden content below the fold may wait for GSAP before it is shown without animation. */
export const PENDING_TIMEOUT_MS = 1200

/**
 * The same wait when some of the hidden content is on screen as the page appears (a hero
 * heading). Kept short: every millisecond of it holds back the first paint of what the student
 * sees first. A slow download then simply skips that entrance.
 */
export const PENDING_TIMEOUT_IN_VIEW_MS = 400

/** Hooks for tests; the app always uses the real loader. */
export interface StartDeps {
  getKit?: () => GsapKit | null
  load?: () => Promise<GsapKit>
}

type Hideable = Element & { style: CSSStyleDeclaration }

/**
 * Every element hidden while GSAP loads: how many startGsap calls hold it, and the inline
 * visibility it had before the first of them hid it. Two hooks can hide the same element (useStaggerIn
 * on a section and useReveal on a heading inside it); without the count, the second would save
 * "hidden" as the value to put back and the element would stay invisible for good.
 */
const held = new WeakMap<Element, { count: number; original: string }>()

/** Hides `elements` and returns the function that lets go of them (it acts once). */
function hideElements(elements: Element[]): () => void {
  const els = [...new Set(elements)].filter((el): el is Hideable => !!(el as Partial<Hideable>).style)
  for (const el of els) {
    const entry = held.get(el)
    if (entry) {
      entry.count++
    } else {
      held.set(el, { count: 1, original: el.style.visibility })
      el.style.visibility = 'hidden'
    }
  }
  let released = false
  return () => {
    if (released) return
    released = true
    for (const el of els) {
      const entry = held.get(el)
      if (!entry || --entry.count > 0) continue
      held.delete(el)
      el.style.visibility = entry.original
    }
  }
}

/** True when one of `elements` is in the viewport (measured in the layout effect, before paint). */
function anyOnScreen(elements: Element[]): boolean {
  if (typeof window === 'undefined') return false
  return elements.some((el) => {
    if (typeof el.getBoundingClientRect !== 'function') return false
    const box = el.getBoundingClientRect()
    return box.bottom > 0 && box.top < window.innerHeight
  })
}

/**
 * The body of useGsap's effect, without React: runs `setup` for `scope` and returns the cleanup.
 * Exported so the lifecycle (sync and async paths, early cleanup, failures) can be tested in node.
 */
export function startGsap(scope: HTMLElement, setup: GsapSetup, options: GsapOptions = {}, deps: StartDeps = {}): () => void {
  const { getKit = getGsap, load = loadGsap } = deps
  let ctx: gsap.Context | null = null
  let finished = false // cleaned up, or gave up waiting
  let unhide: (() => void) | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const show = () => {
    clearTimeout(timer)
    unhide?.()
    unhide = null
  }

  const run = (kit: GsapKit) => {
    if (finished || !scope.isConnected) return show()
    // An empty context first, then add(): if the setup throws, whatever it created so far is
    // reverted instead of leaving content stuck in a starting state.
    ctx = kit.gsap.context(() => {}, scope)
    try {
      ctx.add(() => setup(kit, scope))
    } catch (err) {
      ctx.revert()
      ctx = null
      console.error('[motion] animation setup failed; content is shown without it', err)
    }
    // After the setup: starting states (from-tweens render immediately) are already applied.
    show()
  }

  const kit = getKit()
  if (kit) {
    run(kit)
  } else {
    const hide = options.hideWhileLoading?.(scope) ?? []
    if (hide.length) {
      unhide = hideElements(hide)
      timer = setTimeout(
        () => {
          finished = true
          show()
        },
        anyOnScreen(hide) ? PENDING_TIMEOUT_IN_VIEW_MS : PENDING_TIMEOUT_MS,
      )
    }
    // A failed download leaves the content as React rendered it.
    load().then(run, show)
  }

  return () => {
    finished = true
    show()
    ctx?.revert()
    ctx = null
  }
}

/**
 * Runs `setup` with GSAP for the element in `scopeRef`; see the file comment. `deps` work like an
 * effect's: when one changes, everything is reverted and the setup runs again.
 */
export function useGsap(
  scopeRef: RefObject<HTMLElement | null>,
  setup: GsapSetup,
  deps: DependencyList = [],
  options?: GsapOptions,
): void {
  const allowed = useMotionAllowed()
  useIsoLayoutEffect(() => {
    const scope = scopeRef.current
    if (!allowed || !scope) return
    return startGsap(scope, setup, options)
    // The caller's deps decide when to re-run, as with useEffect; setup and options are read
    // from the render that changed them.
  }, [allowed, scopeRef, ...deps])
}
