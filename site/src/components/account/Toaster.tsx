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
      // above the phone tab bar, on a lesson the pinned Up next bar (--app-pinned-h), and in practice the held Check row (--app-held-h)
      style={{ bottom: 'calc(var(--app-tabbar-h, 0px) + var(--app-pinned-h, 0px) + var(--app-held-h, 0px) + 1rem + env(safe-area-inset-bottom))' }}
    >
      {/* white, like the site's pills and footer: it stands out on the grey and the graphite page alike */}
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            'pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-card bg-brand-600 py-1.5 pr-1.5 pl-4 text-body text-on-brand shadow-pop',
            'motion-safe:animate-pop-in',
          )}
        >
          {t.tone === 'success' ? (
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success-mark text-on-mark">
              <CheckIcon size={15} />
            </span>
          ) : null}
          <p className="min-w-0 flex-1 py-1.5 leading-snug">{t.message}</p>
          {/* the focus outline in the toast's own text colour: the site's white outline would vanish on it */}
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="grid size-11 shrink-0 place-items-center rounded-full text-on-brand hover:bg-on-brand/10 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-on-brand"
            aria-label="Dismiss"
          >
            <CloseIcon size={18} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  )
}
