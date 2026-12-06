/**
 * One job: where it stands, the recording's upload while it is unfinished (JobUploadPanel), the
 * preview with its transcript, the board examples and their SymPy
 * results, the autocut decisions, the chapters and callouts, the log, and Approve / Reject.
 * Refreshes every 10 s; the forms keep their own drafts, so a refresh never loses typing.
 *
 * A replacement job (a new video for a live lesson, job.replaces) shows the re-timing panel
 * (RetimePanel, with the live and the new video side by side) in place of the preview and the
 * chapters and callouts, and Approve waits until the saved re-timing is complete (retimeErrors).
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { buttonClass, cx, inputClass } from '../components/progress/styles'
import { Badge } from '../components/ui/Badge'
import { Spinner } from '../components/ui/Icon'
import { ApiError } from '../lib/api'
import { MEDIA_CROSS_ORIGIN, adminApi, errorText, jobMediaUrl } from './adminApi'
import { AnswersForm } from './AnswersForm'
import { currentUpload } from './currentUpload'
import { formatTime } from './edit'
import { ExtrasEditor } from './ExtrasEditor'
import { JobUploadPanel } from './JobUploadPanel'
import { usePolling, useNow } from './hooks'
import { absoluteTime, canApprove, canEditInputs, canReject, chunksReceived, formatBytes, isWorking, lockedReason, relativeTime } from './jobs'
import { answersCheckText, isDryRun, missingWhy, previewCaption, reviewClosedText } from './jobStatusText'
import { Notice, Panel, StatusBadge, linkClass, summaryClass } from './parts'
import { SAVE_RETIME_FIRST, retimeErrors } from './replace'
import type { ReplaceExtras } from './replaceTypes'
import { autocutDecisions, jobChecks, renderWarning, reportFacts } from './report'
import { RetimePanel, type RetimeState } from './RetimePanel'
import { TranscriptPanel } from './TranscriptPanel'
import type { Extras, Job, Pair } from './types'

export const JOB_POLL_MS = 10_000

/** `onChanged`: after a write (approve, reject, a save), so the shell's jobs list, badge and bell catch up. */
export function JobDetail({ id, onAuthLost, onChanged }: { id: string; onAuthLost: () => void; onChanged?: () => void }) {
  const [job, setJob] = useState<Job | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)
  const inFlight = useRef(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [duration, setDuration] = useState<number | undefined>(undefined)
  const [retime, setRetime] = useState<RetimeState>({ dirty: false, newDurationSec: null })
  const now = useNow()

  const load = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    try {
      setJob(await adminApi.job(id))
      setError(null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onAuthLost()
      if (err instanceof ApiError && err.status === 404) setMissing(true)
      else setError(errorText(err))
    } finally {
      inFlight.current = false
    }
  }, [id, onAuthLost])

  usePolling(() => void load(), JOB_POLL_MS, !missing)
  const refresh = useCallback(() => void load(), [load])

  /** Runs an admin write; a 401 signs out, anything else becomes the thrown message. */
  const write = useCallback(
    async (fn: () => Promise<void>) => {
      try {
        await fn()
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) onAuthLost()
        throw new Error(errorText(err), { cause: err })
      } finally {
        // success or a 409 (the job moved on): either way show the server's current state
        void load()
        onChanged?.()
      }
    },
    [load, onAuthLost, onChanged],
  )

  const getTime = useCallback(() => videoRef.current?.currentTime ?? null, [])
  const seek = useCallback((t: number) => {
    const v = videoRef.current
    if (!v) return
    v.currentTime = t
    v.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    void v.play().catch(() => {})
  }, [])

  if (missing)
    return (
      <Panel title="Job not found">
        <p className="text-body text-muted">
          There is no job with this id. <a href="#/jobs" className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">Back to the jobs</a>
        </p>
      </Panel>
    )
  if (!job)
    return error ? (
      <Notice tone="error">{error}</Notice>
    ) : (
      <div className="flex items-center gap-2 text-sm text-muted">
        <Spinner /> Loading the job…
      </div>
    )

  const has = (name: string) => job.outputs.includes(name)
  const editable = canEditInputs(job.status)
  const lockedWhy = lockedReason(job.status, job.step)
  const decisions = autocutDecisions(job.report)
  const checks = jobChecks(job.report)
  const renderWarn = job.status === 'ready_for_review' ? renderWarning(job.report) : null
  // why an output the job lacks won't come (null while the worker may still make it)
  const noOutput = missingWhy(job, now)
  // published by a dry run: nothing went live, so no word or link says it did
  const dryRun = isDryRun(job)
  const quiet = isWorking(job.status) && job.heartbeatAt !== null ? now - job.heartbeatAt : 0
  const replaces = job.replaces ?? null
  // what still stops Approve on a replacement (the server's approve gate checks the same on the saved times)
  const gate = replaces ? retimeErrors(replaces.base, job.replaceExtras, retime.newDurationSec) : []
  const approveBlockers =
    replaces && retime.dirty && editable && !gate.includes(SAVE_RETIME_FIRST) ? ['Some new times are changed but not saved. Save them first.', ...gate] : gate

  return (
    <div className="space-y-6">
      <div>
        <a href="#/jobs" className={`inline-flex min-h-11 items-center text-body ${linkClass}`}>
          ← All jobs
        </a>
        {/* an h2: the page's h1 is the section's title above it (Jobs) */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className="min-w-0 text-large text-ink [overflow-wrap:anywhere]">
            {replaces ? <span className="text-muted">New video of </span> : null}
            {job.title || job.slug || 'Untitled'}
          </h2>
          <StatusBadge job={job} />
          {replaces ? <Badge tone="outline">Replacement</Badge> : null}
        </div>
        <p className="mt-3 font-mono text-xs text-muted [overflow-wrap:anywhere]">
          {job.lessonId ?? `${job.unitId}.${job.slug}`} · job {job.id}
          {replaces ? ` · ${replaceSummary(replaces)}` : ''}
        </p>
      </div>

      {error ? <Notice tone="warning">Couldn't refresh: {error}</Notice> : null}
      {quiet > 10 * 60_000 ? (
        <Notice tone="warning">
          No word from the worker for {Math.round(quiet / 60_000)} min. After 30 min the server puts the job back in the queue.
        </Notice>
      ) : null}

      {job.status === 'uploading' && job.upload ? <JobUploadPanel job={job} upload={job.upload} onChanged={refresh} onAuthLost={onAuthLost} /> : null}

      {/* grid-cols-1 (minmax(0, 1fr)): an open "Worker result" scrolls inside itself, not past the page */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Status">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] border-t border-line text-sm">
            <Row term="Step">{job.step || '-'}</Row>
            <Row term="Updated">
              <span title={absoluteTime(job.updatedAt)}>{relativeTime(job.updatedAt, now)}</span>
            </Row>
            <Row term="Heartbeat">
              <span title={absoluteTime(job.heartbeatAt)}>{relativeTime(job.heartbeatAt, now)}</span>
            </Row>
            <Row term="Created">{absoluteTime(job.createdAt)}</Row>
            {job.upload ? (
              <Row term="Recording">
                {job.upload.filename || 'unnamed'} · {formatBytes(job.upload.size)} · {chunksReceived(job.upload.receivedCount, job.upload.chunks)}
                {job.upload.sha256 ? <span className="block font-mono text-xs text-muted">sha256 {job.upload.sha256.slice(0, 16)}…</span> : null}
              </Row>
            ) : null}
            <Row term="Summary">{job.summary || '-'}</Row>
            {job.note ? <Row term="Review note">{job.note}</Row> : null}
          </dl>
          <ResultView result={job.result} dryRun={dryRun} />
        </Panel>

        <Panel title="Review">
          {renderWarn ? (
            <div className="mb-3">
              <Notice tone="warning">{renderWarn}</Notice>
            </div>
          ) : null}
          <ReviewActions job={job} write={write} approveBlockers={approveBlockers} />
        </Panel>
      </div>

      {replaces ? (
        <Panel title="New times">
          <RetimePanel
            job={job}
            replaces={replaces}
            editable={editable}
            onSave={(extras: ReplaceExtras) => write(() => adminApi.saveReplaceExtras(job.id, extras))}
            onAuthLost={onAuthLost}
            onState={setRetime}
          />
        </Panel>
      ) : (
        <Panel title="Preview">
          {has('preview.mp4') ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <div className="space-y-2">
                <video
                  ref={videoRef}
                  className="aspect-video w-full rounded-card bg-black"
                  controls
                  preload="metadata"
                  playsInline
                  crossOrigin={MEDIA_CROSS_ORIGIN}
                  poster={has('poster.jpg') ? jobMediaUrl(job.id, 'poster') : undefined}
                  onLoadedMetadata={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : undefined)}
                >
                  <source src={jobMediaUrl(job.id, 'preview')} type="video/mp4" />
                  {has('captions.vtt') ? <track kind="captions" src={jobMediaUrl(job.id, 'captions')} srcLang="en" label="English" default /> : null}
                </video>
                <p className="text-sm text-muted">
                  {previewCaption(job, duration ? formatTime(Math.round(duration)) : null)} Its clock is the final-video time used by chapters and
                  callouts.
                </p>
              </div>
              <div>
                <h3 className="mb-2 text-body font-medium text-ink">Transcript</h3>
                {has('captions.vtt') ? (
                  <TranscriptPanel jobId={job.id} videoRef={videoRef} seek={seek} />
                ) : (
                  <p className="text-sm text-muted">{noOutput === null ? 'No captions yet.' : `No captions: ${noOutput}.`}</p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">{noOutput === null ? 'No preview yet. The worker uploads it when processing finishes.' : `No preview: ${noOutput}.`}</p>
          )}
        </Panel>
      )}

      <Panel title="Board examples">
        <AnswersForm
          initial={job.answers}
          editable={editable}
          lockedWhy={lockedWhy}
          checks={checks}
          missingWhy={noOutput}
          checkText={answersCheckText(job.status)}
          onSave={(pairs: Pair[]) => write(() => adminApi.saveAnswers(job.id, pairs))}
        />
      </Panel>

      {replaces?.mode === 'final' ? null : (
        <Panel title="Autocut decisions">
          {decisions === null ? (
            <p className="text-body text-muted">{noOutput === null ? 'No autocut report yet.' : `No autocut report: ${noOutput}.`}</p>
          ) : decisions.length === 0 ? (
            <p className="text-body text-muted">Autocut made no cuts.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-sm text-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Decision
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Source time
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Reason
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {decisions.map((d, i) => (
                    <tr key={i} className="border-b border-line align-top last:border-b-0">
                      <td className="py-3 pr-3 font-medium">
                        {d.action}
                        {d.speed && d.speed !== 1 ? <span className="block text-xs font-normal text-muted">{d.speed}× speed</span> : null}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs whitespace-nowrap">
                        {d.clip ? <span className="block text-muted">{d.clip}</span> : null}
                        {d.start === null && d.end === null
                          ? d.finalT !== null
                            ? `${formatTime(Math.round(d.finalT))} in the final video`
                            : '-'
                          : `${d.start !== null ? formatTime(d.start) : '?'} to ${d.end !== null ? formatTime(d.end) : '?'}`}
                      </td>
                      <td className="px-3 py-3 text-muted">{d.reason || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <ReportFacts report={job.report} />
        </Panel>
      )}

      {replaces ? (
        replaces.mode === 'final' ? (
          <Panel title="Report">
            <p className="text-body text-muted">A finished video is used as uploaded: no cuts.</p>
            <ReportFacts report={job.report} />
          </Panel>
        ) : null
      ) : (
        <Panel title="Chapters and callouts">
          <ExtrasEditor
            initial={job.extras}
            editable={editable}
            lockedWhy={lockedWhy}
            durationSec={duration}
            hasPreview={has('preview.mp4')}
            missingWhy={noOutput}
            getTime={getTime}
            seek={seek}
            onSave={(extras: Extras) => write(() => adminApi.saveExtras(job.id, extras))}
          />
        </Panel>
      )}

      <Panel title="Log">
        <LogTail lines={job.log ?? []} />
      </Panel>
    </div>
  )
}

/** "finished video, used as is · captions new · poster kept" */
function replaceSummary(r: NonNullable<Job['replaces']>): string {
  const mode = r.mode === 'final' ? 'finished video, used as is' : 'raw recording, cut automatically'
  return `${mode} · captions ${r.captions === 'keep' ? 'kept' : 'new'} · poster ${r.poster === 'keep' ? 'kept' : 'new'}`
}

/**
 * One fact: the term and its value. `lines`: rows divided by 1 px lines (the Status panel, whose
 * list opens with a line). `stack`: below sm the term sits above its value, for long unbreakable
 * terms (report.json keys).
 */
function Row({ term, stack = false, lines = true, children }: { term: string; stack?: boolean; lines?: boolean; children: ReactNode }) {
  return (
    <>
      <dt className={cx('pr-4 text-muted', lines && 'border-b border-line py-2', stack && '[overflow-wrap:anywhere] max-sm:not-first:mt-2')}>{term}</dt>
      <dd className={cx('min-w-0 text-ink [overflow-wrap:anywhere]', lines && 'border-b border-line py-2')}>{children}</dd>
    </>
  )
}

/**
 * The worker's result: the lesson's address once it is live, and the whole result to read. A dry
 * run's result names the address the lesson would have (worker.py), but nothing is there, so it is
 * left out.
 */
function ResultView({ result, dryRun }: { result: Record<string, unknown> | null; dryRun: boolean }) {
  if (!result) return null
  const url = dryRun ? undefined : [result.url, result.lessonUrl].find((v): v is string => typeof v === 'string' && /^https:\/\//.test(v))
  return (
    <div className="mt-4 space-y-2 text-sm">
      {dryRun ? <Notice tone="warning">Dry run: nothing was published.</Notice> : null}
      {url ? (
        <p className="[overflow-wrap:anywhere]">
          Lesson:{' '}
          <a href={url} target="_blank" rel="noreferrer" className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
            {url}
          </a>
        </p>
      ) : null}
      <details>
        <summary className={summaryClass}>Worker result</summary>
        <pre className="mt-2 max-h-64 overflow-auto rounded-xl border border-line bg-surface-2 p-3 font-mono text-xs">{JSON.stringify(result, null, 2)}</pre>
      </details>
    </div>
  )
}

function ReportFacts({ report }: { report: Record<string, unknown> | null }) {
  if (!report) return null
  const facts = reportFacts(report)
  return (
    <details className="mt-4 border-t border-line pt-1">
      <summary className={summaryClass}>Full report.json</summary>
      {facts.length > 0 ? (
        // one column below sm: keys like autocut.fastForwardedSeconds would leave the value column a sliver
        <dl className="mt-2 grid grid-cols-1 gap-x-4 text-xs sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-y-1">
          {facts.map(([k, v]) => (
            <Row key={k} term={k} stack lines={false}>
              <span className="font-mono">{v}</span>
            </Row>
          ))}
        </dl>
      ) : null}
      <pre className="mt-2 max-h-96 overflow-auto rounded-xl border border-line bg-surface-2 p-3 font-mono text-xs">{JSON.stringify(report, null, 2)}</pre>
    </details>
  )
}

function LogTail({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLPreElement>(null)
  const last = lines.length > 0 ? lines[lines.length - 1] : ''
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines.length, last])
  if (lines.length === 0) return <p className="text-body text-muted">Nothing logged yet.</p>
  return (
    <pre ref={ref} className="max-h-96 overflow-auto rounded-xl border border-line bg-surface-2 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
      {lines.join('\n')}
    </pre>
  )
}

function ReviewActions({
  job,
  write,
  approveBlockers = [],
}: {
  job: Job
  write: (fn: () => Promise<void>) => Promise<void>
  /** a replacement job: why Approve has to wait (empty: it can be approved) */
  approveBlockers?: string[]
}) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const approve = canApprove(job.status)
  const reject = canReject(job.status)
  // an error stays up while the job moves on (a reject the worker's claim beat), and clears once the
  // job is ready for a decision again
  const actionable = approve || reject
  const lastStatus = useRef(job.status)
  useEffect(() => {
    if (lastStatus.current !== job.status && actionable) setError(null)
    lastStatus.current = job.status
  }, [job.status, actionable])

  const act = async (kind: 'approve' | 'reject') => {
    const replacing = job.replaces != null
    const question =
      kind === 'approve'
        ? replacing
          ? `Approve the new video of "${job.title}"? The worker then publishes it, and the lesson plays it with the new times.`
          : `Approve "${job.title}"? The worker then builds the lesson and publishes it.`
        : `Reject "${job.title}"? The job stops here; upload the ${replacing ? 'video' : 'recording'} again to retry.`
    if (!window.confirm(question)) return
    setBusy(kind)
    setError(null)
    const from = job.status
    try {
      await write(() => (kind === 'approve' ? adminApi.approve(job.id, note) : adminApi.reject(job.id, note)))
      setNote('')
      // the recording is gone: this tab's "Uploaded" notice or saved upload for the job is stale now
      if (kind === 'reject') currentUpload.jobClosed(job.id)
    } catch (err) {
      const cause = err instanceof Error ? err.cause : undefined
      if (kind === 'reject' && from === 'queued' && cause instanceof ApiError && cause.status === 409) {
        setError('The worker took the job before the reject arrived. Reject it once it is ready for review.')
        return
      }
      setError(err instanceof Error ? err.message : 'That failed.')
    } finally {
      setBusy(null)
    }
  }

  if (!approve && !reject) {
    return (
      <div className="space-y-3">
        <p className="text-body text-muted">{reviewClosedText(job)}</p>
        {error ? <Notice tone="error">{error}</Notice> : null}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <p className="text-body text-muted">
        {approve
          ? job.replaces
            ? 'Watch the preview, check the new times below and save them, then approve to publish, or reject.'
            : 'Watch the preview, check the SymPy results and the cuts, then approve to publish, or reject.'
          : job.status === 'queued'
            ? 'Waiting for the worker. Approve opens once it has processed the recording; reject now if this is the wrong recording (the server deletes it).'
            : "The pipeline failed. Read the log, then reject the job and upload the recording again if it can't be fixed."}
      </p>
      <div>
        <label htmlFor={`note-${job.id}`} className="mb-1.5 block text-sm font-medium text-ink">
          Note (optional)
        </label>
        <textarea
          id={`note-${job.id}`}
          className={cx(inputClass, 'min-h-20 py-2 text-sm')}
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      {approve && approveBlockers.length > 0 ? (
        <Notice tone="warning">
          <p className="font-medium">Approve opens once the re-timing is complete:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {approveBlockers.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </Notice>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="flex flex-wrap gap-3">
        {approve ? (
          <button type="button" className={buttonClass('primary')} disabled={busy !== null || approveBlockers.length > 0} onClick={() => void act('approve')}>
            {busy === 'approve' ? 'Approving…' : 'Approve'}
          </button>
        ) : null}
        {reject ? (
          <button type="button" className={buttonClass('danger-outline')} disabled={busy !== null} onClick={() => void act('reject')}>
            {busy === 'reject' ? 'Rejecting…' : 'Reject'}
          </button>
        ) : null}
      </div>
    </div>
  )
}
