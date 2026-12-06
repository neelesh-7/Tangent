/**
 * The motion presets from docs/REDESIGN.md section 4, each as a plain function (call it inside a
 * useGsap setup, where everything it creates is reverted with the component) and as a hook.
 *
 *   reveal      headings rise into place line by line (SplitText, masked)
 *   staggerIn   rows and list items fade and rise in turn
 *   parallax    elements with data-speed drift with the scroll (never body text a student reads)
 *   fadeIn      a new route fading in (the app shell's <main>, keyed on the path: AppLayout)
 *   expandSize  a panel opening to its auto height (unit rows) or a label to its auto width (nav)
 *
 * Every preset runs only when motion is allowed (useGsap's gate); otherwise the markup React
 * rendered is the final state, so nothing is ever left hidden.
 */
import { useRef, useState, type DependencyList, type RefObject } from 'react'
import { useMotionAllowed } from './gate'
import { getGsap, loadGsap, type GsapKit } from './gsap'
import { EASE_OUT, MOTION, parallaxRange, parseSpeed, triggerUnreachable } from './timing'
import { useGsap, useIsoLayoutEffect } from './useGsap'

type Targets = Element | ArrayLike<Element>

function list(targets: Targets): Element[] {
  // nodeType, not 'length': a <form> or <select> has a length but is one element
  return typeof (targets as Element).nodeType === 'number' ? [targets as Element] : Array.from(targets as ArrayLike<Element>)
}

/** The scope itself, or the elements inside it that match `selector`. */
function pick(scope: HTMLElement, selector?: string): HTMLElement[] {
  return selector ? Array.from(scope.querySelectorAll<HTMLElement>(selector)) : [scope]
}

/** Runs `fn` when the gsap.context that is running right now reverts. False outside a context. */
function onRevert(kit: GsapKit, fn: () => void): boolean {
  const ctx = kit.gsap.context() as gsap.Context | undefined
  if (!ctx) return false
  ctx.add(() => fn)
  return true
}

/** True when keyboard focus is on `el` or inside it. */
function holdsFocus(el: Element): boolean {
  return typeof el.matches === 'function' && el.matches(':focus-within')
}

/**
 * Finishes an entrance the moment focus lands on `el` or inside it. An entrance waits for its
 * scroll trigger, and tabbing to a link that already peeks into the bottom of the viewport does not
 * scroll far enough to fire it; without this the focused link, and its focus ring, would sit at
 * opacity 0 (WCAG 2.4.7). Also finishes at once if focus is already inside when it starts (a re-run
 * after a dep change). The listener goes when the entrance completes or the context reverts.
 */
function finishOnFocus(kit: GsapKit, el: Element, tween: gsap.core.Tween): void {
  const stop = () => el.removeEventListener('focusin', finish)
  function finish() {
    stop()
    // Kill the trigger but keep the tween (allowAnimation), then jump to the end: the final state,
    // with clearProps applied.
    tween.scrollTrigger?.kill(false, true)
    tween.progress(1)
  }
  el.addEventListener('focusin', finish)
  tween.eventCallback('onComplete', stop)
  onRevert(kit, stop)
  if (holdsFocus(el)) finish()
}

/**
 * ScrollTrigger settings for an entrance that plays once, when the trigger's top reaches `start`
 * (for example 85 percent down the viewport). If the page can't scroll far enough for that to
 * happen (a heading near the bottom of a short page), it plays straight away instead of leaving
 * the content hidden.
 */
function onceTrigger(kit: GsapKit, trigger: Element, start: string): ScrollTrigger.Vars {
  return {
    trigger,
    start,
    once: true,
    onRefresh: (self) => {
      if (self.progress === 0 && triggerUnreachable(self.start, kit.ScrollTrigger.maxScroll(window))) self.animation?.play()
    },
  }
}

// ---------------------------------------------------------------------------
// Reveal
// ---------------------------------------------------------------------------

/**
 * Anything inside a heading that SplitText must not take apart: links and controls (React's click
 * handling lives on the original nodes), maths (KaTeX and MathLive markup), media. Such headings
 * get a simple fade and rise instead of the line split.
 */
const NOT_SPLITTABLE = 'a, button, input, select, textarea, label, [tabindex], [contenteditable], svg, math, img, video, .katex'

