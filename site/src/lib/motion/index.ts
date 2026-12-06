/**
 * Tangent's motion kit (docs/REDESIGN.md section 4). Import from here:
 *
 *   import { useReveal, useStaggerIn, useScrollRefresh } from '../lib/motion'
 *
 * GSAP itself is only ever loaded with a dynamic import (gsap.ts), so importing this module costs
 * the entry chunk a few kilobytes of our own code and nothing from gsap.
 */
export { motionAllowed, useMotionAllowed } from './gate'
export { getGsap, loadGsap, preloadGsap, type GsapKit } from './gsap'
export { PENDING_TIMEOUT_MS, startGsap, useGsap, useIsoLayoutEffect, type GsapOptions, type GsapSetup } from './useGsap'
export {
  expandSize,
  fadeIn,
  parallax,
  reveal,
  routeFadePath,
  staggerIn,
  useExpand,
  useFadeIn,
  useParallax,
  useReveal,
  useStaggerIn,
  type ExpandOptions,
  type ParallaxOptions,
  type RevealOptions,
  type StaggerOptions,
} from './presets'
export {
  REFRESH_WAIT_MS,
  SCROLL_IDLE_MS,
  SCROLL_STUCK_MS,
  createScrollWatch,
  debounce,
  guardedScroll,
  refreshScroll,
  useScrollRefresh,
  useScrolledPast,
  watchLayout,
  type GuardedScrollOptions,
  type ScrollEvents,
  type ScrollWatch,
  type ScrollWatchOptions,
} from './scroll'
export { EASE_OUT, EASE_OUT_CSS, EASE_OUT_POINTS, MOTION, cubicBezier, parallaxRange, parseSpeed, triggerUnreachable } from './timing'
