import { useSyncExternalStore } from 'react'
import type { LessonVideo } from '../../content/types'

/** `hd` = the main 1080p file (`video.src`), `sd` = the lighter 720p file (`video.srcSd`). */
export type Quality = 'hd' | 'sd'
export type QualityPref = 'auto' | Quality

export const QUALITY_LABEL: Record<Quality, string> = { hd: '1080p', sd: '720p' }

/** Viewports narrower than this get the 720p file on Auto. */
export const SD_BELOW_VIEWPORT_PX = 900

/**
 * A viewport narrower than SD_BELOW_VIEWPORT_PX, asked of the browser as a media query: the viewport's
 * width as innerWidth gives it (the scrollbar included), and the .98 as the site's other width queries
 * have it. Reading innerWidth itself laid the page out on a phone (a mobile viewport makes the browser
 * lay out before it answers), and useAutoQuality reads it inside React's commit, so on opening a lesson
 * at 375 px the whole lesson's first layout ran there (200 to 356 ms in the checks of Dec 6). A media
 * query's answer needs no layout.
 */
export const NARROW_VIEWPORT_QUERY = `(max-width: ${SD_BELOW_VIEWPORT_PX - 0.02}px)`

const SLOW_CONNECTIONS = new Set(['slow-2g', '2g', '3g'])

export interface PlaybackEnv {
  /** the viewport is narrower than SD_BELOW_VIEWPORT_PX (NARROW_VIEWPORT_QUERY matches) */
  narrowViewport: boolean
  /** navigator.connection.saveData (Chrome/Android "Lite mode", data saver) */
  saveData: boolean
  /** navigator.connection.effectiveType: 'slow-2g' | '2g' | '3g' | '4g', or null where unsupported */
  effectiveType: string | null
}

/** What Auto plays: 720p on narrow viewports, data saver or slow (2g/3g) connections, else 1080p. */
export function autoQuality(env: PlaybackEnv): Quality {
  if (env.saveData) return 'sd'
  if (env.effectiveType !== null && SLOW_CONNECTIONS.has(env.effectiveType)) return 'sd'
  if (env.narrowViewport) return 'sd'
  return 'hd'
}

/** The quality actually played. Without a 720p file there is nothing to choose. */
export function effectiveQuality(pref: QualityPref, auto: Quality, hasSd: boolean): Quality {
  if (!hasSd) return 'hd'
  return pref === 'auto' ? auto : pref
}

export function sourceFor(video: Pick<LessonVideo, 'src' | 'srcSd'>, quality: Quality): string {
  return quality === 'sd' && video.srcSd ? video.srcSd : video.src
}

// ---- browser environment ------------------------------------------------------

interface NetworkInformationLike extends EventTarget {
  saveData?: boolean
  effectiveType?: string
}

function connection(): NetworkInformationLike | undefined {
  if (typeof navigator === 'undefined') return undefined
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection
}

/** each window's NARROW_VIEWPORT_QUERY list: made once, as React reads the Auto choice on every render */
const narrowLists = new WeakMap<Window, MediaQueryList>()

/** NARROW_VIEWPORT_QUERY's list (its `matches` is live), or undefined outside a browser */
function narrowViewportList(): MediaQueryList | undefined {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
  let list = narrowLists.get(window)
  if (!list) {
    list = window.matchMedia(NARROW_VIEWPORT_QUERY)
    narrowLists.set(window, list)
  }
  return list
}

export function readPlaybackEnv(): PlaybackEnv {
  const conn = connection()
  return {
    narrowViewport: narrowViewportList()?.matches === true,
    saveData: conn?.saveData === true,
    effectiveType: typeof conn?.effectiveType === 'string' ? conn.effectiveType : null,
  }
}

/** Calls `onChange` when the viewport crosses SD_BELOW_VIEWPORT_PX or the connection changes. */
export function subscribePlaybackEnv(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const conn = connection()
  const narrow = narrowViewportList()
  narrow?.addEventListener?.('change', onChange)
  conn?.addEventListener?.('change', onChange)
  return () => {
    narrow?.removeEventListener?.('change', onChange)
    conn?.removeEventListener?.('change', onChange)
  }
}

const getAuto = () => autoQuality(readPlaybackEnv())

/**
 * Live Auto choice; re-evaluated when the viewport crosses 900 px or the connection changes
 * (re-renders only when it flips). React reads it inside its commit too, so it reads nothing that
 * needs the layout.
 */
export function useAutoQuality(): Quality {
  return useSyncExternalStore(subscribePlaybackEnv, getAuto, () => 'hd')
}