/** Room (em) for glyphs that overhang a tight line box (descenders at line-height 0.9). */
const OVERHANG_EM = 0.2

/**
 * Splits each target into masked lines that rise into place (yPercent 100 to 0, 0.9 s, the house
 * ease, 0.08 s apart) when its top reaches 85 percent of the viewport, once.
 *
 * SplitText and React. SplitText rewrites an element's children, which React still owns. So:
 * - The split runs on copies. React's own child nodes are set aside and put back on revert
 *   (unmount, a dep change, motion turned off), so React keeps working on real nodes.
 * - Split only headings whose text React does not change afterwards, or pass the text in the
 *   hook's deps (useReveal(ref, { deps: [title] })) so a new title reverts and re-splits. (A
 *   heading whose only child is one string is rewritten by React with textContent, which wipes the
 *   lines; the revert below notices and keeps React's new text.) A heading whose children come and
 *   go must not be split: key it by its text instead, so React replaces the whole element.
 * - Lines re-split by themselves when the width changes or web fonts arrive (autoSplit); the rise
 *   keeps its progress, so a finished reveal stays finished.
 * - Screen readers read the heading's full text (aria-label), not the line pieces.
 * Call inside a useGsap setup (it needs the running context to put React's nodes back).
 */
export function reveal(kit: GsapKit, targets: Targets): void {
  const core = kit.gsap
  for (const el of list(targets) as HTMLElement[]) {
    const text = (el.textContent ?? '').trim()
    if (!text) continue
    const splittable = !el.querySelector(NOT_SPLITTABLE)
    // React's nodes, put back when the context reverts (after SplitText has reverted).
    const kept = { nodes: Array.from(el.childNodes) }
    if (!splittable || !onRevert(kit, () => el.replaceChildren(...kept.nodes))) {
      const tween = core.from(el, {
        opacity: 0,
        y: MOTION.rows.y,
        duration: MOTION.reveal.duration,
        ease: EASE_OUT,
        clearProps: 'opacity,transform',
        scrollTrigger: onceTrigger(kit, el, MOTION.reveal.start),
      })
      // A link or control inside can take focus while the heading is still at opacity 0.
      finishOnFocus(kit, el, tween)
      continue
    }
    const copies = (nodes: Node[]) => nodes.map((node) => node.cloneNode(true))
    el.replaceChildren(...copies(kept.nodes))
    const split = kit.SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'tg-reveal-line',
      aria: 'auto',
      autoSplit: true,
      onSplit: (split) => {
        // Big type at line-height 0.9 overhangs its line box, and a plain overflow mask would cut
        // descenders off. So each line's box grows by the overhang on both sides (negative margins
        // keep the layout), which also makes yPercent 100 move a line fully out of sight; each
        // mask clips with a clip-path that reaches the same distance past its edges, and is a
        // flow-root so the line's margins stay inside it (no margin collapsing, no layout shift).
        for (const line of split.lines as HTMLElement[]) {
          line.style.paddingBlock = `${OVERHANG_EM}em`
          line.style.marginBlock = `-${OVERHANG_EM}em`
        }
        for (const mask of split.masks as HTMLElement[]) {
          mask.style.display = 'flow-root'
          mask.style.overflow = 'visible'
          mask.style.clipPath = `inset(-${OVERHANG_EM}em)`
        }
        return core.from(split.lines, {
          yPercent: 100,
          duration: MOTION.reveal.duration,
          ease: EASE_OUT,
          stagger: MOTION.reveal.stagger,
          scrollTrigger: onceTrigger(kit, el, MOTION.reveal.start),
        })
      },
    })
    // SplitText's revert puts back the HTML it split. If React rewrote the element meanwhile (a
    // new title written with textContent removes the lines), that HTML is the old title: keep
    // React's new nodes instead, and work on copies of them from now on. Runs for the context's
    // revert and for autoSplit's re-splits alike.
    const revertSplit = split.revert.bind(split)
    split.revert = () => {
      const pieces = split.masks.length ? split.masks : split.lines
      const rewritten = split.isSplit && pieces.length > 0 && pieces.every((piece) => piece.parentNode !== el)
      const fresh = rewritten ? Array.from(el.childNodes) : null
      revertSplit()
      if (fresh) {
        kept.nodes = fresh
        el.replaceChildren(...copies(fresh))
      }
      return split
    }
  }
}

