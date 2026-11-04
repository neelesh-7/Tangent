import { STORAGE_KEYS } from '../../config'
import { readStorage, writeStorage } from '../ui/storage'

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

export function loadVolume(): number {
  const raw = readStorage(STORAGE_KEYS.videoVolume)
  const n = raw === null ? NaN : Number(raw)
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1
}

export function saveVolume(v: number): void {
  writeStorage(STORAGE_KEYS.videoVolume, v >= 0.999 ? null : v.toFixed(2))
}
