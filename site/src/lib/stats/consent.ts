/**
 * Whether this browser may send anonymous counts (lib/stats, POST /api/stats). Nothing is sent when:
 * - the build has counting off (FEATURES.stats);
 * - the browser sends Global Privacy Control or Do Not Track;
 * - the browser is driven by automation (navigator.webdriver), unless `tangent.stats.debug` is
 *   "1" in localStorage (local end-to-end runs);
 * - the page is the admin dashboard (/admin, any letter case);
 * - the learner turned it off in Settings ("Anonymous counts").
 */
import { useSyncExternalStore } from 'react'
import { FEATURES } from '../../config'
import { safeStorage, type SafeStorage } from '../progress/storage'

/** "1" when the Settings switch is off. */
export const STATS_OFF_KEY = 'tangent.stats.off'
/** "1" counts automated browsers too and logs each batch to the console (local testing only). */
export const STATS_DEBUG_KEY = 'tangent.stats.debug'

/** The parts of `navigator` (and `window`) that carry the browser's privacy signals. */
export interface PrivacySignals {
  globalPrivacyControl?: boolean
  doNotTrack?: string | null
  msDoNotTrack?: string | null
  webdriver?: boolean
}

function currentNavigator(): PrivacySignals | undefined {
  return typeof navigator === 'undefined' ? undefined : (navigator as PrivacySignals)
}

function windowDnt(): string | null | undefined {
  return typeof window === 'undefined' ? undefined : (window as { doNotTrack?: string | null }).doNotTrack
}

/** True when the signals ask sites not to track: Global Privacy Control or Do Not Track. */
export function asksNotToTrack(nav: PrivacySignals | undefined, winDnt: string | null | undefined): boolean {
  if (nav?.globalPrivacyControl === true) return true
  const dnt = nav?.doNotTrack ?? winDnt ?? nav?.msDoNotTrack
  return dnt === '1' || dnt === 'yes'
}

/** True when this browser asks sites not to track it (Settings shows why the switch is off). */
export function browserAsksNotToTrack(): boolean {
  return asksNotToTrack(currentNavigator(), windowDnt())
}

export interface ConsentEnv {
  /** FEATURES.stats */
  enabled: boolean
  navigator: PrivacySignals | undefined
  /** window.doNotTrack (older browsers) */
  windowDnt: string | null | undefined
  pathname: string
  storage: SafeStorage
}

function currentPath(): string {
  return typeof location === 'undefined' ? '' : location.pathname
}

/**
 * True for the admin dashboard's address, in any letter case and percent-encoding: the router
 * matches /ADMIN or /%61dmin to the same page (routes ignore case and match the decoded path).
 */
export function isAdminPath(pathname: string): boolean {
  let p = pathname
  try {
    p = decodeURIComponent(p)
  } catch {
    // a malformed escape: test it as it is
  }
  return /^\/admin(\/|$)/i.test(p)
}

/** True when debugging is switched on in this browser (see STATS_DEBUG_KEY). */
export function statsDebug(storage: SafeStorage = safeStorage()): boolean {
  return storage.get(STATS_DEBUG_KEY) === '1'
}

/** The Settings switch: on unless the learner turned it off. */
export function statsSwitchOn(storage: SafeStorage = safeStorage()): boolean {
  return storage.get(STATS_OFF_KEY) !== '1'
}

/** Every rule above; the defaults read the real browser. */
export function statsAllowed(env: Partial<ConsentEnv> = {}): boolean {
  if (!(env.enabled ?? FEATURES.stats)) return false
  const nav = 'navigator' in env ? env.navigator : currentNavigator()
  if (asksNotToTrack(nav, 'windowDnt' in env ? env.windowDnt : windowDnt())) return false
  const storage = env.storage ?? safeStorage()
  if (nav?.webdriver === true && !statsDebug(storage)) return false
  if (isAdminPath(env.pathname ?? currentPath())) return false
  return statsSwitchOn(storage)
}

const listeners = new Set<() => void>()

/** Turns counting on or off for this browser (Settings). Off sends nothing from then on. */
export function setStatsSwitch(on: boolean, storage: SafeStorage = safeStorage()): void {
  if (on) storage.remove(STATS_OFF_KEY)
  else storage.set(STATS_OFF_KEY, '1')
  for (const l of [...listeners]) l()
}

/** Called after the switch changes in this tab. */
export function onStatsSwitch(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function subscribe(listener: () => void): () => void {
  const off = onStatsSwitch(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STATS_OFF_KEY) listener()
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    off()
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

/** The Settings switch, kept in step with other tabs. */
export function useStatsSwitch(): boolean {
  return useSyncExternalStore(subscribe, () => statsSwitchOn(), () => true)
}
