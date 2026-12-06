/**
 * The recording of a job that is still uploading. When this tab is sending it: its progress (the
 * rest of the job page, board examples included, can be used meanwhile). Otherwise, whether it
 * was started in another browser or this one forgot it: continue it here by choosing the same
 * file (only the chunks the server is missing are sent; with every chunk up, none is, and the
 * server's final check of the whole file runs). Either way it can be cancelled, which makes the
 * server delete what was sent and frees the slug and the upload slot.
 */
import { useEffect, useId, useState } from 'react'
import { buttonClass } from '../components/progress/styles'
import { ApiError } from '../lib/api'
import { errorText } from './adminApi'
import { currentUpload, useCurrentUpload } from './currentUpload'
import { chunksReceived, formatBytes } from './jobs'
import { Field, FileInput, Notice, Panel } from './parts'
import type { Job, JobUpload } from './types'
import { DATE_MISMATCH_QUESTION, fileMatchesPending, pendingFileMatch } from './upload'
import { UploadProgressView } from './UploadViews'
import { isBusyPhase, matchJobUpload, pendingFromJob } from './uploadSession'

export function JobUploadPanel({
  job,
  upload,
  onChanged,
  onAuthLost,
}: {
  job: Job
  upload: JobUpload
  /** reload the job (its status changed: the upload finished or was cancelled) */
  onChanged: () => void
  onAuthLost: () => void
}) {
  const id = useId()
  const snap = useCurrentUpload()
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const { pending, phase, file } = snap
  const mine = pending?.uploadId === upload.id
  const busy = isBusyPhase(phase)
  const finishedHere = phase.kind === 'done' && phase.jobId === job.id

  // this tab just finished it: show the job's new status now rather than at the next poll
  useEffect(() => {
    if (!finishedHere) return
    currentUpload.dismissDone()
    onChanged()
  }, [finishedHere, onChanged])

  /** A file picked for an upload this tab isn't holding (another browser started it, or this one forgot it). */
  const continueWith = (f: File) => {
    const match = matchJobUpload(upload, f)
    if (match === 'no') {
      setError(`That isn't the same file. This upload is ${upload.filename || 'a recording'}, ${formatBytes(upload.size)} (${upload.size} bytes).`)
      return
    }
    if (match === 'size' && !window.confirm(`That file is the right size but has a different name (the upload is "${upload.filename}"). Continue with it?`)) return
    if (
      pending &&
      !window.confirm(
        `This browser has another unfinished upload saved ("${pending.title || pending.filename}"). Continue this one instead? The other stays on the server; continue or cancel it from its own job page.`,
      )
    )
      return
    const p = pendingFromJob(job, upload, f)
    if (!p) {
      setError("The server's details for this upload don't add up, so it can't be continued. Cancel it and upload the recording again.")
      return
    }
    setError(null)
    if (!currentUpload.continueUpload(p, f)) setError('Another upload is running in this tab. Wait for it to finish, or pause it, first.')
  }

  /** A file picked for this tab's own paused upload (the page was reloaded, so the file was lost). */
  const resumeWith = (f: File) => {
    const match = pending ? pendingFileMatch(pending, f) : 'same'
    if (pending && match === 'no') {
      setError(`That isn't the same file. Choose ${pending.filename} (${formatBytes(pending.size)}).`)
      return
    }
    if (match === 'date' && !window.confirm(DATE_MISMATCH_QUESTION)) return
    setError(null)
    currentUpload.resume(f)
  }

  const cancel = async () => {
    if (!window.confirm('Cancel this upload? The server deletes what was sent of the recording, rejects this job and frees the slug.')) return
    setCancelling(true)
    setError(null)
    try {
      await currentUpload.cancel(upload.id)
      onChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onAuthLost()
      setError(`Couldn't cancel it: ${errorText(err)}`)
    } finally {
      setCancelling(false)
    }
  }

  const otherRunning = busy && !mine
  // every chunk is on the server (the other browser stopped before, or during, the final check):
  // continuing sends nothing and asks the server to check the whole file (uploadSession.ts, run)
  const allUp = upload.chunks > 0 && upload.receivedCount >= upload.chunks

  return (
    <Panel title="Recording upload">
      <div className="space-y-4 text-sm">
        {mine ? (
          <>
            {busy ? (
              <p className="text-muted">
                Sending from this tab. It keeps going while you use the rest of the dashboard; closing or reloading the tab pauses it.
              </p>
            ) : null}
            <UploadProgressView snap={snap} />
          </>
        ) : (
          // a file name often has no spaces: let it break rather than run out of the panel
          <p className="[overflow-wrap:anywhere]">
            {chunksReceived(upload.receivedCount, upload.chunks)} of {upload.filename || 'the recording'} ({formatBytes(upload.size)}){' '}
            {upload.receivedCount === 1 ? 'is' : 'are'} on the server.
            <span className="text-muted">
              {' '}
              {otherRunning
                ? 'This tab is sending another upload; continue this one once that finishes or is paused.'
                : allUp
                  ? "Only the server's final check of the whole file is left. To run it from this browser, choose the same file. Nothing more is sent."
                  : 'To continue from this browser, choose the same file. Only the chunks the server is missing are sent.'}
            </span>
          </p>
        )}

        {mine && busy ? (
          phase.kind === 'finishing' ? null : (
            <button type="button" className={buttonClass('secondary')} onClick={() => currentUpload.pause()}>
              Pause
            </button>
          )
        ) : mine && file && pending && fileMatchesPending(pending, file) ? (
          <button type="button" className={buttonClass('primary')} disabled={cancelling} onClick={() => currentUpload.resume()}>
            Continue the upload
          </button>
        ) : otherRunning ? null : (
          <Field label="Choose the same file to continue" htmlFor={`${id}-file`} hint={`Expected: ${upload.filename || 'the recording'}, ${formatBytes(upload.size)}.`}>
            <FileInput
              id={`${id}-file`}
              disabled={cancelling}
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) (mine ? resumeWith : continueWith)(f)
              }}
            />
          </Field>
        )}

        {error ? <Notice tone="error">{error}</Notice> : null}

        {mine && phase.kind === 'finishing' ? null : (
          <div className="border-t border-line pt-3">
            <button type="button" className={buttonClass('danger-outline', 'sm')} disabled={cancelling} onClick={() => void cancel()}>
              {cancelling ? 'Cancelling…' : 'Cancel this upload'}
            </button>
          </div>
        )}
      </div>
    </Panel>
  )
}
