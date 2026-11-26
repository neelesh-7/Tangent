// CONTRACT (WP5): anonymous "Report a mistake" — no account, no email.
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { FEATURES } from '../../config'
import { getAccountSnapshot } from '../../lib/progress/account'
import {
  REPORT_CATEGORIES,
  REPORT_MESSAGE_MAX,
  buildReport,
  defaultCategory,
  describeContext,
  queueReport,
  sendReport,
  startReportQueue,
  type ReportCategory,
  type ReportContext,
} from '../../lib/reports'
import { Button } from '../ui/Button'
import { buttonClasses } from '../ui/buttonClasses'
import { cx } from '../ui/cx'
import { Dialog } from '../ui/Dialog'
import { AlertIcon, CheckIcon, FlagIcon, LockIcon } from '../ui/Icon'

export type { ReportContext } from '../../lib/reports'

type Phase = 'form' | 'sending' | 'sent' | 'queued'

const TRIGGER_LABEL: Record<ReportContext['kind'], string> = {
  problem: 'Report a mistake',
  lesson: 'Report a mistake in this lesson',
  site: 'Report a mistake',
}

const ERRORS = {
  rateLimited: 'Too many reports from this network in the last hour. Please try again later.',
  server: 'Something went wrong on our side. Please try again.',
  offline: "Can't reach Tangent right now. Check your connection and try again.",
} as const

const linkClass =
  'inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-medium text-muted underline-offset-4 transition-colors ' +
  'hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500'

// no focus:outline-none: in Tailwind v4 outline-2 draws in the --tw-outline-style that outline-none sets
// to none, so the pair showed no focus outline at all
const textareaClass =
  'block w-full resize-y rounded-xl border border-field bg-surface px-3.5 py-3 text-base leading-relaxed text-ink placeholder:text-faint ' +
  'transition-colors focus:border-brand-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500'

const currentUsername = (): string | null => getAccountSnapshot().account?.username ?? null

/** Identity of what is being reported: a new question or lesson starts a fresh draft. */
const contextKey = (c: ReportContext) => [c.kind, c.lessonId, c.skillId, c.seed, c.difficulty].join('|')

/**
 * "Report a mistake" link (or button) that opens a short dialog: what's wrong (chips), an optional
 * message, and a note of what is sent with it. No account, no name, no email. The page's context
 * (lesson, question seed, path) is attached automatically. Offline reports are kept on the device
 * and sent when the connection returns. Renders nothing on the static site, which has no server to send to.
 */
export function ReportButton(props: { context: ReportContext; variant?: 'link' | 'button'; className?: string }) {
  return FEATURES.reports ? <ReportButtonWithDialog {...props} /> : null
}

