/**
 * This tab's upload session (uploadSession.ts) wired to the real admin API and localStorage,
 * and the hooks the screens read it with. It lives for the life of the page, so moving between
 * New lesson, Jobs and a job's page never stops an upload.
 */
import { useSyncExternalStore } from 'react'
import { readStorage, writeStorage } from '../components/ui/storage'
import { addSignOutGuard } from '../lib/signOutGuard'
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

/**
 * Before signing out: while an upload runs, asks first and pauses it (it continues once signed in
 * again). False: the admin chose to stay signed in. The dashboard's own sign-outs call it; the
 * site's call it through the guard registered below, so each sign-out asks once.
 */
export function readyToSignOut(): boolean {
  if (!busyNow()) return true
  if (!window.confirm('Sign out? The upload pauses until you sign in again and continue it.')) return false
  currentUpload.pause()
  return true
}

// the upload outlives the dashboard (View site): the site's sign-out controls ask through this
addSignOutGuard(readyToSignOut)

let leaveWarningOn = false

/**
 * From the first call on, the browser asks before closing or reloading the tab while an upload
 * runs. It lasts for the life of the tab, not of a page: on the site the upload carries on while
 * other pages of the site are shown, and closing the tab would still pause it. Idempotent.
 */
export function keepLeaveWarning(): void {
  if (leaveWarningOn || typeof window === 'undefined') return
  leaveWarningOn = true
  let listening = false
  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    e.preventDefault()
    e.returnValue = ''
  }
  const follow = () => {
    const busy = busyNow()
    if (busy === listening) return
    listening = busy
    if (busy) window.addEventListener('beforeunload', onBeforeUnload)
    else window.removeEventListener('beforeunload', onBeforeUnload)
  }
  currentUpload.subscribe(follow)
  follow()
}
