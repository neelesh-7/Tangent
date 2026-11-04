import { preloadEngine } from '../../engine/api'
import { loadMathLive } from '../math/mathlive'

/**
 * Warms the answer checker and MathLive while the learner reads an intro, so
 * the first question's input and first Check are instant. Runs when the
 * browser is idle. Returns a cleanup that cancels a pending warm-up.
 */
export function warmUp(): () => void {
  const run = () => {
    try {
      preloadEngine()
    } catch {
      // the first check will simply be a little slower
    }
    loadMathLive().catch(() => {
      // MathInput falls back to a plain text box
    })
  }
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 1500 })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(run, 200)
  return () => window.clearTimeout(id)
}