export interface RevealOptions {
  /** Reveal the matching elements inside the ref; without it, the ref's element itself. */
  selector?: string
  /** Re-split when these change (pass the heading text if it can change). */
  deps?: DependencyList
}

/** reveal() for the element in `ref` (or the `selector` matches inside it). */
export function useReveal(ref: RefObject<HTMLElement | null>, { selector, deps = [] }: RevealOptions = {}): void {
  useGsap(ref, (kit, scope) => reveal(kit, pick(scope, selector)), deps, {
    hideWhileLoading: (scope) => pick(scope, selector),
    // the split measures the lines: after the first paint, the heading hidden until then (useGsap)
    afterPaint: true,
  })
}

// ---------------------------------------------------------------------------
// Stagger in
// ---------------------------------------------------------------------------

/**
 * Items fade and rise 24 px into place, 0.06 s apart, when the container's top reaches 85
 * percent of the viewport, once. Items are the container's children unless given (they should be
 * inside it). Opacity, not visibility, so the items stay in the tab order; and since focus on a
 * link still at opacity 0 would be invisible, focus anywhere in the container finishes the
 * entrance at once (finishOnFocus). The transform is cleared at the end so fixed-position menus
 * inside a row behave.
 */
export function staggerIn(kit: GsapKit, container: Element, items?: Targets): void {
  const targets = items ? list(items) : Array.from(container.children)
  if (!targets.length) return
  const tween = kit.gsap.from(targets, {
    opacity: 0,
    y: MOTION.rows.y,
    duration: MOTION.rows.duration,
    ease: EASE_OUT,
    stagger: MOTION.rows.stagger,
    clearProps: 'opacity,transform',
    scrollTrigger: onceTrigger(kit, container, MOTION.rows.start),
  })
  finishOnFocus(kit, container, tween)
}

export interface StaggerOptions {
  /** Items to stagger inside the ref; without it, the ref's direct children. */
  selector?: string
  /** Run again when these change (for example the number of rows). */
  deps?: DependencyList
}

/** staggerIn() for the list in `ref`. */
export function useStaggerIn(ref: RefObject<HTMLElement | null>, { selector, deps = [] }: StaggerOptions = {}): void {
  const items = (scope: HTMLElement) => (selector ? pick(scope, selector) : Array.from(scope.children))
  // its scroll trigger measures the list: after the first paint, the items hidden until then (useGsap)
  useGsap(ref, (kit, scope) => staggerIn(kit, scope, items(scope)), deps, { hideWhileLoading: items, afterPaint: true })
}

// ---------------------------------------------------------------------------
// Parallax
// ---------------------------------------------------------------------------

/**
 * Elements with `data-speed` (the scope itself included) drift with the scroll, scrubbed:
 * 0.9 lags behind the page, 1.1 runs ahead, 1 stays put (see parseSpeed and parallaxRange).
 * Only at `media` (768 px and up by default) so phone layouts never overlap. Use it on section
 * titles and decorative columns, never on body text a student is reading, and put data-speed on a
 * wrapper rather than on an element another preset already moves (both would set its transform).
 */
export function parallax(kit: GsapKit, scope: Element, media: string = MOTION.parallaxMedia): void {
  const els = [scope, ...Array.from(scope.querySelectorAll('[data-speed]'))].filter((el) => el.hasAttribute('data-speed'))
  if (!els.length) return
  kit.gsap.matchMedia().add(media, () => {
    for (const el of els as HTMLElement[]) {
      const speed = parseSpeed(el.getAttribute('data-speed'))
      if (speed === null) continue
      const range = () => parallaxRange(speed, window.innerHeight + el.offsetHeight)
      kit.gsap.fromTo(
        el,
        { y: () => range()[0] },
        {
          y: () => range()[1],
          ease: 'none',
          scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
        },
      )
    }
  })
}

export interface ParallaxOptions {
  /** Media query that must match (default 768 px and up). */
  media?: string
  deps?: DependencyList
}

