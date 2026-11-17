import { useId, useState, type FormEvent } from 'react'
import { buttonClass, inputClass } from '../components/progress/styles'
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
    <div className="mx-auto max-w-sm rounded-card border border-line bg-surface p-6 shadow-card">
      <h1 className="font-display text-xl font-semibold">Sign in</h1>
      <p className="mt-1 text-sm text-muted">Use an admin account.</p>
      <form className="mt-5 space-y-4" onSubmit={(e) => void submit(e)} noValidate aria-busy={busy || undefined}>
        <Field label="Username" htmlFor={`${id}-user`}>
          <input
            id={`${id}-user`}
            className={inputClass}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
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
    </div>
  )
}
