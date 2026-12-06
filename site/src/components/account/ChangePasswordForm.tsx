// Settings → Account: change password (current + new). No email involved, ever.
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { AccountError, MIN_PASSWORD_LENGTH, useAccount } from '../../lib/progress/account'
import { AlertIcon, EyeIcon, EyeOffIcon } from '../progress/icons'
import { buttonClass, cx, inputClass } from '../progress/styles'
import { LONG_TOAST_MS, showToast } from './toast'

interface Errors {
  current?: string
  next?: string
  form?: string
}

/** The session ended, so Settings has switched to its signed-out view and this form is gone: say why in a toast. */
const SIGNED_OUT_CODES = new Set(['not_signed_in', 'password_tries_signed_out'])

/** `autoFocus`: the form was just opened by a button that is now gone, so start in the first box. */
export function ChangePasswordForm({ onDone, autoFocus = false }: { onDone?: () => void; autoFocus?: boolean }) {
  const { account, changePassword } = useAccount()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const currentRef = useRef<HTMLInputElement>(null)
  const nextRef = useRef<HTMLInputElement>(null)
  const base = useId()
  const id = (part: string) => `${base}-${part}`

  useEffect(() => {
    if (autoFocus) currentRef.current?.focus()
  }, [autoFocus])

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErrors({})
    try {
      await changePassword(current, next)
      setCurrent('')
      setNext('')
      showToast('Password changed. Use the new one next time you sign in.')
      onDone?.()
    } catch (err) {
      const ae = err instanceof AccountError ? err : new AccountError('unknown')
      if (SIGNED_OUT_CODES.has(ae.code)) {
        showToast(ae.message, 'info', LONG_TOAST_MS)
      } else if (ae.field === 'current') {
        setErrors({ current: ae.message })
        currentRef.current?.focus()
      } else if (ae.field === 'password') {
        setErrors({ next: ae.message })
        nextRef.current?.focus()
      } else {
        setErrors({ form: ae.message })
      }
    } finally {
      setBusy(false)
    }
  }

  const field = (key: 'current' | 'next') => {
    const isCurrent = key === 'current'
    const error = errors[key]
    const hintId = isCurrent ? undefined : id('next-hint')
    const describedBy = [error ? id(`${key}-error`) : null, hintId ?? null].filter(Boolean).join(' ') || undefined
    return (
      <div>
        <label htmlFor={id(key)} className="mb-2 block font-medium text-ink">
          {isCurrent ? 'Current password' : 'New password'}
        </label>
        <input
          ref={isCurrent ? currentRef : nextRef}
          id={id(key)}
          name={isCurrent ? 'current-password' : 'new-password'}
          type={show ? 'text' : 'password'}
          autoComplete={isCurrent ? 'current-password' : 'new-password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={isCurrent ? current : next}
          onChange={(e) => {
            ;(isCurrent ? setCurrent : setNext)(e.target.value)
            if (error || errors.form) setErrors((x) => ({ ...x, [key]: undefined, form: undefined }))
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={inputClass}
        />
        {!isCurrent ? (
          <p id={hintId} className="mt-2 text-sm text-muted">
            At least {MIN_PASSWORD_LENGTH} characters. There’s no email reset, so pick one you’ll remember.
          </p>
        ) : null}
        {/* an error says so in words, with an icon, not only with the field's pink border */}
        {error ? (
          <p id={id(`${key}-error`)} className="mt-2 flex items-start gap-1.5 text-body text-danger">
            <AlertIcon size={18} className="mt-0.5 text-danger-mark" />
            <span>{error}</span>
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4" aria-busy={busy || undefined}>
      {/* lets password managers save the new password for the right username */}
      <input type="text" name="username" autoComplete="username" value={account?.username ?? ''} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
      {field('current')}
      {field('next')}
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-pressed={show}
        className={cx(buttonClass('ghost', 'md'), '-ml-2.5')}
      >
        {show ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
        {show ? 'Hide passwords' : 'Show passwords'}
      </button>
      {errors.form ? (
        <div role="alert" className="flex items-start gap-2 rounded-card border border-danger-mark/70 bg-danger-soft px-4 py-3 text-body text-danger">
          <AlertIcon className="mt-0.5 text-danger-mark" />
          <span>{errors.form}</span>
        </div>
      ) : null}
      {/* aria-disabled, not disabled, so focus stays on the button while it works and an error for
          the whole form is heard from there; onSubmit ignores presses meanwhile */}
      <button type="submit" className={buttonClass('primary', 'md', 'w-full sm:w-auto')} aria-disabled={busy || undefined} aria-busy={busy || undefined}>
        {busy ? 'Changing password…' : 'Change password'}
      </button>
    </form>
  )
}