/** parallax() for the `data-speed` elements in `ref`. */
export function useParallax(ref: RefObject<HTMLElement | null>, { media, deps = [] }: ParallaxOptions = {}): void {
  useGsap(ref, (kit, scope) => parallax(kit, scope, media), deps)
}

// ---------------------------------------------------------------------------
// Fade in (route change)
// ---------------------------------------------------------------------------

/** The element fades in over 0.4 s (a new page arriving). */
export function fadeIn(kit: GsapKit, target: Targets): void {
  kit.gsap.from(list(target), { opacity: 0, duration: MOTION.page.duration, ease: 'power1.out', clearProps: 'opacity' })
}

/**
 * Set once the page the visit landed on has been shown: when the first useFadeIn commits, or
 * earlier if the address has already moved on from the one the document was loaded at.
 */
let landed = false

/** True when the address (path and query) is still the one the browser loaded this document at. */
function atLoadedAddress(): boolean {
  try {
    const entry = performance.getEntriesByType('navigation')[0]
    if (!entry) return true
    const loaded = new URL(entry.name, location.href)
    return loaded.pathname === location.pathname && loaded.search === location.search
  } catch {
    return true
  }
}

/**
 * True while the app is still rendering the page the visit landed on: no useFadeIn has committed
 * yet and the address is the one the document was loaded at. False without a DOM. Exported for
 * tests.
 */
export function onLandingPage(): boolean {
  if (landed || typeof window === 'undefined') return false
  if (!atLoadedAddress()) landed = true
  return !landed
}

function sameDeps(a: DependencyList, b: DependencyList): boolean {
  return a.length === b.length && a.every((value, i) => Object.is(value, b[i]))
}

/**
 * useFadeIn's rule without React. `landingDeps` are the deps an instance first rendered with on
 * the landing page, or null when it mounted later. The returned check answers, for the deps of
 * one run, whether that run fades: not while the deps are still the landing ones, and on every run
 * once they have changed (coming back to the landing route later fades too). Exported for tests.
 */
export function fadeRule(landingDeps: DependencyList | null): (deps: DependencyList) => boolean {
  let movedOn = landingDeps === null
  return (deps) => {
    if (!movedOn && landingDeps && !sameDeps(landingDeps, deps)) movedOn = true
    return movedOn
  }
}

/**
 * The path a route fade follows (useFadeIn's deps in the app shell), given the last one: the new
 * path after a link, a navigate() or the back and forward buttons, but the last one after a
 * redirect (React Router's 'REPLACE', such as an old address sent on to its new one), so a page is
 * not faded in twice, and a visit landing on an old address shows its page at once.
 */
export function routeFadePath(last: string, pathname: string, navigationType: string): string {
  return navigationType === 'REPLACE' ? last : pathname
}

/**
 * fadeIn() for the element in `ref` when it mounts and when `deps` change (say the route).
 *
 * Only a route change fades (docs/REDESIGN.md section 4). The page a visit lands on shows as it
 * is, neither faded nor hidden while GSAP downloads, since hiding it would hold back the first
 * paint of the whole page. So a useFadeIn rendered as part of that first page skips its first run
 * (StrictMode's second run too) and fades from its first deps change on; one that mounts later
 * fades straight away. Use it once per page: on the route's root, or in the app shell with the
 * path in `deps`.
 */
export function useFadeIn(ref: RefObject<HTMLElement | null>, deps: DependencyList = []): void {
  const [fades] = useState(() => fadeRule(onLandingPage() ? deps : null))
  useIsoLayoutEffect(() => {
    landed = true
  }, [])
  // Both run in the effect (startGsap), with the deps of the render that ran it.
  useGsap(
    ref,
    (kit, scope) => {
      if (fades(deps)) fadeIn(kit, scope)
    },
    deps,
    { hideWhileLoading: (scope) => (fades(deps) ? [scope] : []) },
  )
}

// ---------------------------------------------------------------------------
// Expand and collapse
// ---------------------------------------------------------------------------

export interface ExpandOptions {
  /** 'height' for panels (default); 'width' for the header labels that collapse to initials. */
  axis?: 'height' | 'width'
  /** Seconds (default 0.5). */
  duration?: number
  /** Default power3.out. */
  ease?: string
  /** Seconds between the children fading in on open; false for none (the default for width). */
  stagger?: number | false
}

