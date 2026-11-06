import { useEffect, useId, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { CheckIcon, CloseIcon } from '../progress/icons'
import { cx } from '../progress/styles'
import { dismissToast, useToasts } from './toast'

// Which mounted <Toaster> draws the toasts (the first one to mount; the next one takes over if it unmounts).
let owner: string | null = null
const ownerListeners = new Set<() => void>()

function setOwner(next: string | null) {
  owner = next
  for (const l of [...ownerListeners]) l()
}

function subscribeOwner(listener: () => void) {
  ownerListeners.add(listener)
  return () => {
    ownerListeners.delete(listener)
  }
}

const getOwner = () => owner
const getServerOwner = () => null

/**
 * Live region for toasts. Safe to render in several places (header, pages):
 * only one instance draws anything.
 */
export function Toaster() {
  const id = useId()
  const toasts = useToasts()
  const current = useSyncExternalStore(subscribeOwner, getOwner, getServerOwner)

  useEffect(() => {
    const claim = () => {
      if (owner === null) setOwner(id)
    }
    claim()
    const unsubscribe = subscribeOwner(claim)
    return () => {
      unsubscribe()
      if (owner === id) setOwner(null)
    }
  }, [id])

  if (current !== id || typeof document === 'undefined') return null

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-2 px-4"
      style={{ bottom: 'calc(var(--app-tabbar-h, 0px) + 1rem + env(safe-area-inset-bottom))' }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink shadow-pop',
            'motion-safe:animate-pop-in',
          )}
        >
          {t.tone === 'success' ? (
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
              <CheckIcon size={14} />
            </span>
          ) : null}
          <p className="min-w-0 flex-1 leading-snug">{t.message}</p>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="-my-1 -mr-2 grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
            aria-label="Dismiss"
          >
            <CloseIcon size={16} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  )
}
