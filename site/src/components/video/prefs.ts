import { STORAGE_KEYS } from '../../config'
import { readStorage, writeStorage } from '../ui/storage'
import type { QualityPref } from './quality'

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2] as const
export type PlaybackRate = (typeof PLAYBACK_RATES)[number]

export function isPlaybackRate(n: number): n is PlaybackRate {
  return (PLAYBACK_RATES as readonly number[]).includes(n)
}

export function loadRate(): PlaybackRate {
  const n = Number(readStorage(STORAGE_KEYS.videoRate))
  return isPlaybackRate(n) ? n : 1
}

export function saveRate(rate: PlaybackRate): void {
  writeStorage(STORAGE_KEYS.videoRate, rate === 1 ? null : String(rate))
}

export function loadCaptions(): boolean {
  return readStorage(STORAGE_KEYS.videoCaptions) === 'on'
}

export function saveCaptions(on: boolean): void {
  writeStorage(STORAGE_KEYS.videoCaptions, on ? 'on' : null)
}

/** Kept as a named export for existing imports; the key lives in config.ts STORAGE_KEYS. */
export const QUALITY_STORAGE_KEY = STORAGE_KEYS.videoQuality

/** 'auto' unless the learner picked 1080p ('hd') or 720p ('sd') in the player settings. */
export function loadQuality(): QualityPref {
  const raw = readStorage(QUALITY_STORAGE_KEY)
  return raw === 'hd' || raw === 'sd' ? raw : 'auto'
}

export function saveQuality(pref: QualityPref): void {
  writeStorage(QUALITY_STORAGE_KEY, pref === 'auto' ? null : pref)
}

export function loadVolume(): number {
  const raw = readStorage(STORAGE_KEYS.videoVolume)
  const n = raw === null ? NaN : Number(raw)
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1
}

export function saveVolume(v: number): void {
  writeStorage(STORAGE_KEYS.videoVolume, v >= 0.999 ? null : v.toFixed(2))
}

/** True while a mute made with the Mute button or the m key holds (the slider saves its mute as level 0). */
export function loadMuted(): boolean {
  return readStorage(STORAGE_KEYS.videoMuted) === 'on'
}

export function saveMuted(muted: boolean): void {
  writeStorage(STORAGE_KEYS.videoMuted, muted ? 'on' : null)
}

/**
 * Gives a media element the saved level and the saved mute. A new element starts at full volume
 * with sound, so the player calls this before anything reads them back. A level of 0 is how the
 * slider saves a mute (it mutes at 0), so 0 mutes too; it never unmutes.
 */
export function applyVolume(media: Pick<HTMLMediaElement, 'volume' | 'muted'>, volume: number, muted = false): void {
  media.volume = volume
  if (muted || volume === 0) media.muted = true
}
