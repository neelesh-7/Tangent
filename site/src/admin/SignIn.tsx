import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Modal } from '../components/account/Modal'
import { CloseIcon } from '../components/progress/icons'
import { buttonClass, cx, inputClass } from '../components/progress/styles'
import { ApiError, api } from '../lib/api'
import { errorText } from './adminApi'
import { Field, Notice } from './parts'

function signInError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'bad_credentials' || err.status === 401) return 'Wrong username or password.'
    if (err.code === 'rate_limited') return 'Too many tries. Wait ten minutes and try again.'
    if (err.code === 'invalid_body') return 'Enter a username and a password.'
  }
  return errorText(err)
}

/** Sign in with a site account (POST /api/auth/login, same as the site's account form). */
export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  return (
    <div className="mx-auto max-w-sm rounded-card border border-line bg-surface p-6 shadow-card">
      <h1 className="font-display text-xl font-semibold">Sign in</h1>
      <p className="mt-1 text-sm text-muted">Use an admin account.</p>
      <SignInForm onSignedIn={onSignedIn} className="mt-5" />
    </div>
  )
}

/**
 * SignIn's username and password form, on its own for the prompt when the session ended
 * (AdminApp.tsx). `autoFocus`: the prompt's dialog (Modal) focuses the username when it opens.
 */
export function SignInForm({ onSignedIn, autoFocus = false, className }: { onSignedIn: () => void; autoFocus?: boolean; className?: string }) {
  const id = useId()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Enter a username and a password.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await api.login(username.trim(), password)
      setPassword('')
      onSignedIn()
    } catch (err) {
      setError(signInError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className={cx('space-y-4', className)} onSubmit={(e) => void submit(e)} noValidate aria-busy={busy || undefined}>
      <Field label="Username" htmlFor={`${id}-user`}>
        <input
          id={`${id}-user`}
          className={inputClass}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          data-autofocus={autoFocus ? '' : undefined}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </Field>
      <Field label="Password" htmlFor={`${id}-pass`}>
        <input
          id={`${id}-pass`}
          type="password"
          className={inputClass}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <button type="submit" className={buttonClass('primary', 'md', 'w-full')} disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  )
}

export interface SessionEndedPromptProps {
  /** the admin whose dashboard stays on screen */
  username: string
  /** the dialog shows; false: the card at the bottom that opens it again */
  open: boolean
  onOpen: () => void
  onClose: () => void
  /** the host's sign-in form, or what the check after it says */
  children: ReactNode
}

/**
 * The session ended while the dashboard was in use (an admin call answered 401). Both hosts keep the
 * dashboard's pages mounted, so whatever was typed and not saved stays, and show this over them: a
 * dialog with the host's sign-in. It can be closed, to read or copy what is on the page; a card at
 * the bottom then opens it again. Router-free, for the API host's own build too.
 */
export function SessionEndedPrompt({ username, open, onOpen, onClose, children }: SessionEndedPromptProps) {
  const titleId = useId()
  const descId = useId()
  return (
    <>
      <Modal open={open} onClose={onClose} labelledBy={titleId} describedBy={descId} finalFocus={() => document.getElementById('main')}>
        <div className="mb-5 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-2xl font-semibold text-ink">
              Your session ended
            </h2>
            <p id={descId} className="mt-1.5 text-sm text-muted">
              Your unsaved changes are kept on this page. Sign in again as <span className="font-semibold text-ink">{username}</span> to carry on and
              save them.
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
        {children}
      </Modal>
      {open ? null : (
        <>
          {/* clear of the sidebar: its phone rail (4rem) on the left, and from md up the card sits at the right.
              z-30, under the phone sidebar's scrim (z-40), so the open overlay dims it and a tap on it
              closes the sidebar; the sticky header (z-30) is at the top, so the two never meet. */}
          <section
            aria-label="Session ended"
            className="fixed right-4 bottom-4 z-30 flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-pop max-md:left-20 md:w-[26rem]"
          >
            <p className="min-w-0 flex-1 text-sm text-ink">Your session ended. Your unsaved changes are kept on this page.</p>
            <button type="button" className={buttonClass('primary')} onClick={onOpen}>
              Sign in again
            </button>
          </section>
          {/* room to scroll the end of the page out from under the card, on phones only: it sits outside
              the shell, and from md up it would push the sticky sidebar 9rem up at the page's end, while
              the 26rem card there covers only the bottom-right corner */}
          <div aria-hidden="true" className="h-36 md:hidden" />
        </>
      )}
    </>
  )
}
