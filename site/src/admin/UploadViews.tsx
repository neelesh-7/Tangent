/**
 * Pieces that show this tab's upload (currentUpload.ts): its progress block, the panels its own page
 * shows while it runs or once it is queued (New lesson for a new lesson's recording, Replace a video
 * for a lesson's new video), and the strip under the header that follows it on every other page.
 */
import { useEffect, useId, useState, type ReactNode } from 'react'
import { buttonClass, cx } from '../components/progress/styles'
import { ApiError } from '../lib/api'
import { errorText } from './adminApi'
import { currentUpload, useCurrentUpload } from './currentUpload'
import { formatBytes, routeHash, type Route } from './jobs'
import { Field, FileInput, Notice, Panel, ProgressBar } from './parts'
import { DATE_MISMATCH_QUESTION, MAX_CHUNK_RETRIES, fileMatchesPending, pendingFileMatch, type PendingUpload } from './upload'
import { isBusyPhase, type UploadSnapshot } from './uploadSession'

/** The page an upload belongs to: New lesson, or Replace a video for the lesson whose video it replaces. */
function uploadHome(replaceLessonId: string | undefined): string {
  return replaceLessonId ? routeHash({ view: 'replace', lessonId: replaceLessonId }) : routeHash({ view: 'new' })
}

/** Is `route` that page? */
function onUploadHome(route: Route, replaceLessonId: string | undefined): boolean {
  return replaceLessonId ? route.view === 'replace' && route.lessonId === replaceLessonId : route.view === 'new'
}

/** Progress bar and numbers, a retry in progress, the final check, or why the upload stopped. */
export function UploadProgressView({ snap }: { snap: UploadSnapshot }) {
  const { progress, phase, eta } = snap
  const pct = progress ? progress.done / progress.total : 0
  return (
    <>
      {progress ? (
        <div className="space-y-2">
          <ProgressBar value={pct} label="Upload progress" />
          <p className="text-muted">
            {Math.floor(pct * 100)}% · {formatBytes(progress.done)} of {formatBytes(progress.total)}
            {progress.chunk >= 0 ? ` · chunk ${progress.chunk + 1} of ${progress.chunks}` : ''}
            {eta && phase.kind === 'uploading' ? ` · ${eta}` : ''}
          </p>
          {progress.waitingMs && phase.kind === 'uploading' ? (
            <Notice tone="warning">
              Chunk {progress.chunk + 1} didn't go through ({errorText(progress.lastError)}). Trying again in {Math.round(progress.waitingMs / 1000)} s (retry{' '}
              {progress.retry} of {MAX_CHUNK_RETRIES}).
            </Notice>
          ) : null}
        </div>
      ) : null}
      {phase.kind === 'finishing' ? (
        <Notice>All chunks are up. The server is checking the whole file; this can take a minute or two for a large recording.</Notice>
      ) : null}
      {phase.kind === 'paused' && phase.message ? <Notice tone="error">{phase.message}</Notice> : null}
    </>
  )
}

/** The upload is on the server and queued. */
export function UploadedPanel({ jobId, title, replacement }: { jobId: string; title: string; replacement: boolean }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Panel title="Uploaded">
        <div className="space-y-4 text-sm">
          <Notice tone="success">
            {replacement ? 'The new video of ' : ''}
            {title ? <span className="font-semibold">{title}</span> : 'The recording'} is on the server and queued for the pipeline.
          </Notice>
          <p className="text-muted">
            {replacement
              ? 'When the worker has processed it, open the job to check the new time of every chapter, callout, notes example and Rewatch link, then approve it.'
              : 'While it waits, add the board examples on the job page so SymPy checks them in the same run.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={routeHash({ view: 'job', id: jobId })} className={buttonClass('primary')}>
              Open the job
            </a>
            <button type="button" className={buttonClass('secondary')} onClick={() => currentUpload.dismissDone()}>
              {replacement ? 'Done' : 'Upload another'}
            </button>
          </div>
        </div>
      </Panel>
    </div>
  )
}

