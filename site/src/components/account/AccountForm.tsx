import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { AccountError, checkPassword, checkUsername, friendlyMessage, getAccountSnapshot, useAccount } from '../../lib/progress/account'
import { statsAccountForm } from '../../lib/stats'
import { AlertIcon, EyeIcon, EyeOffIcon } from '../progress/icons'
import { inlineLinkClass } from '../progress/pageStyles'
import { buttonClass, cx, inputClass } from '../progress/styles'
import { ACCOUNT_DATA_LINE } from './copy'

export type AccountMode = 'signup' | 'signin'

export interface AccountFormProps {
  initialMode?: AccountMode
  /** called after a successful sign-up/sign-in with the account's username */
  onSuccess?: (mode: AccountMode, username: string) => void
  /** put focus on the username field when shown (the dialog does this) */
  autoFocus?: boolean
}

const TAB_LABEL: Record<AccountMode, string> = { signup: 'Create account', signin: 'Sign in' }
const MODES: readonly AccountMode[] = ['signup', 'signin']

interface Errors {
  username?: string
  password?: string
  form?: string
}

/** "Create account" / "Sign in" tabs over one username + password form. */
export function AccountForm({ initialMode = 'signup', onSuccess, autoFocus = false }: AccountFormProps) {
  const { signUp, signIn } = useAccount()
  const [mode, setMode] = useState<AccountMode>(initialMode)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const usernameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const tabRefs = useRef<Record<AccountMode, HTMLButtonElement | null>>({ signup: null, signin: null })
  // anonymous counts: the form was opened (its first focus: the dialog keeps the form mounted while closed)
  const openedCounted = useRef(false)
  function onFirstFocus() {
    if (openedCounted.current) return
    openedCounted.current = true
    statsAccountForm(0)
  }

  const base = useId()
  const id = (part: string) => `${base}-${part}`

  function switchMode(next: AccountMode, focusTab = false) {
    setMode(next)
    setErrors({})
    if (focusTab) tabRefs.current[next]?.focus()
  }

  function onTabKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const i = MODES.indexOf(mode)
    let next: AccountMode | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = MODES[(i + 1) % MODES.length]
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = MODES[(i - 1 + MODES.length) % MODES.length]
    else if (e.key === 'Home') next = MODES[0]
    else if (e.key === 'End') next = MODES[MODES.length - 1]
    if (next) {
      e.preventDefault()
      switchMode(next, true)
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const userCode = checkUsername(username)
    const passCode = checkPassword(password, mode)
    if (userCode || passCode) {
      setErrors({ username: userCode ? friendlyMessage(userCode) : undefined, password: passCode ? friendlyMessage(passCode) : undefined })
      ;(userCode ? usernameRef : passwordRef).current?.focus()
      return
    }
    setBusy(true)
    setErrors({})
    try {
      await (mode === 'signup' ? signUp : signIn)(username, password)
      statsAccountForm(mode === 'signup' ? 1 : 2)
      // the server's spelling of the name (usernames are case-insensitive)
      onSuccess?.(mode, getAccountSnapshot().account?.username ?? username.trim())
    } catch (err) {
      const ae = err instanceof AccountError ? err : new AccountError('unknown')
      if (ae.field === 'username') {
        setErrors({ username: ae.message })
        usernameRef.current?.focus()
      } else if (ae.field === 'password') {
        setErrors({ password: ae.message })
        passwordRef.current?.focus()
      } else {
        setErrors({ form: ae.message })
      }
    } finally {
      setBusy(false)
    }
  }

  const userDescribedBy = (errors.username ? id('user-error') : mode === 'signup' ? id('user-hint') : '') || undefined
  const passDescribedBy = [errors.password ? id('pass-error') : null, mode === 'signup' ? id('pass-hint') : null].filter(Boolean).join(' ') || undefined

  return (
    <div onFocus={onFirstFocus}>
      {/* two pills in an outlined group: the chosen one white (the site's button look) */}
      <div role="tablist" aria-label="Account" className="grid grid-cols-2 gap-1 rounded-full border border-field p-1">
        {MODES.map((m) => (
          <button
            key={m}
            ref={(el) => {
              tabRefs.current[m] = el
            }}
            type="button"
            role="tab"
            id={id(`tab-${m}`)}
            aria-selected={mode === m}
            aria-controls={id('panel')}
            tabIndex={mode === m ? 0 : -1}
            onClick={() => switchMode(m)}
            onKeyDown={onTabKeyDown}
            className={cx(
              // one line on a phone: "Create account" is 108 px in the body size, wider than its pill's
              // 100 px of text room at 320 px (on the Account page and in the sign-in dialog alike), so
              // under 360 px the labels take 15 px and a little less padding (101 px in 104 px)
              'min-h-11 rounded-full px-1.5 text-[0.9375rem] font-medium whitespace-nowrap transition-colors focus-visible:outline-offset-2 min-[360px]:px-2 min-[360px]:text-body sm:px-3',
              mode === m ? 'bg-brand-600 text-on-brand' : 'text-ink hover:bg-brand-50',
            )}
          >
            {TAB_LABEL[m]}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={id('panel')} aria-labelledby={id(`tab-${mode}`)} className="mt-5">
        <form noValidate onSubmit={onSubmit} className="space-y-4" aria-busy={busy || undefined}>
          <div>
            <label htmlFor={id('user')} className="mb-2 block font-medium text-ink">
              Username
            </label>
            <input
              ref={usernameRef}
              id={id('user')}
              name="username"
              type="text"
              inputMode="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={24}
              data-autofocus={autoFocus ? '' : undefined}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value)
                if (errors.username || errors.form) setErrors((x) => ({ ...x, username: undefined, form: undefined }))
              }}
              aria-invalid={errors.username ? true : undefined}
              aria-describedby={userDescribedBy}
              className={inputClass}
            />
            {mode === 'signup' && !errors.username ? (
              <p id={id('user-hint')} className="mt-2 text-sm text-muted">
                3–24 letters, numbers, dots, dashes or underscores.
              </p>
            ) : null}
            {errors.username ? <FieldError id={id('user-error')} message={errors.username} /> : null}
          </div>

          <div>
            <label htmlFor={id('pass')} className="mb-2 block font-medium text-ink">
              Password
            </label>
            <div className="relative">
              <input
                ref={passwordRef}
                id={id('pass')}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (errors.password || errors.form) setErrors((x) => ({ ...x, password: undefined, form: undefined }))
                }}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={passDescribedBy}
                className={cx(inputClass, 'pr-12')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-pressed={showPassword}
                aria-controls={id('pass')}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-ink hover:bg-brand-50 focus-visible:outline-offset-[-2px]"
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>
            {mode === 'signup' ? (
              <p id={id('pass-hint')} className="mt-2 text-sm text-muted">
                At least 6 characters. There’s no email reset, so pick one you’ll remember.
              </p>
            ) : null}
            {errors.password ? <FieldError id={id('pass-error')} message={errors.password} /> : null}
          </div>

          {mode === 'signup' ? (
            <p className="text-sm text-muted">
              {ACCOUNT_DATA_LINE}{' '}
              {/* a new tab keeps what was typed in the form (and the dialog) */}
              <Link to="/privacy" target="_blank" rel="noopener" className={inlineLinkClass}>
                Privacy
                <span className="sr-only"> (opens in a new tab)</span>
              </Link>
            </p>
          ) : null}

          {errors.form ? (
            <div role="alert" className="flex items-start gap-2 rounded-card border border-danger-mark/70 bg-danger-soft px-4 py-3 text-body text-danger">
              <AlertIcon className="mt-0.5 text-danger-mark" />
              <span>{errors.form}</span>
            </div>
          ) : null}

          {/* aria-disabled, not disabled, so focus stays on the button while it works (a disabled one
              drops focus to the page) and an error for the whole form is heard from there; onSubmit
              ignores presses meanwhile */}
          <button type="submit" className={buttonClass('primary', 'md', 'w-full')} aria-disabled={busy || undefined} aria-busy={busy || undefined}>
            {busy ? (mode === 'signup' ? 'Creating your account…' : 'Signing in…') : TAB_LABEL[mode]}
          </button>

          <p className="text-center text-body text-muted">
            {mode === 'signup' ? 'Already have an account? ' : 'New here? '}
            <button type="button" onClick={() => switchMode(mode === 'signup' ? 'signin' : 'signup')} className={cx(inlineLinkClass, 'min-h-11')}>
              {mode === 'signup' ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </form>
      </div>
    </div>
  )
}

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} className="mt-2 flex items-start gap-1.5 text-body text-danger">
      <AlertIcon size={18} className="mt-0.5 text-danger-mark" />
      <span>{message}</span>
    </p>
  )
}
