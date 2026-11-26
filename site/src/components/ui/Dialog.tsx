import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { cx } from './cx'
import { getFocusable } from './focus'
import { XIcon } from './Icon'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  /** short line under the title; becomes aria-describedby */
  description?: ReactNode
  children?: ReactNode
  /** action row at the bottom (buttons) */
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** element to focus when the dialog opens (defaults to the first focusable element) */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** set false for flows that must not be dismissed by Esc / backdrop click */
  dismissible?: boolean
  /** hide the corner close button */
  hideClose?: boolean
  className?: string
}

const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl' } as const

/** Number of open dialogs — scroll lock and inert stay on until the last one closes. */
let openCount = 0
let savedOverflow = ''
let savedPadding = ''

function lockPage() {
  openCount += 1
  if (openCount > 1) return
  const body = document.body
  const scrollbar = window.innerWidth - document.documentElement.clientWidth
  savedOverflow = body.style.overflow
  savedPadding = body.style.paddingRight
  body.style.overflow = 'hidden'
  if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`
  document.getElementById('root')?.setAttribute('inert', '')
}

function unlockPage() {
  openCount = Math.max(0, openCount - 1)
  if (openCount > 0) return
  document.body.style.overflow = savedOverflow
  document.body.style.paddingRight = savedPadding
  document.getElementById('root')?.removeAttribute('inert')
}

/**
 * Modal dialog: rendered in a portal, traps focus, closes on Esc and backdrop
 * click, locks page scroll, makes the app inert behind it and returns focus to
 * whatever opened it. Becomes a bottom sheet on small screens.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  initialFocusRef,
  dismissible = true,
  hideClose,
  className,
}: DialogProps) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  const dismissibleRef = useRef(dismissible)
  useEffect(() => {
    onCloseRef.current = onClose
    dismissibleRef.current = dismissible
  })

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    lockPage()

    const panel = panelRef.current
    const target = initialFocusRef?.current ?? (panel ? getFocusable(panel)[0] : null) ?? panel
    target?.focus({ preventScroll: true })

    const onKeyDown = (e: KeyboardEvent) => {
      if (!panel) return
      if (e.key === 'Escape' && dismissibleRef.current) {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = getFocusable(panel)
      if (items.length === 0) {
        e.preventDefault()
        panel.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      } else if (active && !panel.contains(active)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)

    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      unlockPage()
      if (opener && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [open, initialFocusRef])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6">
      <div
        aria-hidden="true"
        className="absolute inset-0 animate-fade-in bg-scrim backdrop-blur-[2px]"
        onClick={() => {
          if (dismissible) onClose()
        }}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cx(
          // a flat panel on the scrim (no shadow), the card radius; a bottom sheet on phones
          'relative flex max-h-[min(88dvh,46rem)] w-full flex-col overflow-hidden rounded-t-card border border-line-strong bg-surface',
          'animate-sheet-up pb-safe sm:animate-pop-in sm:rounded-card sm:pb-0',
          widths[size],
          className,
        )}
      >
        <div className="flex items-start gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[1.5rem] leading-[1.1] font-medium text-ink">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-2 text-body text-muted">
                {description}
              </p>
            ) : null}
          </div>
          {hideClose ? null : (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-2 -mt-1.5 grid size-11 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-brand-50"
            >
              <XIcon size={20} />
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">{children}</div>
        {footer ? (
          <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
