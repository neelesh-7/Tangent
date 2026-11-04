import { useSyncExternalStore } from 'react'
import { STORAGE_KEYS } from '../../config'
import { readStorage, writeStorage } from '../ui/storage'

/** "system" follows the OS; light/dark force a theme via <html data-theme>. */
export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const listeners = new Set<() => void>()
const DARK_QUERY = '(prefers-color-scheme: dark)'

function parse(value: string | null): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function getThemePreference(): ThemePreference {
  return parse(readStorage(STORAGE_KEYS.theme))
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(DARK_QUERY).matches
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return pref
}

/** Keeps the mobile browser chrome colour in step with a forced theme. */
function syncThemeColorMeta(pref: ThemePreference) {
  const existing = document.querySelector<HTMLMetaElement>('meta[name="theme-color"][data-forced]')
  if (pref === 'system') {
    existing?.remove()
    return
  }
  const canvas = getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim()
  if (!canvas) return
  const meta = existing ?? document.createElement('meta')
  meta.name = 'theme-color'
  meta.setAttribute('data-forced', '')
  meta.content = canvas
  if (!existing) document.head.prepend(meta)
}

/** Applies a preference to <html>. Safe to call before React renders. */
export function applyTheme(pref: ThemePreference = getThemePreference()) {
  const root = document.documentElement
  if (pref === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', pref)
  syncThemeColorMeta(pref)
}

export function setThemePreference(pref: ThemePreference) {
  writeStorage(STORAGE_KEYS.theme, pref === 'system' ? null : pref)
  applyTheme(pref)
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const mql = window.matchMedia?.(DARK_QUERY)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEYS.theme) {
      applyTheme(parse(e.newValue))
      listener()
    }
  }
  mql?.addEventListener('change', listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    mql?.removeEventListener('change', listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** Current preference + setter. Syncs across tabs. */
export function useThemePreference(): [ThemePreference, (pref: ThemePreference) => void] {
  const pref = useSyncExternalStore(subscribe, getThemePreference, () => 'system' as const)
  return [pref, setThemePreference]
}

/** The theme actually on screen right now. */
export function useResolvedTheme(): ResolvedTheme {
  return useSyncExternalStore(
    subscribe,
    () => resolveTheme(getThemePreference()),
    () => 'light' as const,
  )
}
