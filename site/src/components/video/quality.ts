import { useSyncExternalStore } from 'react'
import type { LessonVideo } from '../../content/types'

/** `hd` = the main 1080p file (`video.src`), `sd` = the lighter 720p file (`video.srcSd`). */
export type Quality = 'hd' | 'sd'
export type QualityPref = 'auto' | Quality

export const QUALITY_LABEL: Record<Quality, string> = { hd: '1080p', sd: '720p' }

/** Viewports narrower than this get the 720p file on Auto. */
export const SD_BELOW_VIEWPORT_PX = 900

const SLOW_CONNECTIONS = new Set(['slow-2g', '2g', '3g'])

export interface PlaybackEnv {
  viewportWidth: number
  /** navigator.connection.saveData (Chrome/Android "Lite mode", data saver) */
  saveData: boolean
  /** navigator.connection.effectiveType: 'slow-2g' | '2g' | '3g' | '4g', or null where unsupported */
  effectiveType: string | null
}

/** What Auto plays: 720p on narrow viewports, data saver or slow (2g/3g) connections, else 1080p. */
export function autoQuality(env: PlaybackEnv): Quality {
  if (env.saveData) return 'sd'
  if (env.effectiveType !== null && SLOW_CONNECTIONS.has(env.effectiveType)) return 'sd'
  if (env.viewportWidth > 0 && env.viewportWidth < SD_BELOW_VIEWPORT_PX) return 'sd'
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

export function readPlaybackEnv(): PlaybackEnv {
  const conn = connection()
  return {
    viewportWidth: typeof window === 'undefined' ? 0 : window.innerWidth,
    saveData: conn?.saveData === true,
    effectiveType: typeof conn?.effectiveType === 'string' ? conn.effectiveType : null,
  }
}

function subscribeEnv(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const conn = connection()
  window.addEventListener('resize', onChange)
  conn?.addEventListener?.('change', onChange)
  return () => {
    window.removeEventListener('resize', onChange)
    conn?.removeEventListener?.('change', onChange)
  }
}

const getAuto = () => autoQuality(readPlaybackEnv())

/** Live Auto choice; re-evaluated on resize and connection changes (re-renders only when it flips). */
export function useAutoQuality(): Quality {
  return useSyncExternalStore(subscribeEnv, getAuto, () => 'hd')
}
