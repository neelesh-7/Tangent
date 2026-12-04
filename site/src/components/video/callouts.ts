import type { VideoCallout } from '../../content/types'

/** A callout with a stable key, ready to render. */
export interface PreparedCallout extends VideoCallout {
  /** stable across renders: kind + start time + position in the source list */
  key: string
}

/** Shown when an author forgets `until` (or sets it before `t`). */
export const DEFAULT_CALLOUT_SEC = 6

export const CALLOUT_LABEL: Record<VideoCallout['kind'], string> = {
  correction: 'Correction',
  'key-step': 'Key step',
  title: 'Title',
}

/**
 * Valid callouts sorted by start time, each with a stable key. Drops entries
 * without text or a usable start; an `until` at or before `t` falls back to
 * `t + DEFAULT_CALLOUT_SEC` so a typo still shows something sensible.
 */
export function prepareCallouts(callouts: readonly VideoCallout[] | undefined): PreparedCallout[] {
  if (!callouts) return []
  return callouts
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => typeof c.text === 'string' && c.text.trim() !== '' && Number.isFinite(c.t) && c.t >= 0)
    .map(({ c, i }) => ({
      ...c,
      until: Number.isFinite(c.until) && c.until > c.t ? c.until : c.t + DEFAULT_CALLOUT_SEC,
      key: `${c.kind}@${c.t}#${i}`,
    }))
    .sort((a, b) => a.t - b.t || a.until - b.until)
}

/** Callouts on screen at `time`: `t <= time < until`. */
export function activeCallouts<T extends VideoCallout>(callouts: readonly T[], time: number): T[] {
  return callouts.filter((c) => c.t <= time && time < c.until)
}

/** Order-independent identity of a set of callouts, for cheap "did anything change?" checks. */
export function calloutSetKey(callouts: readonly { key: string }[]): string {
  return callouts
    .map((c) => c.key)
    .sort()
    .join('|')
}

/** True when two boxes share any height (top and bottom in the same coordinates); an empty box shares none (the overlay's caption and the paused Play). */
export function overlapsVertically(a: { top: number; bottom: number }, b: { top: number; bottom: number }): boolean {
  return a.bottom > a.top && b.bottom > b.top && a.top < b.bottom && b.top < a.bottom
}