function ReportButtonWithDialog({ context, variant = 'link', className }: { context: ReportContext; variant?: 'link' | 'button'; className?: string }) {
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<Phase>('form')
  const [category, setCategory] = useState<ReportCategory>(() => defaultCategory(context.kind))
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  /** who the dialog said the report is linked to (null: anonymous) */
  const [linkedTo, setLinkedTo] = useState<string | null>(null)
  const signedIn = linkedTo !== null

  const base = useId()
  const formId = `${base}-form`
  const messageId = `${base}-message`
  const hintId = `${base}-hint`
  const countId = `${base}-count`
  const errorId = `${base}-error`
  const doneId = `${base}-done`
  const firstFieldRef = useRef<HTMLInputElement>(null)
  const doneRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    startReportQueue(currentUsername)
  }, [])

  // A different question or lesson: drop the old draft.
  const key = contextKey(context)
  const lastKey = useRef(key)
  useEffect(() => {
    if (lastKey.current === key) return
    lastKey.current = key
    setCategory(defaultCategory(context.kind))
    setMessage('')
    setError(null)
    setPhase('form')
  }, [key, context.kind])

  const done = phase === 'sent' || phase === 'queued'
  useEffect(() => {
    if (open && done) doneRef.current?.focus()
  }, [open, done])

  function resetIfDone() {
    if (!done) return
    setPhase('form')
    setMessage('')
    setCategory(defaultCategory(context.kind))
  }

  function openDialog() {
    // a report that finished after the dialog was closed (Esc while sending) shouldn't greet the next one
    resetIfDone()
    setLinkedTo(currentUsername())
    setError(null)
    setOpen(true)
  }

  function close() {
    setOpen(false)
    resetIfDone()
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (phase === 'sending') return
    setPhase('sending')
    setError(null)
    const payload = buildReport(context, category, message)
    // the cookie goes along only if the dialog said "linked to your account" and that account is still signed in
    const account = linkedTo !== null && currentUsername() === linkedTo ? linkedTo : null
    const result = await sendReport(payload, { linkAccount: account !== null })
    if (result.status === 'sent') return setPhase('sent')
    if (result.status === 'offline') {
      if (queueReport(payload, undefined, undefined, account)) return setPhase('queued')
      setError(ERRORS.offline)
    } else {
      setError(result.status === 'rate-limited' ? ERRORS.rateLimited : ERRORS.server)
    }
    setPhase('form')
  }

  const sending = phase === 'sending'

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        aria-haspopup="dialog"
        className={cx(variant === 'button' ? buttonClasses({ variant: 'secondary' }) : linkClass, className)}
      >
        <FlagIcon size={variant === 'button' ? 18 : 16} />
        {TRIGGER_LABEL[context.kind]}
      </button>

      <Dialog
        open={open}
        onClose={close}
        title={done ? 'Thanks for letting us know' : 'Report a mistake'}
        description={done ? undefined : 'Tell us what looks wrong. We read every report.'}
        initialFocusRef={firstFieldRef}
        footer={
          done ? (
            <Button ref={doneRef} onClick={close} aria-describedby={doneId}>
              Done
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" form={formId} loading={sending}>
                Send report
              </Button>
            </>
          )
        }
      >
        {done ? (
          <div role="status" className="flex gap-3 py-1">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success-soft text-success">
              <CheckIcon size={20} />
            </span>
            <p id={doneId} className="pt-2 text-[0.95rem] text-ink">
              {phase === 'sent'
                ? 'Your report was sent. We look at every one and fix mistakes as soon as we can.'
                : "You're offline, so your report is saved on this device. It will be sent automatically when you're back online."}
            </p>
          </div>
        ) : (
          <form id={formId} noValidate onSubmit={submit} aria-busy={sending || undefined} className="space-y-5">
            <fieldset>
              <legend className="text-sm font-semibold text-ink">What's wrong?</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {REPORT_CATEGORIES.map((c) => {
                  const checked = category === c.id
                  return (
                    <label
                      key={c.id}
                      className={cx(
                        'inline-flex min-h-11 cursor-pointer select-none items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors',
                        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500',
                        checked ? 'border-brand-500 bg-brand-50 text-brand-ink' : 'border-field bg-surface text-ink hover:border-brand-500',
                      )}
                    >
                      <input
                        ref={checked ? firstFieldRef : undefined}
                        type="radio"
                        name={`${base}-category`}
                        value={c.id}
                        checked={checked}
                        onChange={() => {
                          if (!sending) setCategory(c.id)
                        }}
                        className="sr-only"
                      />
                      {checked ? <CheckIcon size={16} className="-ml-1" /> : null}
                      {c.label}
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <div>
              <label htmlFor={messageId} className="block text-sm font-semibold text-ink">
                Tell us more <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea
                id={messageId}
                rows={4}
                maxLength={REPORT_MESSAGE_MAX}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                readOnly={sending}
                placeholder="For example: in step 3 the exponent should be -3."
                aria-describedby={`${hintId} ${countId}${error ? ` ${errorId}` : ''}`}
                className={cx(textareaClass, 'mt-1.5')}
              />
              <div className="mt-1.5 flex items-start justify-between gap-3 text-xs text-muted">
                <p id={hintId}>Sent with your report: {describeContext(context)}.</p>
                <p id={countId} className="shrink-0 tabular-nums">
                  <span className="sr-only">Characters used: </span>
                  {message.length}/{REPORT_MESSAGE_MAX}
                </p>
              </div>
            </div>

            <p className="flex items-start gap-2 rounded-xl bg-surface-2 px-3.5 py-3 text-sm text-muted">
              <LockIcon size={18} className="mt-px text-faint" />
              <span>
                We don't collect your name or email.
                {signedIn ? " Because you're signed in, the report is linked to your account." : null}
              </span>
            </p>

            {error ? (
              <p id={errorId} role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger">
                <AlertIcon size={18} className="mt-px" />
                {error}
              </p>
            ) : null}
          </form>
        )}
      </Dialog>
    </>
  )
}
