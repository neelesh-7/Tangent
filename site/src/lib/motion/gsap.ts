/**
 * Loads GSAP on demand. gsap, ScrollTrigger and SplitText (all from the pinned gsap@3.15.1 package)
 * arrive through dynamic import() only, so none of it lands in the entry chunk, and nothing
 * downloads it while motion is reduced. Every import of 'gsap' in src/lib/motion is either this
 * dynamic one or `import type` (motion.test.ts checks that).
 *
 * The first call starts the download, registers the plugins and the house ease once, and caches
 * the promise; later calls share it. After it resolves, getGsap() hands the same kit back
 * synchronously, which lets useGsap animate before the first paint instead of one frame late.
 * preloadGsap() starts it at startup, so it rarely has to wait.
 */
import type { gsap as GsapCore } from 'gsap'
import type { ScrollTrigger as ScrollTriggerClass } from 'gsap/ScrollTrigger'
import type { SplitText as SplitTextClass } from 'gsap/SplitText'
import { motionAllowed } from './gate'
import { EASE_OUT, EASE_OUT_POINTS, cubicBezier } from './timing'

export interface GsapKit {
  gsap: typeof GsapCore
  ScrollTrigger: typeof ScrollTriggerClass
  SplitText: typeof SplitTextClass
}

let pending: Promise<GsapKit> | null = null
let ready: GsapKit | null = null

export function loadGsap(): Promise<GsapKit> {
  if (!pending) {
    pending = Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('gsap/SplitText')]).then(
      ([core, st, split]) => {
        const kit: GsapKit = { gsap: core.gsap, ScrollTrigger: st.ScrollTrigger, SplitText: split.SplitText }
        kit.gsap.registerPlugin(kit.ScrollTrigger, kit.SplitText)
        kit.gsap.registerEase(EASE_OUT, cubicBezier(...EASE_OUT_POINTS))
        // Phones hide and show the address bar as you scroll, which resizes the viewport; without
        // this every such resize would re-measure every trigger.
        kit.ScrollTrigger.config({ ignoreMobileResize: true })
        ready = kit
        return kit
      },
    )
    // A failed chunk download (offline, a new deploy) must not stick: let the next caller retry.
    pending.catch(() => {
      pending = null
    })
  }
  return pending
}

/** The loaded kit, or null while it is still downloading (or nothing asked for it yet). */
export function getGsap(): GsapKit | null {
  return ready
}

/**
 * Starts the download straight away. Call it once at startup (main.tsx or the app shell, before
 * the first route renders) so GSAP downloads alongside the first route's chunk instead of after it;
 * then the first animated page usually finds it loaded and hides nothing while it waits. It is
 * still the dynamic import above, so the entry chunk stays free of gsap. Does nothing when motion
 * is reduced.
 */
export function preloadGsap(): void {
  if (!motionAllowed()) return
  void loadGsap().catch(() => {})
}
