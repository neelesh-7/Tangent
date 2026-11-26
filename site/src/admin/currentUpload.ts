/**
 * This tab's upload session (uploadSession.ts) wired to the real admin API and localStorage,
 * and the hooks the screens read it with. It lives for the life of the page, so moving between
 * New lesson, Jobs and a job's page never stops an upload; a sign-out clears its "Uploaded" notice.
 */
import { useSyncExternalStore } from 'react'
import { readStorage, writeStorage } from '../components/ui/storage'
import { addSignOutGuard, canSignOut } from '../lib/signOutGuard'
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
 * Before signing out: runs the sign-out checks (lib/signOutGuard.ts), so while an upload runs it
 * asks first. Once every check agreed, a running upload pauses (it continues once signed in again)
 * and the "Uploaded" notice goes, so whoever signs in next in this tab never sees it. One already in
 * its final check can't pause: it is queued once the check passes, and this tab then shows only a
 * note pointing to Jobs. False: the admin chose to stay signed in, and nothing changed. The
 * dashboard's own sign-outs call it; the site's call canSignOut, which is the same thing, so each
 * sign-out asks once.
 */
export function readyToSignOut(): boolean {
  return canSignOut()
}

/** Asks before a sign-out while an upload runs. Pause can't stop the server's final check, so then it says what happens instead. */
function askBeforeSignOut(): boolean {
  const { phase } = currentUpload.getSnapshot()
  if (!isBusyPhase(phase)) return true
  return window.confirm(
    phase.kind === 'finishing'
      ? 'Sign out? The server is already checking the whole file and queues it once the check passes, so you will find it under Jobs.'
      : 'Sign out? The upload pauses until you sign in again and continue it.',
  )
}

// the upload outlives the dashboard (View site): the site's sign-out controls ask through these too
addSignOutGuard(askBeforeSignOut, () => {
  if (busyNow()) currentUpload.pause()
  currentUpload.signedOut()
})

/**
 * The site's account hint in localStorage (ACCOUNT_HINT_KEY in lib/progress/sync.ts). Not imported:
 * the API host's own build loads this file, and must not load the site's account store.
 */
const SITE_ACCOUNT_KEY = 'tangent.account'

// Another tab of the site signed out (its account hint went, or all storage was cleared): the
// "Uploaded" notice goes here too. A running upload is left alone: its next call answers 401, which
// pauses it with the sign-in message, and one whose final check passes shows only the note pointing
// to Jobs. Nothing writes that key on the API host, so not there.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e: StorageEvent) => {
    const hintGone = e.key === SITE_ACCOUNT_KEY ? e.newValue === null : e.key === null && readStorage(SITE_ACCOUNT_KEY) === null
    if (hintGone) currentUpload.signedOut()
  })
}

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
