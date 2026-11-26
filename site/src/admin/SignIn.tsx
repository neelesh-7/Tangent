import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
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
    <div className="mx-auto max-w-md rounded-card border border-line bg-surface p-6 sm:p-8">
      <h1 className="text-medium text-ink">Sign in</h1>
      <p className="mt-2 text-body text-muted">Use an admin account.</p>
      <SignInForm onSignedIn={onSignedIn} className="mt-6" />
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
  /** the dialog shows; false: the host shows SessionEndedCard in the shell instead */
  open: boolean
  onClose: () => void
  /** the host's sign-in form, or what the check after it says */
  children: ReactNode
}

/**
 * The session ended while the dashboard was in use (an admin call answered 401). Both hosts keep the
 * dashboard's pages mounted, so whatever was typed and not saved stays, and show this over them: a
 * dialog with the host's sign-in. It can be closed, to read or copy what is on the page; a card at
 * the bottom (SessionEndedCard) then opens it again. The host draws this dialog beside AdminShell,
 * never inside its content column: that column is inert while the phone sidebar is open, and a 401
 * can arrive then. Router-free, for the API host's own build too.
 */
export function SessionEndedPrompt({ username, open, onClose, children }: SessionEndedPromptProps) {
  const titleId = useId()
  const descId = useId()
  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} describedBy={descId} finalFocus={() => document.getElementById('main')}>
      <div className="mb-5 flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-medium text-ink">
            Your session ended
          </h2>
          <p id={descId} className="mt-2 text-body text-muted">
            Your unsaved changes are kept on this page. Sign in again as <span className="font-medium text-ink">{username}</span> to carry on and
            save them.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-ink/10"
        >
          <CloseIcon />
        </button>
      </div>
      {children}
    </Modal>
  )
}

/**
 * While the card is on screen, keeps --app-pinned-h at the room it takes at the bottom of the screen
 * (its height and the 1rem gap under it, bottom-4), as the lesson's Up next bar does: index.css adds
 * it to the page's scroll-padding-bottom, so a field that Tab or an in-page jump brings into view
 * stops above the card instead of under it. Removed with the card.
 */
function usePinnedHeight(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const root = document.documentElement
    const set = () => root.style.setProperty('--app-pinned-h', `calc(${el.offsetHeight}px + 1rem)`)
    set()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(set)
    observer?.observe(el)
    return () => {
      observer?.disconnect()
      root.style.removeProperty('--app-pinned-h')
    }
  }, [ref])
}

/**
 * The session-ended dialog closed: a card at the bottom of the screen that opens it again. The host
 * puts it in AdminShell's `card`, at the end of the content column, so while the phone sidebar is
 * open over the page the card is inert with the rest (Tab and a screen reader stay in the sidebar).
 */
export function SessionEndedCard({ onOpen }: { onOpen: () => void }) {
  const ref = useRef<HTMLElement>(null)
  usePinnedHeight(ref)
  return (
    <>
      {/* clear of the sidebar: its phone rail (4rem) on the left, and from md up the card sits at the right.
          z-30, under the phone sidebar's scrim (z-40), so the open overlay dims it and a tap on it
          closes the sidebar; the sticky header (z-30) is at the top, so the two never meet. */}
      <section
        ref={ref}
        aria-label="Session ended"
        className="fixed right-4 bottom-4 z-30 flex flex-wrap items-center gap-3 rounded-card border border-line-strong bg-surface p-4 shadow-pop max-md:left-20 md:w-[26rem]"
      >
        {/* min-w-40: on phones the button wraps under the text, instead of squeezing it to a few words a line */}
        <p className="min-w-40 flex-1 text-sm text-ink">Your session ended. Your unsaved changes are kept on this page.</p>
        <button type="button" className={buttonClass('primary')} onClick={onOpen}>
          Sign in again
        </button>
      </section>
      {/* room to scroll the end of the page out from under the card (about 9.5rem tall at 320px, with
          the button wrapped): it ends the content column, under <main>. Phones only, which keeps the
          md-up layout as it was; there the card can still cover the page end on narrower screens with
          the sidebar expanded (up to about 1024px) */}
      <div aria-hidden="true" className="h-40 md:hidden" />
    </>
  )
}
