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

/** In-app confirmation (never window.confirm). Focus starts on Cancel, the safe choice. */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Cancel', tone = 'danger', busy = false, onConfirm, onCancel, finalFocus }: ConfirmDialogProps) {
  const titleId = useId()
  const bodyId = useId()
  return (
    <Modal open={open} onClose={busy ? () => {} : onCancel} labelledBy={titleId} describedBy={bodyId} finalFocus={finalFocus}>
      <h2 id={titleId} className="text-xl font-bold text-ink">
        {title}
      </h2>
      <div id={bodyId} className="mt-2 space-y-2 text-sm text-muted">
        {children}
      </div>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" data-autofocus className={buttonClass('secondary')} onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
        <button type="button" className={buttonClass(tone)} onClick={onConfirm} disabled={busy} aria-busy={busy || undefined}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
