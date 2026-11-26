import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

export interface ModalProps {
  open: boolean
  /** called on Esc, backdrop click, or a close button inside */
  onClose: () => void
  /** id of the element that names the dialog */
  labelledBy: string
  describedBy?: string
  children: ReactNode
  className?: string
  /** where focus goes on close when the element that opened the dialog is gone (e.g. replaced after sign-in) */
  finalFocus?: () => HTMLElement | null | undefined
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Accessible modal on the native <dialog> (top layer, inert background, Esc).
 * Adds: Tab wraps inside the dialog, focus moves to `[data-autofocus]` (or the
 * first control) on open, and returns to whatever had it before on close.
 */
export function Modal({ open, onClose, labelledBy, describedBy, children, className, finalFocus }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const openRef = useRef(open)
  const onCloseRef = useRef(onClose)
  const finalFocusRef = useRef(finalFocus)

  useEffect(() => {
    openRef.current = open
    onCloseRef.current = onClose
    finalFocusRef.current = finalFocus
  })

  useEffect(() => {
    const dialog = ref.current
    if (!dialog || !open) return
    returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }
    const target = dialog.querySelector<HTMLElement>('[data-autofocus]') ?? dialog.querySelector<HTMLElement>(FOCUSABLE)
    target?.focus()
    return () => {
      if (dialog.open) dialog.close()
      const opener = returnTo.current
      returnTo.current = null
      const back = opener && opener.isConnected ? opener : finalFocusRef.current?.()
      back?.focus()
    }
  }, [open])

  function onKeyDown(e: KeyboardEvent<HTMLDialogElement>) {
    if (e.key !== 'Tab' || !ref.current) return
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0)
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClose={() => {
        // the browser may close the dialog itself (e.g. a repeated Esc); keep React in step. The close
        // event comes later than close(): if the dialog has been shown again since (React's StrictMode
        // runs the open effect twice in development), this one is stale and must not close it.
        if (openRef.current && !ref.current?.open) onCloseRef.current()
      }}
      onKeyDown={onKeyDown}
      onClick={(e) => {
        // the inner wrapper fills the dialog, so a click landing on the <dialog> itself is the backdrop
        if (e.target === e.currentTarget) onClose()
      }}
      className={
        'm-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] max-w-none overflow-visible rounded-card border border-line bg-surface p-0 text-ink shadow-pop ' +
        'backdrop:bg-scrim backdrop:backdrop-blur-[2px] motion-safe:open:animate-pop-in ' +
        (className ?? '')
      }
    >
      {/* a flat panel (the kit's Card): 1 px line, the card radius; the shadow only lifts it off the scrim */}
      {open ? <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:p-7">{children}</div> : null}
    </dialog>
  )
}
