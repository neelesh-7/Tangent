/**
 * This tab's upload session (uploadSession.ts) wired to the real admin API and localStorage,
 * and the hooks the screens read it with. It lives for the life of the page, so moving between
 * New lesson, Jobs and a job's page never stops an upload.
 */
import { useSyncExternalStore } from 'react'
import { readStorage, writeStorage } from '../components/ui/storage'
import { adminApi, putChunk } from './adminApi'
import { createUploadSession, isBusyPhase, type UploadSnapshot } from './uploadSession'
import { PENDING_KEY, parsePending, serializePending, sleep } from './upload'

export const currentUpload = createUploadSession({
  createUpload: (input) => adminApi.createUpload(input),
  uploadState: (id) => adminApi.uploadState(id),
  completeUpload: (id) => adminApi.completeUpload(id),
  cancelUpload: (id) => adminApi.cancelUpload(id),
  putChunk,
  sleep,
  loadPending: () => parsePending(readStorage(PENDING_KEY)),
  savePending: (p) => writeStorage(PENDING_KEY, p ? serializePending(p) : null),
  now: () => performance.now(),
})

// The same snapshot serves a server render too (the pages' render tests use react-dom/server).

/** The whole snapshot: re-renders on every progress event, so only small components should use it. */
export function useCurrentUpload(): UploadSnapshot {
  return useSyncExternalStore(currentUpload.subscribe, currentUpload.getSnapshot, currentUpload.getSnapshot)
}

const busyNow = () => isBusyPhase(currentUpload.getSnapshot().phase)

/** True while an upload is starting, sending chunks or being checked (re-renders only when that flips). */
export function useUploadBusy(): boolean {
  return useSyncExternalStore(currentUpload.subscribe, busyNow, busyNow)
}