/** This tab's upload: running, paused, or saved from before a reload. */
export function PendingUploadPanel({ snap, pending, onAuthLost }: { snap: UploadSnapshot; pending: PendingUpload; onAuthLost: () => void }) {
  const id = useId()
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelFailed, setCancelFailed] = useState(false)
  const { phase, file } = snap
  const busy = isBusyPhase(phase)
  const replacement = pending.replaceLessonId !== undefined
  const jobHref = routeHash({ view: 'job', id: pending.jobId })

  const resumeWith = (f: File | null) => {
    if (!f) return
    const match = pendingFileMatch(pending, f)
    if (match === 'no') {
      setError(`That isn't the same file. Choose ${pending.filename} (${formatBytes(pending.size)}).`)
      return
    }
    if (match === 'date' && !window.confirm(DATE_MISMATCH_QUESTION)) return
    setError(null)
    currentUpload.resume(f)
  }

  const discard = async () => {
    if (!window.confirm('Discard this upload? The server deletes what was sent and frees the slug.')) return
    setCancelling(true)
    setError(null)
    try {
      await currentUpload.cancel(pending.uploadId)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onAuthLost()
      setError(`Couldn't discard it: ${errorText(err)}`)
      setCancelFailed(true)
    } finally {
      setCancelling(false)
    }
  }

  const forgetHere = () => {
    const ok = window.confirm(
      'Forget this upload in this browser only? It stays on the server, holding its slug and one of the two upload slots, until it is continued or cancelled from its job page, or the server removes it 48 hours after its last chunk.',
    )
    if (ok) currentUpload.forget()
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Panel title={busy ? 'Uploading' : 'Unfinished upload'}>
        <div className="space-y-4 text-sm">
          {/* a file name often has no spaces: let it break rather than run out of the panel */}
          <p className="[overflow-wrap:anywhere]">
            {replacement ? <span className="text-muted">New video of </span> : null}
            <span className="font-semibold">{pending.title || (replacement ? 'the lesson' : 'New lesson')}</span>
            <span className="text-muted">
              {' '}
              · {pending.filename} · {formatBytes(pending.size)} · {pending.chunks} chunks of {formatBytes(pending.chunkSize)}
            </span>
          </p>

          <UploadProgressView snap={snap} />

          {busy ? (
            <div className="space-y-3">
              {phase.kind === 'finishing' ? null : (
                <button type="button" className={buttonClass('secondary')} onClick={() => currentUpload.pause()}>
                  Pause
                </button>
              )}
              <p className="text-muted">
                The upload keeps going while you use the rest of the dashboard
                {replacement ? '' : ', so you can add the board examples on '}
                {replacement ? (
                  '. '
                ) : (
                  <>
                    <a href={jobHref} className="font-semibold text-brand-ink underline-offset-2 hover:underline">
                      its job page
                    </a>{' '}
                    meanwhile.{' '}
                  </>
                )}
                Closing or reloading this tab pauses it.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {file && fileMatchesPending(pending, file) ? (
                <button type="button" className={buttonClass('primary')} disabled={cancelling} onClick={() => currentUpload.resume()}>
                  Continue the upload
                </button>
              ) : (
                <Field
                  label="Choose the same file to continue"
                  htmlFor={`${id}-resume`}
                  hint={`Only the chunks the server is missing are sent. Expected: ${pending.filename}, ${formatBytes(pending.size)}.`}
                >
                  <FileInput
                    id={`${id}-resume`}
                    disabled={cancelling}
                    onChange={(e) => {
                      resumeWith(e.target.files?.[0] ?? null)
                      e.target.value = ''
                    }}
                  />
                </Field>
              )}
              {error ? <Notice tone="error">{error}</Notice> : null}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
                <button type="button" className={buttonClass('danger-outline', 'sm')} disabled={cancelling} onClick={() => void discard()}>
                  {cancelling ? 'Discarding…' : 'Discard this upload'}
                </button>
                {cancelFailed ? (
                  <button type="button" className={buttonClass('ghost', 'sm')} disabled={cancelling} onClick={forgetHere}>
                    Forget it in this browser only
                  </button>
                ) : null}
                <a href={jobHref} className="text-sm font-semibold text-brand-ink underline-offset-2 hover:underline">
                  Open its job
                </a>
              </div>
            </div>
          )}
        </div>
      </Panel>
    </div>
  )
}

/** Shown instead of a form while this tab holds another upload (one upload at a time per tab). */
export function OtherUploadNotice({ title, pending }: { title: string; pending: PendingUpload }) {
  const replacement = pending.replaceLessonId !== undefined
  return (
    <div className="mx-auto max-w-2xl">
      <Panel title={title}>
        <div className="space-y-3 text-sm">
          <Notice>
            This tab already has an upload: {replacement ? 'the new video of ' : ''}
            <span className="font-semibold">{pending.title || pending.filename}</span>. One upload runs at a time per tab, so finish or discard it first.
          </Notice>
          <a href={uploadHome(pending.replaceLessonId)} className={buttonClass('primary')}>
            Go to that upload
          </a>
        </div>
      </Panel>
    </div>
  )
}

