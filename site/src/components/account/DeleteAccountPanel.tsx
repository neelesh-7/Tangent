// Account page → "Delete account": the inline confirm panel. Asks for the password, nothing else.
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { AccountError, useAccount } from '../../lib/progress/account'
import { AlertIcon } from '../progress/icons'
import { buttonClass, cx, inputClass } from '../progress/styles'
import { DELETE_ACCOUNT_WARNING } from './copy'
import { showToast } from './toast'

export interface DeleteAccountPanelProps {
  id?: string
  /** Escape or Cancel. The opener gets focus back. */
  onCancel: () => void
  /** The account is gone and this browser is signed out (its progress stays). */
  onDeleted: () => void
  /** True while the request runs, so the page can hold the buttons that would close the panel. */
  onBusyChange?: (busy: boolean) => void
}

/** The session ended, so the page has switched to the signed-out view and this panel is gone. */
const SIGNED_OUT_CODES = new Set(['delete_not_signed_in', 'delete_unknown_signed_out'])
/** Long enough to read the two-sentence "couldn't tell" message. */
const SIGNED_OUT_TOAST_MS = 10_000

/**
 * Opens with focus in the password box, whose description is the warning, so a screen reader
 * reads both. Errors stay in the panel; a lost session closes it (the page is signed out then).
 */
export function DeleteAccountPanel({ id, onCancel, onDeleted, onBusyChange }: DeleteAccountPanelProps) {
  const { account, deleteAccount } = useAccount()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; onField: boolean } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const base = useId()
  const ids = { title: `${base}-title`, warning: `${base}-warning`, input: `${base}-password`, error: `${base}-error` }

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // after the error is on screen, so the box is described by it when focus lands
  useEffect(() => {
    if (!error?.onField) return
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [error])

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    onBusyChange?.(true)
    setError(null)
    let failure: AccountError | null = null
    try {
      await deleteAccount(password)
    } catch (err) {
      failure = err instanceof AccountError ? err : new AccountError('unknown')
    }
    setBusy(false)
    onBusyChange?.(false)
    if (!failure) {
      setPassword('')
      onDeleted()
      return
    }
    if (SIGNED_OUT_CODES.has(failure.code)) {
      showToast(failure.message, 'info', SIGNED_OUT_TOAST_MS)
      return
    }
    setError({ message: failure.message, onField: failure.field === 'password' })
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Escape' || busy) return
    e.preventDefault()
    e.stopPropagation()
    onCancel()
  }

  const fieldError = error?.onField ? error.message : null
  const formError = error && !error.onField ? error.message : null
  const describedBy = [ids.warning, fieldError ? ids.error : null].filter(Boolean).join(' ')

  return (
    <div id={id} role="group" aria-labelledby={ids.title} onKeyDown={onKeyDown} className="mt-6 rounded-card border border-danger-mark p-5 sm:p-6">
      <h2 id={ids.title} className="flex items-center gap-2 font-sans text-medium tracking-normal text-ink">
        <AlertIcon size={22} className="text-danger-mark" />
        Delete your account?
      </h2>
      <p id={ids.warning} className="mt-3 max-w-[62ch] text-body text-ink">
        {DELETE_ACCOUNT_WARNING}
      </p>
      <form noValidate onSubmit={onSubmit} className="mt-4 space-y-4" aria-busy={busy || undefined}>
        {/* lets password managers fill the password for the right username */}
        <input type="text" name="username" autoComplete="username" value={account?.username ?? ''} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
        <div>
          <label htmlFor={ids.input} className="mb-2 block font-medium text-ink">
            Type your password to confirm
          </label>
          <input
            ref={inputRef}
            id={ids.input}
            name="current-password"
            type="password"
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={password}
            readOnly={busy}
            onChange={(e) => {
              setPassword(e.target.value)
              if (error) setError(null)
            }}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={describedBy}
            className={inputClass}
          />
          {fieldError ? (
            <p id={ids.error} className="mt-2 flex items-start gap-1.5 text-body text-danger">
              <AlertIcon size={18} className="mt-0.5 text-danger-mark" />
              <span>{fieldError}</span>
            </p>
          ) : null}
        </div>
        {formError ? (
          <div role="alert" className="flex items-start gap-2 rounded-card border border-danger-mark/70 bg-danger-soft px-4 py-3 text-body text-danger">
            <AlertIcon className="mt-0.5 text-danger-mark" />
            <span>{formError}</span>
          </div>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row">
          {/* aria-disabled, not disabled, so focus stays on the button while it works */}
          <button type="submit" aria-disabled={busy || undefined} aria-busy={busy || undefined} className={cx(buttonClass('danger'), busy && 'cursor-progress')}>
            {busy ? 'Deleting…' : 'Delete my account'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!busy) onCancel()
            }}
            aria-disabled={busy || undefined}
            className={buttonClass('ghost')}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
