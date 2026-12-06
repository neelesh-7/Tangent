/**
 * Small building blocks shared by the admin screens, in the redesign's look (docs/REDESIGN.md
 * section 3 and 6): flat panels with a 1 px line and a title in the medium size, Inter Tight at
 * 400 and 500, white pills from the kit, underlined links (a link is white like the text around it),
 * tables with 1 px dividers and plain-case heads. No shadows, no scroll effects.
 */
import type { InputHTMLAttributes, ReactNode } from 'react'
import { Badge } from '../components/ui/Badge'
import { cx } from '../components/ui/cx'
import { AlertIcon, CheckIcon, InfoIcon } from '../components/ui/Icon'
import { jobStatusInfo } from './jobStatusText'
import type { Job } from './types'
import { ALLOWED_EXTENSIONS } from './upload'

/** A panel's title (h2): imdday's row-title size. */
export const panelTitleClass = 'min-w-0 text-medium text-ink [overflow-wrap:anywhere]'

/**
 * A link: white like the text around it, so it is underlined (a thicker line under the pointer).
 * Also for links that are the whole content of a table cell or list row.
 */
export const linkClass = 'font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2'

/**
 * A link that stands on its own as an action, beside the words rather than inside a sentence (the
 * upload strip's links, for one): linkClass with a target 44 px tall to tap.
 */
export const actionLinkClass = `inline-flex min-h-11 items-center ${linkClass}`

/** A table's head row: a 1 px line under plain-case labels in the muted colour. */
export const theadRowClass = 'border-b border-line text-sm text-muted'
/** A head cell's weight (its padding stays with the table). */
export const thClass = 'font-medium'

/** A "Show more" summary: medium weight, underlined like a link, 44 px tall to tap (its line plus py-3). */
export const summaryClass = 'cursor-pointer py-3 text-sm font-medium text-ink underline decoration-1 underline-offset-[0.2em] select-none hover:decoration-2'

export function Panel({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('min-w-0 rounded-card border border-line bg-surface p-4 sm:p-6', className)}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <h2 className={panelTitleClass}>{title}</h2>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  )
}

export function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor: string; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {/* a hint may name a file, often with no spaces: it breaks anywhere rather than run out of the card.
          An error leads with its icon, so it never rests on the colour alone */}
      {error ? (
        <p className="mt-1.5 flex items-start gap-1.5 text-sm text-danger">
          <AlertIcon size={16} className="mt-0.5 shrink-0" />
          <span className="min-w-0">{error}</span>
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-muted [overflow-wrap:anywhere]">{hint}</p>
      ) : null}
    </div>
  )
}

/**
 * A short message in a tinted box, announced to screen readers (an error as an alert). `announce`
 * false leaves the role out, for a second copy of a message another Notice already announces.
 * Each tone has its own icon beside the words, so none rests on its colour alone.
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
    info: 'border-line bg-surface-2 text-ink',
    error: 'border-danger-mark/50 bg-danger-soft text-danger',
    warning: 'border-warning-mark/50 bg-warning-soft text-warning',
    success: 'border-success-mark/50 bg-success-soft text-success',
  } as const
  const Icon = tone === 'info' ? InfoIcon : tone === 'success' ? CheckIcon : AlertIcon
  return (
    <div
      role={announce ? (tone === 'error' ? 'alert' : 'status') : undefined}
      className={cx('flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm', tones[tone], className)}
    >
      <Icon size={18} className="mt-px shrink-0" />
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

/**
 * A job's status as a tinted pill: the tone carries the status (right, wrong, waiting on you). A
 * dry-run publish ends as published, but nothing went live, so it reads Dry run in the outline
 * pill, not Published in green (jobStatusInfo in jobStatusText.ts, as the home page names it too).
 */
export function StatusBadge({ job }: { job: Pick<Job, 'status' | 'step' | 'result'> }) {
  const { label, tone } = jobStatusInfo(job)
  return <Badge tone={tone}>{label}</Badge>
}

/**
 * The white pill a count sits in (on Jobs in the open sidebar, on the header's bell): the
 * redesign's pill, white with the page colour on it (5:1 or more in both themes, contrast.test.ts).
 * Hidden from screen readers: the link it sits in names the count in words.
 */
export const countPillClass =
  'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[0.72rem] leading-none font-medium whitespace-nowrap text-on-brand tabular-nums'

export function CountPill({ children, className }: { children: string; className?: string }) {
  return (
    <span aria-hidden="true" className={cx(countPillClass, className)}>
      {children}
    </span>
  )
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
      className={cx('w-full overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset', thin ? 'h-1.5' : 'h-3')}
    >
      <div className="h-full rounded-full bg-brand-600 transition-[width] duration-300 ease-out dark:bg-brand-400" style={{ width: `${pct}%` }} />
    </div>
  )
}

const VIDEO_ACCEPT = [...ALLOWED_EXTENSIONS, 'video/quicktime', 'video/mp4', 'video/x-m4v'].join(',')

/**
 * A file picker for a raw recording (.mov, .mp4, .m4v). Its button is the kit's outline pill
 * (44 px tall); the whole control takes the white focus outline.
 */
export function FileInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'accept' | 'className'>) {
  return (
    <input
      type="file"
      accept={VIDEO_ACCEPT}
      className={cx(
        'block w-full rounded-full text-sm text-ink',
        'file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border file:border-ink file:bg-transparent file:px-5 file:text-sm file:font-medium file:text-ink hover:file:bg-brand-50',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-brand-500',
      )}
      {...props}
    />
  )
}

/**
 * The redesign's thin arrow (the same drawing as the kit's RowArrow in ui/Rows.tsx), sized to the
 * text around it. Its own copy here: Rows.tsx brings react-router, which the API host's own build
 * of the dashboard (admin.html) has no use for.
 */
export function Arrow({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cx('shrink-0 transition-transform duration-500 ease-expo motion-reduce:transition-none', className)}
    >
      <path d="M4 12h16M14 6l6 6-6 6" />
    </svg>
  )
}
