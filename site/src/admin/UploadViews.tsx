/**
 * Pieces that show this tab's upload (currentUpload.ts): its progress block, used by New lesson
 * and by the job's page, and the strip under the header that follows it on every other page.
 */
import type { ReactNode } from 'react'
import { buttonClass, cx } from '../components/progress/styles'
import { errorText } from './adminApi'
import { currentUpload, useCurrentUpload } from './currentUpload'
import { formatBytes, type Route } from './jobs'
import { Notice, ProgressBar } from './parts'
import { MAX_CHUNK_RETRIES } from './upload'
import { isBusyPhase, type UploadSnapshot } from './uploadSession'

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

/**
 * The upload, seen from any page other than the two that show it in full (New lesson and the
 * upload's own job page): progress while it runs, a reminder while it is paused or unfinished,
 * and a link to the job once it is queued.
 */
export function UploadStrip({ route }: { route: Route }) {
  const snap = useCurrentUpload()
  const { pending, phase, progress, eta } = snap
  if (route.view === 'new') return null

  if (phase.kind === 'done') {
    if (route.view === 'job' && route.id === phase.jobId) return null
    return (
      <Strip tone="success">
        <span className="min-w-0">
          Uploaded <span className="font-semibold">{phase.title || 'the recording'}</span>. It is queued for the pipeline.
        </span>
        <a href={`#/jobs/${phase.jobId}`} className="font-semibold text-brand-ink underline-offset-2 hover:underline">
          Open the job
        </a>
        <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => currentUpload.dismissDone()}>
          Dismiss
        </button>
      </Strip>
    )
  }

  if (!pending || (route.view === 'job' && route.id === pending.jobId)) return null
  const title = pending.title || pending.filename
  const busy = isBusyPhase(phase)
  const pct = progress ? progress.done / progress.total : null

  if (busy) {
    return (
      <Strip tone="brand">
        <span className="min-w-0">
          {phase.kind === 'finishing' ? 'Checking the upload of ' : 'Uploading '}
          <span className="font-semibold">{title}</span>
          {phase.kind === 'uploading' && pct !== null ? `: ${Math.floor(pct * 100)}%${eta ? ` · ${eta}` : ''}` : ''}
        </span>
        {pct !== null ? (
          <span className="w-32 shrink-0 sm:w-48">
            <ProgressBar value={pct} label="Upload progress" thin />
          </span>
        ) : null}
        <a href="#/new" className="font-semibold text-brand-ink underline-offset-2 hover:underline">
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
        <span className="font-semibold">{title}</span>
        {pct !== null ? ` (${Math.floor(pct * 100)}%)` : ''}
      </span>
      <a href="#/new" className="font-semibold text-brand-ink underline-offset-2 hover:underline">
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
    <div className={cx('border-b border-line text-sm text-ink', tones[tone])}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2">{children}</div>
    </div>
  )
}