/**
 * Animates `el` open (to its auto size) or shut (to 0) and returns the tweens. An interrupted
 * animation continues from the current size, so hovering in and out quickly never jumps. On open,
 * the children fade and rise in 0.05 s apart. Closing leaves an inline size of 0 for the caller to
 * hide the element (useExpand does); the next open starts from there.
 */
export function expandSize(
  kit: GsapKit,
  el: HTMLElement,
  open: boolean,
  options: ExpandOptions & { onClosed?: () => void } = {},
): gsap.core.Tween[] {
  const core = kit.gsap
  const axis = options.axis ?? 'height'
  const duration = options.duration ?? MOTION.expand.duration
  const ease = options.ease ?? MOTION.expand.ease
  const stagger = options.stagger ?? (axis === 'height' ? MOTION.expand.stagger : false)
  const kids = stagger === false ? [] : Array.from(el.children)
  core.killTweensOf(el)
  if (kids.length) core.killTweensOf(kids)

  const current = el.getBoundingClientRect()[axis]
  // An inline size that isn't 0 means the last open or close was cut short: carry on from there.
  const resuming = el.style.getPropertyValue(axis) !== '' && current >= 1

  if (!open) {
    return [core.fromTo(el, { [axis]: current, overflow: 'hidden' }, { [axis]: 0, duration, ease, onComplete: options.onClosed })]
  }
  const tweens = [
    core.fromTo(el, { [axis]: resuming ? current : 0, overflow: 'hidden' }, { [axis]: 'auto', duration, ease, clearProps: `${axis},overflow` }),
  ]
  if (kids.length && stagger !== false) {
    const shown = { opacity: 1, y: 0, duration: MOTION.expand.childDuration, ease, stagger, clearProps: 'opacity,transform' }
    tweens.push(resuming ? core.to(kids, shown) : core.fromTo(kids, { opacity: 0, y: MOTION.expand.childY }, shown))
  }
  return tweens
}

/**
 * Open and close a panel (or a label) with expandSize. Returns whether the element should be
 * rendered: it stays true while the element animates shut, then turns false.
 *
 *   const visible = useExpand(panelRef, open)
 *   <button aria-expanded={open} ...>
 *   <div ref={panelRef} hidden={!visible}>...</div>
 *
 * The first render is never animated. With motion off, or before GSAP has loaded (the first
 * toggle starts the download), the change is instant. React must not set an inline size,
 * overflow, opacity or transform on the element or its direct children (this hook owns those).
 */
export function useExpand(ref: RefObject<HTMLElement | null>, open: boolean, options: ExpandOptions = {}): boolean {
  const allowed = useMotionAllowed()
  const [closing, setClosing] = useState(false)
  const [lastOpen, setLastOpen] = useState(open)
  if (open !== lastOpen) {
    // React's pattern for adjusting state when a prop changes: keep the element rendered while
    // it animates shut (only when it will animate).
    setLastOpen(open)
    setClosing(!open && allowed && getGsap() !== null)
  }

  const animatedTo = useRef(open) // the state the DOM was last brought to
  const tweens = useRef<gsap.core.Tween[]>([])

  useIsoLayoutEffect(() => {
    if (animatedTo.current === open) return // first render, StrictMode's second mount, or no change
    animatedTo.current = open
    for (const t of tweens.current) t.kill()
    tweens.current = []
    const el = ref.current
    const kit = getGsap()
    if (!el || !allowed || !kit) {
      // Instant change. Clear anything an earlier animation left inline.
      if (el && kit) {
        const axis = options.axis ?? 'height'
        kit.gsap.set(el, { clearProps: `${axis},overflow` })
        if (el.children.length) kit.gsap.set(el.children, { clearProps: 'opacity,transform' })
      }
      if (allowed && !kit) void loadGsap().catch(() => {})
      setClosing(false)
      return
    }
    tweens.current = expandSize(kit, el, open, { ...options, onClosed: () => setClosing(false) })
  }, [open, allowed])

  // Unmounting mid-animation: stop, so onClosed never sets state on an unmounted component.
  useIsoLayoutEffect(
    () => () => {
      for (const t of tweens.current) t.kill()
    },
    [],
  )

  return open || closing
}
