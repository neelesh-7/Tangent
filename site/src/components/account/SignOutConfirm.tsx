// The question a Sign out asks when its final upload didn't reach the account (useSignOutFlow.ts),
// for the account menu, the account page and Settings alike.
import { ConfirmDialog } from '../progress/ConfirmDialog'
import { UNSYNCED_SIGN_OUT_WARNING } from './copy'
import type { SignOutFlowState } from './useSignOutFlow'

/**
 * The site's confirm dialog: focus starts on "Stay signed in", the choice that keeps the page's
 * promise that changes sync when the connection is back. Either answer closes it, and focus goes
 * back to the Sign out button that opened it (it stays focusable while it works, aria-disabled).
 */
export function SignOutConfirm({ flow }: { flow: Pick<SignOutFlowState, 'question' | 'confirm' | 'cancel'> }) {
  return (
    <ConfirmDialog
      open={flow.question}
      title="Sign out now?"
      confirmLabel="Sign out anyway"
      cancelLabel="Stay signed in"
      tone="primary"
      onConfirm={flow.confirm}
      onCancel={flow.cancel}
    >
      <p>{UNSYNCED_SIGN_OUT_WARNING}</p>
    </ConfirmDialog>
  )
}
