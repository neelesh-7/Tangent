import { useCallback, useSyncExternalStore } from 'react'

/**
 * The lesson video's playback position, shared with the transcript, the
 * chapter list and the notes without re-rendering the whole lesson page on
 * every update: components subscribe through `usePlaybackSelector`, which
 * only re-renders them when the value they derive (a row index, a chapter
 * index, a boolean) changes.
 */
export interface PlaybackTime {
  /** seconds; -1 until the player has reported a position */
  get(): number
  set(sec: number): void
  subscribe(listener: () => void): () => void
}

export function createPlaybackTime(): PlaybackTime {
  let time = -1
  const listeners = new Set<() => void>()
  return {
    get: () => time,
    set: (sec: number) => {
      if (!Number.isFinite(sec) || sec === time) return
      time = sec
      listeners.forEach((l) => l())
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

const noop = () => () => {}

/**
 * A value derived from the playback time. `select` must return a primitive
 * (or otherwise stable) value so unchanged results don't re-render.
 */
export function usePlaybackSelector<T>(store: PlaybackTime | null | undefined, select: (sec: number) => T): T {
  const subscribe = store ? store.subscribe : noop
  const get = useCallback(() => select(store ? store.get() : -1), [store, select])
  return useSyncExternalStore(subscribe, get, get)
}
