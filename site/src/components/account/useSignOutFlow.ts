/**
 * What the site's Sign out buttons do (the account menu, the account page, Settings). First one last
 * upload of this device's progress (sync.ts uploadBeforeSignOut, a few seconds at most). When it
 * reached the account, the sign-out goes ahead. When it didn't (offline, a server error, no answer in
 * time), nothing is signed out yet and the student is asked first (SignOutConfirm), because the page
 * has promised those changes will sync when the connection is back. "Sign out anyway" keeps them on
 * this device, where the next sign-in merges them into the account; "Stay signed in" changes nothing,
 * and the sync engine keeps trying.
 */
import { useState } from 'react'
import { uploadBeforeSignOut, type FinalUpload } from '../../lib/progress/sync'

/**
 * - 'uploading': the final upload runs (the button reads "Signing out…");
 * - 'asking': it didn't reach the account, and the question is open;
 * - 'signing-out': the sign-out runs (after an upload that reached the account, or "Sign out anyway").
 */
export type SignOutStep = 'idle' | 'uploading' | 'asking' | 'signing-out'

/**
 * The button's own sign-out: canSignOut (lib/signOutGuard.ts), signOut, the toast and where focus
 * goes. It runs after the final upload, or after "Sign out anyway", so a guard's "signing out" step
 * (the admin upload pauses) never runs for someone who chooses to stay signed in.
 */
export type FinishSignOut = () => Promise<void>

export interface SignOutFlowOptions {
  onStep: (step: SignOutStep) => void
  /** the final upload (tests pass their own) */
  upload?: () => Promise<FinalUpload>
}

export interface SignOutFlow {
  step(): SignOutStep
  /** the Sign out button; ignored unless idle, so two quick presses start one sign-out */
  begin(finish: FinishSignOut): Promise<void>
  /** "Sign out anyway" */
  confirm(finish: FinishSignOut): Promise<void>
  /** "Stay signed in" (or Escape) */
  cancel(): void
}

/** The flow without React (useSignOutFlow wraps it). */
export function createSignOutFlow({ onStep, upload = uploadBeforeSignOut }: SignOutFlowOptions): SignOutFlow {
  let step: SignOutStep = 'idle'
  const go = (next: SignOutStep) => {
    step = next
    onStep(next)
  }
  async function signOutNow(finish: FinishSignOut) {
    go('signing-out')
    try {
      await finish()
    } finally {
      go('idle')
    }
  }
  return {
    step: () => step,
    async begin(finish) {
      if (step !== 'idle') return
      go('uploading')
      let found: FinalUpload
      try {
        found = await upload()
      } catch {
        // uploadBeforeSignOut never throws; an upload that does reached nothing
        found = 'unsynced'
      }
      if (found === 'unsynced') go('asking')
      else await signOutNow(finish)
    },
    async confirm(finish) {
      if (step === 'asking') await signOutNow(finish)
    },
    cancel() {
      if (step === 'asking') go('idle')
    },
  }
}

export interface SignOutFlowState {
  step: SignOutStep
  /** the upload or the sign-out runs: the Sign out button reads "Signing out…" and ignores presses */
  busy: boolean
  /** the question is open */
  question: boolean
  begin: () => void
  confirm: () => void
  cancel: () => void
}

/** createSignOutFlow for a component: each press runs the `finish` of the render it was made in. */
export function useSignOutFlow(finish: FinishSignOut): SignOutFlowState {
  const [step, setStep] = useState<SignOutStep>('idle')
  const [flow] = useState(() => createSignOutFlow({ onStep: setStep }))
  return {
    step,
    busy: step === 'uploading' || step === 'signing-out',
    question: step === 'asking',
    begin: () => void flow.begin(finish),
    confirm: () => void flow.confirm(finish),
    cancel: flow.cancel,
  }
}