/**
 * The upload, seen from any page other than the two that show it in full (its own page: New lesson,
 * or Replace a video for the lesson whose video it replaces; and the upload's job page): progress
 * while it runs, a reminder while it is paused or unfinished, and a link to the job once it is queued
 * (to Jobs, on every page, when it was queued after a sign-out). A rounded box at the top of the
 * page's column, under the shell's header (AdminShell.tsx).
 */
export function UploadStrip({ route }: { route: Route }) {
  const snap = useCurrentUpload()
  const { pending, phase, progress, eta } = snap
  // the shell (signed in) always shows this strip: check an upload saved before a reload is still unfinished
  useEffect(() => {
    void currentUpload.checkSaved()
  }, [])

  if (phase.kind === 'done') {
    if (onUploadHome(route, phase.replaceLessonId) || (route.view === 'job' && route.id === phase.jobId)) return null
    return (
      <Strip tone="success">
        <span className="min-w-0">
          Uploaded {phase.replaceLessonId ? 'the new video of ' : ''}
          <span className="font-semibold">{phase.title || 'the recording'}</span>. It is queued for the pipeline.
        </span>
        <a href={routeHash({ view: 'job', id: phase.jobId })} className="font-semibold text-brand-ink underline-offset-2 hover:underline">
          Open the job
        </a>
        <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => currentUpload.dismissDone()}>
          Dismiss
        </button>
      </Strip>
    )
  }

  // its final check ran on through a sign-out: no title or job, since someone else may be signed in now.
  // On every page, its own too, since that page has just gone from "checking" back to an empty form.
  if (phase.kind === 'queuedAfterSignOut') {
    return (
      <Strip tone="success">
        <span className="min-w-0">An upload that was being checked when the account signed out is now queued for the pipeline.</span>
        {route.view === 'jobs' ? null : (
          <a href={routeHash({ view: 'jobs' })} className="font-semibold text-brand-ink underline-offset-2 hover:underline">
            Open Jobs
          </a>
        )}
        <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => currentUpload.dismissDone()}>
          Dismiss
        </button>
      </Strip>
    )
  }

  if (!pending || onUploadHome(route, pending.replaceLessonId) || (route.view === 'job' && route.id === pending.jobId)) return null
  const title = pending.title || pending.filename
  const what = pending.replaceLessonId ? 'the new video of ' : ''
  const home = uploadHome(pending.replaceLessonId)
  const busy = isBusyPhase(phase)
  const pct = progress ? progress.done / progress.total : null

  if (busy) {
    return (
      <Strip tone="brand">
        <span className="min-w-0">
          {phase.kind === 'finishing' ? `Checking the upload of ${what}` : `Uploading ${what}`}
          <span className="font-semibold">{title}</span>
          {phase.kind === 'uploading' && pct !== null ? `: ${Math.floor(pct * 100)}%${eta ? ` · ${eta}` : ''}` : ''}
        </span>
        {pct !== null ? (
          <span className="w-32 shrink-0 sm:w-48">
            <ProgressBar value={pct} label="Upload progress" thin />
          </span>
        ) : null}
        <a href={home} className="font-semibold text-brand-ink underline-offset-2 hover:underline">
          Details
        </a>
      </Strip>
    )
  }

  const stopped = phase.kind === 'paused' && phase.message !== null
  return (
    <Strip tone={stopped ? 'warning' : 'neutral'}>
      <span className="min-w-0">
        {stopped ? 'Upload stopped: ' : 'Unfinished upload: '}
        {what}
        <span className="font-semibold">{title}</span>
        {pct !== null ? ` (${Math.floor(pct * 100)}%)` : ''}
      </span>
      <a href={home} className="font-semibold text-brand-ink underline-offset-2 hover:underline">
        {stopped ? 'See why' : 'Continue it'}
      </a>
    </Strip>
  )
}

function Strip({ tone, children }: { tone: 'brand' | 'success' | 'warning' | 'neutral'; children: ReactNode }) {
  const tones = {
    brand: 'bg-brand-50',
    success: 'bg-success-soft',
    warning: 'bg-warning-soft',
    neutral: 'bg-surface-2',
  } as const
  return (
    <div className={cx('rounded-xl border border-line text-sm text-ink', tones[tone])}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2">{children}</div>
    </div>
  )
}
