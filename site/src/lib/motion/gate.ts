/**
 * The motion gate. GSAP tweens and ScrollTrigger are JavaScript, so the CSS kill switches in
 * index.css (the OS media query and `:root[data-reduce-motion]`) never reach them: every animation
 * in src/lib/motion checks this gate first and, when motion is off, leaves content in its final
 * state. Both sources are combined by the existing helpers in components/ui/useMediaQuery.ts:
 *   - the OS setting `prefers-reduced-motion: reduce`
 *   - the Settings switch "Always reduce motion" (lib/progress/preferences.ts)
 */
import { prefersReducedMotion, usePrefersReducedMotion } from '../../components/ui/useMediaQuery'

/** True when the browser has a DOM to animate. */
function hasDom(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

/**
 * Non-hook check, for event handlers and code outside React. False without a DOM (tests, node
 * scripts), when the OS asks for reduced motion, or when Settings says "Always reduce".
 */
export function motionAllowed(): boolean {
  return hasDom() && !prefersReducedMotion()
}

/**
 * Reactive version: re-renders when either the OS setting or the Settings switch changes, so a
 * component (and useGsap) can drop its animations the moment the learner turns motion off.
 */
export function useMotionAllowed(): boolean {
  return !usePrefersReducedMotion()
}
