import type { MathfieldElement } from 'mathlive'
import { CALCULUS_KEYBOARD } from './keyboard'

/**
 * Lazy MathLive loader. The library (~800 kB) is only fetched the first time a
 * math input mounts, then configured once for the whole app.
 */
export type MathfieldCtor = typeof MathfieldElement

let loading: Promise<MathfieldCtor> | null = null
let loaded: MathfieldCtor | null = null
const loadListeners = new Set<() => void>()

/** Directory (under /public) that holds MathLive's KaTeX fonts. */
export const MATHLIVE_FONTS_DIR = '/mathlive/fonts'

export function getLoadedMathLive(): MathfieldCtor | null {
  return loaded
}

/** Calls `listener` once MathLive has loaded (immediately if it already has). */
export function onMathLiveLoaded(listener: () => void): () => void {
  if (loaded) {
    listener()
    return () => {}
  }
  loadListeners.add(listener)
  return () => {
    loadListeners.delete(listener)
  }
}

export function loadMathLive(): Promise<MathfieldCtor> {
  if (loaded) return Promise.resolve(loaded)
  if (!loading) {
    loading = import('mathlive')
      .then((mod) => {
        const ctor = mod.MathfieldElement
        ctor.fontsDirectory = MATHLIVE_FONTS_DIR
        ctor.soundsDirectory = null
        ctor.keypressSound = null
        ctor.plonkSound = null
        ctor.keypressVibration = false
        ctor.decimalSeparator = '.'
        configureKeyboard()
        loaded = ctor
        for (const listener of loadListeners) listener()
        loadListeners.clear()
        return ctor
      })
      .catch((err: unknown) => {
        loading = null // allow a retry (e.g. flaky network on a chunk load)
        throw err
      })
  }
  return loading
}

function configureKeyboard() {
  const kbd = typeof window !== 'undefined' ? window.mathVirtualKeyboard : undefined
  if (!kbd) return
  kbd.layouts = [CALCULUS_KEYBOARD, 'alphabetic']
  kbd.editToolbar = 'none'
}

/** True on phones/tablets, where MathLive shows its on-screen keyboard. */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(pointer: coarse)').matches ?? false
}
