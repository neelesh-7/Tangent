/**
 * PUBLIC PROGRESS API (contract). The progress builder replaces these stubs,
 * keeping every exported signature unchanged. Local-first: works with no
 * account; everything persists to localStorage under "tangent.progress.v1".
 */
import type { Attempt, ProgressState, SessionMode, SessionRecord } from './types'

const todo = (name: string): never => {
  throw new Error(`progress.${name} not implemented yet`)
}

/** Reactive snapshot (useSyncExternalStore). Re-renders on any change. */
export function useProgress(): ProgressState { return todo('useProgress') }
/** Non-reactive snapshot. */
export function getProgress(): ProgressState { return todo('getProgress') }
export function subscribe(_listener: () => void): () => void { return todo('subscribe') }

/** Called by the video player roughly every 5 s while playing, and on pause/end. */
export function recordVideoProgress(_lessonId: string, _p: { positionSec: number; durationSec: number; playedDeltaSec: number }): void { todo('recordVideoProgress') }

export function startSession(_mode: SessionMode, _lessonId: string | null, _opts?: { timeLimitSec?: number; total?: number }): SessionRecord { return todo('startSession') }
/** Records one answered problem and updates skill stats/mastery. Returns the stored attempt. */
export function recordAttempt(_a: Omit<Attempt, 'id' | 'ts'>): Attempt { return todo('recordAttempt') }
/** Closes a session; applies end-of-session mastery rules (see docs/ARCHITECTURE.md). */
export function finishSession(_sessionId: string, _opts?: { timedOut?: boolean }): SessionRecord { return todo('finishSession') }

/** Replace the whole state (used by sync after a merge). */
export function replaceProgress(_next: ProgressState): void { todo('replaceProgress') }
export function resetProgress(): void { todo('resetProgress') }
