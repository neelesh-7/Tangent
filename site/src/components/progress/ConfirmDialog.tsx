import { useId, type ReactNode } from 'react'
import { Modal } from '../account/Modal'
import { buttonClass } from './styles'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
  /** focus target on close if the button that opened it is gone */
  finalFocus?: () => HTMLElement | null | undefined
}

/**
 * In-app confirmation (never window.confirm). Focus starts on Cancel, the safe choice.
 * While it works (busy), both buttons are aria-disabled, never disabled: a disabled button drops
 * focus to the page, which left a keyboard or screen reader user outside the dialog while a reset
 * ran. Presses and Escape do nothing meanwhile.
 */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Cancel', tone = 'danger', busy = false, onConfirm, onCancel, finalFocus }: ConfirmDialogProps) {
  const titleId = useId()
  const bodyId = useId()
  const ignore = () => {}
  return (
    <Modal open={open} onClose={busy ? ignore : onCancel} labelledBy={titleId} describedBy={bodyId} finalFocus={finalFocus}>
      <h2 id={titleId} className="text-medium text-ink">
        {title}
      </h2>
      <div id={bodyId} className="mt-3 space-y-2 text-body text-muted">
        {children}
      </div>
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" data-autofocus className={buttonClass('secondary')} onClick={busy ? ignore : onCancel} aria-disabled={busy || undefined}>
          {cancelLabel}
        </button>
        <button type="button" className={buttonClass(tone)} onClick={busy ? ignore : onConfirm} aria-disabled={busy || undefined} aria-busy={busy || undefined}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
