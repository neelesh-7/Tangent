/**
 * What Settings > Your data > "Reset progress" does (DataControls.tsx).
 *
 * Signed out, it deletes this device's progress. Signed in, it signs out first too, so the account
 * keeps its copy and doesn't fill this device again; and before that comes one last upload (sync.ts
 * uploadBeforeSignOut, a few seconds at most), as for the site's Sign out buttons
 * (components/account/useSignOutFlow.ts). When the upload reached the account, the reset goes ahead.
 * When it didn't (offline, a server error, no answer in time), nothing is signed out or deleted yet:
 * a second question says that what hasn't reached the account would be lost. Cancel keeps it here,
 * still signed in, and the sync engine keeps trying; "Reset anyway" goes ahead. Nothing is deleted
 * either when the session ended while the confirm was open or the upload ran (another tab signed
 * out, or the server ended it): the account may not have what the confirm said it would, so the
 * student is told, and the next press gets the signed-out confirm.
 */
import { useState } from 'react'
import { restartFirstVisit } from '../../lib/progress/preferences'
import { resetProgress } from '../../lib/progress/store'
import { getAccountSnapshot, signOut, uploadBeforeSignOut, type FinalUpload } from '../../lib/progress/sync'
import { canSignOut } from '../../lib/signOutGuard'
import { LONG_TOAST_MS, showToast } from '../account/toast'

export const RESET_DONE_MESSAGE = 'Progress on this device was reset.'

/** The question after a final upload that didn't reach the account. */
export const UNSYNCED_RESET_WARNING = 'Some of your progress hasn’t reached your account yet. If you reset now, you’ll lose it.'
export const UNSYNCED_RESET_ADVICE = 'To keep it, cancel and try again once it has synced, or download your progress first.'

/** The session ended before the reset could sign out: nothing was deleted. */
export const RESET_STOPPED_MESSAGE = 'You were signed out, so nothing was reset. Your progress is still on this device.'

/**
 * Which dialog is open: none, the confirm ("Reset progress on this device?"), or the question after
 * a final upload that didn't reach the account ("Reset progress now?").
 */
export type ResetDialog = 'none' | 'confirm' | 'unsynced'

export interface ResetState {
  dialog: ResetDialog
  /** the upload or the reset runs: the open dialog waits, its button reads "Resetting…" */
  busy: boolean
  /** who was signed in when the confirm opened (its text names them), or null */
  account: string | null
}

export const RESET_IDLE: ResetState = { dialog: 'none', busy: false, account: null }

export interface ResetDeps {
  /** the username signed in now, or null */
  account: () => string | null
  /** the final upload before the sign-out */
  upload: () => Promise<FinalUpload>
  /** the sign-out guards: false stays signed in, and nothing is deleted */
  canSignOut: () => boolean
  signOut: () => Promise<void>
  /** deletes this device's progress and says so */
  wipe: () => void
  /** says nothing was reset because the session ended */
  stopped: () => void
}

/** The site's own steps. */
export const RESET_DEPS: ResetDeps = {
  account: () => getAccountSnapshot().account?.username ?? null,
  upload: uploadBeforeSignOut,
  // an admin upload still running in this tab asks first and pauses (lib/signOutGuard.ts)
  canSignOut,
  signOut,
  wipe() {
    resetProgress()
    // the Days active calendar starts again today (it began at this browser's first visit)
    restartFirstVisit()
    showToast(RESET_DONE_MESSAGE, 'info')
  },
  stopped: () => showToast(RESET_STOPPED_MESSAGE, 'info', LONG_TOAST_MS),
}

export interface ResetFlow {
  state(): ResetState
  /** the panel's "Reset progress" button: opens the confirm */
  open(): void
  /** the confirm's "Reset progress" */
  confirm(): Promise<void>
  /** the question's "Reset anyway" */
  resetAnyway(): Promise<void>
  /** Cancel (or Escape) in either dialog; ignored while it works */
  cancel(): void
}

/** The flow without React (useResetFlow wraps it). */
export function createResetFlow(deps: ResetDeps, onChange: (state: ResetState) => void): ResetFlow {
  let state = RESET_IDLE
  const set = (next: ResetState) => {
    state = next
    onChange(next)
  }
  const close = () => set(RESET_IDLE)

  /** The reset itself, from the dialog that is open: the sign-out first when someone is signed in. */
  async function resetNow(signedIn: boolean) {
    if (!state.busy) set({ ...state, busy: true })
    try {
      if (signedIn) {
        if (!deps.canSignOut()) return
        await deps.signOut()
      }
      deps.wipe()
    } finally {
      close()
    }
  }

  /** The session isn't the one the confirm spoke of any more: nothing is deleted. */
  function stop() {
    close()
    deps.stopped()
  }

  return {
    state: () => state,
    open() {
      if (state.dialog === 'none') set({ dialog: 'confirm', busy: false, account: deps.account() })
    },
    async confirm() {
      if (state.dialog !== 'confirm' || state.busy) return
      const { account } = state
      // signed out when it opened: the confirm said this can't be undone
      if (account === null) return resetNow(false)
      if (deps.account() !== account) return stop()
      set({ ...state, busy: true })
      let found: FinalUpload
      try {
        found = await deps.upload()
      } catch {
        // uploadBeforeSignOut never throws; an upload that does reached nothing
        found = 'unsynced'
      }
      if (found === 'signed-out' || deps.account() !== account) return stop()
      if (found === 'synced') return resetNow(true)
      set({ dialog: 'unsynced', busy: false, account })
    },
    async resetAnyway() {
      if (state.dialog !== 'unsynced' || state.busy) return
      const now = deps.account()
      // signed out meanwhile: nobody to sign out, and the question said what didn't sync is lost
      if (now === null) return resetNow(false)
      if (now !== state.account) return stop()
      return resetNow(true)
    },
    cancel() {
      if (state.dialog !== 'none' && !state.busy) close()
    },
  }
}

export interface ResetFlowState extends ResetState {
  open: () => void
  confirm: () => void
  resetAnyway: () => void
  cancel: () => void
}

/** createResetFlow for a component (the site's own steps unless given others). */
export function useResetFlow(deps: ResetDeps = RESET_DEPS): ResetFlowState {
  const [state, setState] = useState<ResetState>(RESET_IDLE)
  const [flow] = useState(() => createResetFlow(deps, setState))
  return {
    ...state,
    open: flow.open,
    confirm: () => void flow.confirm(),
    resetAnyway: () => void flow.resetAnyway(),
    cancel: flow.cancel,
  }
}
