import { useSyncExternalStore } from 'react'
import { getLoadedMathLive, onMathLiveLoaded } from './mathlive'

/**
 * Height (px) currently covered by MathLive's on-screen keyboard, so sticky
 * bottom bars can sit above it. 0 when hidden or before MathLive has loaded.
 */
function subscribe(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  let detach: (() => void) | undefined
  const stopWaiting = onMathLiveLoaded(() => {
    const kbd = window.mathVirtualKeyboard
    if (!kbd) return
    kbd.addEventListener('geometrychange', onChange)
    kbd.addEventListener('virtual-keyboard-toggle', onChange)
    detach = () => {
      kbd.removeEventListener('geometrychange', onChange)
      kbd.removeEventListener('virtual-keyboard-toggle', onChange)
    }
    onChange()
  })
  return () => {
    stopWaiting()
    detach?.()
  }
}

function getSnapshot(): number {
  if (!getLoadedMathLive()) return 0
  const kbd = window.mathVirtualKeyboard
  if (!kbd?.visible) return 0
  return Math.round(kbd.boundingRect.height)
}

export function useVirtualKeyboardInset(): number {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0)
}
