/**
 * On-device preferences set on the Settings page that belong to the progress
 * package: reduce motion, hide the weekly streak, and which Progress tab was
 * open last, plus the day this browser first opened the site (My progress's
 * Days active calendar starts there). Theme and video defaults keep their own
 * keys (config.ts STORAGE_KEYS, read by the theme module and the video player).
 *
 * Everything here works signed out and stays on the device, except that sync
 * copies the first visit into the synced progress for a signed-in learner.
 * Storage can be unavailable (private mode): reads then fall back to the defaults.
 */
import { useSyncExternalStore } from 'react'
import { safeStorage } from './storage'

const readStorage = (key: string): string | null => safeStorage().get(key)
const writeStorage = (key: string, value: string | null): void => {
  if (value === null) safeStorage().remove(key)
  else safeStorage().set(key, value)
}

export const PREF_KEYS = {
  /** 'reduce' = always reduce motion; absent = match the device */
  motion: 'tangent.motion',
  /** '1' = don't show the weekly streak anywhere */
  streakHidden: 'tangent.streak.hidden',
  /** last Progress page tab */
  progressTab: 'tangent.progress.tab',
  /** ms epoch of the first time this browser opened the site */
  firstVisit: 'tangent.firstVisit',
} as const

/** Attribute set on <html> when motion should always be reduced (the CSS reads it). */
export const REDUCE_MOTION_ATTR = 'data-reduce-motion'

export type MotionPreference = 'system' | 'reduce'

const listeners = new Set<() => void>()
const notify = () => {
  for (const l of [...listeners]) l()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || (Object.values(PREF_KEYS) as string[]).includes(e.key)) {
      applyMotionPreference()
      listener()
    }
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('storage', onStorage)
  }
}

// ---------------------------------------------------------------------------
// Reduce motion
// ---------------------------------------------------------------------------

export function getMotionPreference(): MotionPreference {
  return readStorage(PREF_KEYS.motion) === 'reduce' ? 'reduce' : 'system'
}

/** Sets or clears `data-reduce-motion` on <html>. Safe to call before React renders (main.tsx). */
export function applyMotionPreference(pref: MotionPreference = getMotionPreference()): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (pref === 'reduce') root.setAttribute(REDUCE_MOTION_ATTR, 'true')
  else root.removeAttribute(REDUCE_MOTION_ATTR)
}

export function setMotionPreference(pref: MotionPreference): void {
  writeStorage(PREF_KEYS.motion, pref === 'reduce' ? 'reduce' : null)
  applyMotionPreference(pref)
  notify()
}

export function useMotionPreference(): MotionPreference {
  return useSyncExternalStore(subscribe, getMotionPreference, () => 'system' as const)
}

// ---------------------------------------------------------------------------
// Weekly streak visibility
// ---------------------------------------------------------------------------

export function isStreakHidden(): boolean {
  return readStorage(PREF_KEYS.streakHidden) === '1'
}

export function setStreakHidden(hidden: boolean): void {
  writeStorage(PREF_KEYS.streakHidden, hidden ? '1' : null)
  notify()
}

/** True when the learner turned the weekly streak off in Settings. */
export function useStreakHidden(): boolean {
  return useSyncExternalStore(subscribe, isStreakHidden, () => false)
}

// ---------------------------------------------------------------------------
// Remembered Progress tab
// ---------------------------------------------------------------------------

export function readPref(key: string): string | null {
  return readStorage(key)
}

export function writePref(key: string, value: string | null): void {
  writeStorage(key, value)
}

// ---------------------------------------------------------------------------
// First visit
// ---------------------------------------------------------------------------

/**
 * When this browser first opened the site (ms epoch), or null before it is noted. My progress's Days
 * active calendar starts at the earliest of this, the first visit synced with the progress
 * (ProgressState.firstVisit) and the first answer or video in the progress.
 *
 * It has its own key so it is noted on the very first page load, before there is any progress and
 * with no account. Creating an account leaves it where it is; sync then copies the earliest first
 * visit into the progress (sync.ts), so another device signed into the account starts there too.
 */
export function readFirstVisit(): number | null {
  const raw = readStorage(PREF_KEYS.firstVisit)
  const at = raw === null ? Number.NaN : Number(raw)
  return Number.isFinite(at) && at > 0 ? at : null
}

/**
 * Notes `now` as the first visit unless an earlier one is already kept, and returns the one kept.
 * Runs once on every page load (below: main.tsx imports this module before the app renders), so the
 * day counts even when nothing is watched or answered on it.
 */
export function recordFirstVisit(now: number = Date.now()): number {
  const kept = readFirstVisit()
  if (kept !== null && kept <= now) return kept
  writeStorage(PREF_KEYS.firstVisit, String(now))
  return now
}

/** "Reset all progress" in Settings deletes everything on this device: the calendar starts again today. */
export function restartFirstVisit(now: number = Date.now()): void {
  writeStorage(PREF_KEYS.firstVisit, String(now))
}

recordFirstVisit()
