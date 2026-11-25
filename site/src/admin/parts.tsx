/** Small building blocks shared by the admin screens (the site's tokens and UI kit). */
import type { InputHTMLAttributes, ReactNode } from 'react'
import { Badge } from '../components/ui/Badge'
import { cx } from '../components/ui/cx'
import { AlertIcon, InfoIcon } from '../components/ui/Icon'
import { statusInfo } from './jobs'
import { ALLOWED_EXTENSIONS } from './upload'

export function Panel({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-card border border-line bg-surface p-4 shadow-card sm:p-5', className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  )
}

export function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor: string; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {/* a hint may name a file, often with no spaces: it breaks anywhere rather than run out of the card */}
      {error ? <p className="mt-1.5 text-sm text-danger">{error}</p> : hint ? <p className="mt-1.5 text-xs text-muted [overflow-wrap:anywhere]">{hint}</p> : null}
    </div>
  )
}

/**
 * A short message in a tinted box, announced to screen readers (an error as an alert). `announce`
 * false leaves the role out, for a second copy of a message another Notice already announces.
 */
export function Notice({
  tone = 'info',
  announce = true,
  children,
  className,
}: {
  tone?: 'info' | 'error' | 'warning' | 'success'
  announce?: boolean
  children: ReactNode
  className?: string
}) {
  const tones = {
    info: 'bg-surface-2 text-ink',
    error: 'bg-danger-soft text-danger',
    warning: 'bg-warning-soft text-warning',
    success: 'bg-success-soft text-success',
  } as const
  return (
    <div
      role={announce ? (tone === 'error' ? 'alert' : 'status') : undefined}
      className={cx('flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm', tones[tone], className)}
    >
      {tone === 'info' ? <InfoIcon size={18} className="mt-px" /> : <AlertIcon size={18} className="mt-px" />}
      <div className="min-w-0 [overflow-wrap:anywhere]">{children}</div>
    </div>
  )
}

export function ErrorList({ errors }: { errors: readonly string[] }) {
  if (errors.length === 0) return null
  return (
    <Notice tone="error">
      <ul className="list-disc space-y-0.5 pl-4">
        {errors.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
    </Notice>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const { label, tone } = statusInfo(status)
  return <Badge tone={tone}>{label}</Badge>
}

export function ProgressBar({ value, label, thin = false }: { value: number; label: string; thin?: boolean }) {
  const pct = Math.max(0, Math.min(100, value * 100))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cx('w-full overflow-hidden rounded-full bg-surface-2', thin ? 'h-1.5' : 'h-3')}
    >
      <div className="h-full rounded-full bg-brand-600 transition-[width] duration-300 ease-out dark:bg-brand-400" style={{ width: `${pct}%` }} />
    </div>
  )
}

const VIDEO_ACCEPT = [...ALLOWED_EXTENSIONS, 'video/quicktime', 'video/mp4', 'video/x-m4v'].join(',')

/** A file picker for a raw recording (.mov, .mp4, .m4v). */
export function FileInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'accept' | 'className'>) {
  return (
    <input
      type="file"
      accept={VIDEO_ACCEPT}
      className="block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:py-1.5 file:font-semibold file:text-ink"
      {...props}
    />
  )
}
