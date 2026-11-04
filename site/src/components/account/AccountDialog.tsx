import { useId } from 'react'
import { CloseIcon } from '../progress/icons'
import { AccountForm, type AccountMode } from './AccountForm'
import { ACCOUNT_PITCH, successMessage } from './copy'
import { Modal } from './Modal'
import { showToast } from './toast'

export interface AccountDialogProps {
  open: boolean
  onClose: () => void
  initialMode?: AccountMode
  /** after success; the dialog has already shown a confirmation toast */
  onSuccess?: (mode: AccountMode, username: string) => void
  /** focus target on close if the opener no longer exists */
  finalFocus?: () => HTMLElement | null | undefined
}

/** Modal with "Create account" / "Sign in" tabs. */
export function AccountDialog({ open, onClose, initialMode = 'signup', onSuccess, finalFocus }: AccountDialogProps) {
  const titleId = useId()
  const descId = useId()
  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} describedBy={descId} finalFocus={finalFocus}>
      <div className="mb-5 flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-2xl font-semibold text-ink">
            Save your progress
          </h2>
          <p id={descId} className="mt-1.5 text-sm text-muted">
            {ACCOUNT_PITCH}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink"
        >
          <CloseIcon />
        </button>
      </div>
      <AccountForm
        initialMode={initialMode}
        autoFocus
        onSuccess={(mode, username) => {
          showToast(successMessage(mode, username))
          onClose()
          onSuccess?.(mode, username)
        }}
      />
    </Modal>
  )
}
