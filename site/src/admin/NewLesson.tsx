/**
 * New lesson: choose where it goes (a unit and one of its coming-soon lessons, or the end of the
 * unit), check the title, summary and slug, pick the raw recording and upload it in chunks. The
 * job then waits in the queue for the pipeline worker.
 *
 * The upload runs in currentUpload.ts, not in this page, so going to Jobs or the job's page
 * doesn't stop it (the header follows its progress). A reload loses nothing either: the upload's
 * ids stay in localStorage, and picking the same file again sends only the chunks the server is
 * missing. The job's page can continue it as well, from this browser or another one.
 */
import { useId, useMemo, useState } from 'react'
import { mcv4u } from '../content/mcv4u/course'
import { buttonClass, cx, inputClass } from '../components/progress/styles'
import { ApiError } from '../lib/api'
import { adminApi, errorText } from './adminApi'
import { currentUpload, useCurrentUpload } from './currentUpload'
import { formatBytes } from './jobs'
import { Field, FileInput, Notice, Panel } from './parts'
import { END_OF_UNIT, SUMMARY_MAX, TITLE_MAX, checkSlug, lessonIdFor, slotOptions, slugify, unitOptions } from './slots'
import type { Job } from './types'
import { ALLOWED_EXTENSIONS, DATE_MISMATCH_QUESTION, fileMatchesPending, isAllowedVideo, pendingFileMatch, type PendingUpload } from './upload'
import { UploadProgressView } from './UploadViews'
import { holdsSlug, isBusyPhase, type UploadSnapshot } from './uploadSession'

const INITIAL_SLOT = slotOptions(mcv4u.units[0])[0] ?? { value: END_OF_UNIT, lesson: null }

export function NewLesson({ onAuthLost }: { onAuthLost: () => void }) {
  const snap = useCurrentUpload()
  if (snap.phase.kind === 'done') return <Uploaded jobId={snap.phase.jobId} title={snap.phase.title} />
  if (snap.pending) return <PendingUploadPanel snap={snap} pending={snap.pending} onAuthLost={onAuthLost} />
  return <NewLessonForm starting={snap.phase.kind === 'starting'} onAuthLost={onAuthLost} />
}

function Uploaded({ jobId, title }: { jobId: string; title: string }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Panel title="Uploaded">
        <div className="space-y-4 text-sm">
          <Notice tone="success">{title ? <span className="font-semibold">{title}</span> : 'The recording'} is on the server and queued for the pipeline.</Notice>
          <p className="text-muted">While it waits, add the board examples on the job page so SymPy checks them in the same run.</p>
          <div className="flex flex-wrap gap-2">
            <a href={`#/jobs/${jobId}`} className={buttonClass('primary')}>
              Open the job
            </a>
            <button type="button" className={buttonClass('secondary')} onClick={() => currentUpload.dismissDone()}>
              Upload another
            </button>
          </div>
        </div>
      </Panel>
    </div>
  )
}

/** This tab's upload: running, paused, or saved from before a reload. */
function PendingUploadPanel({ snap, pending, onAuthLost }: { snap: UploadSnapshot; pending: PendingUpload; onAuthLost: () => void }) {
  const id = useId()
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelFailed, setCancelFailed] = useState(false)
  const { phase, file } = snap
  const busy = isBusyPhase(phase)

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
          <p>
            <span className="font-semibold">{pending.title || 'New lesson'}</span>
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
                The upload keeps going while you use the rest of the dashboard, so you can add the board examples on{' '}
                <a href={`#/jobs/${pending.jobId}`} className="font-semibold text-brand-ink underline-offset-2 hover:underline">
                  its job page
                </a>{' '}
                meanwhile. Closing or reloading this tab pauses it.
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
                <a href={`#/jobs/${pending.jobId}`} className="text-sm font-semibold text-brand-ink underline-offset-2 hover:underline">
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

interface StartError {
  message: string
  /** jobs that hold the slug or an upload slot, to continue or cancel */
  blockers: Pick<Job, 'id' | 'title' | 'slug'>[]
}

/** On job_exists or too_many_uploads: the open jobs in the way, so the message can link to them. */
async function findBlockers(err: unknown, slug: string): Promise<StartError['blockers']> {
  if (!(err instanceof ApiError) || (err.code !== 'job_exists' && err.code !== 'too_many_uploads')) return []
  try {
    const jobs = await adminApi.jobs()
    return err.code === 'job_exists' ? jobs.filter((j) => j.slug === slug && holdsSlug(j.status)) : jobs.filter((j) => j.status === 'uploading')
  } catch {
    return []
  }
}

function NewLessonForm({ starting, onAuthLost }: { starting: boolean; onAuthLost: () => void }) {
  const id = useId()
  const units = useMemo(() => unitOptions(mcv4u), [])
  const [unitId, setUnitId] = useState(units[0]?.id ?? '')
  const unit = mcv4u.units.find((u) => u.id === unitId)
  const slots = useMemo(() => slotOptions(unit), [unit])
  const [slot, setSlot] = useState(INITIAL_SLOT.value)
  const [title, setTitle] = useState(INITIAL_SLOT.lesson?.title ?? '')
  const [summary, setSummary] = useState(INITIAL_SLOT.lesson?.summary ?? '')
  const [slug, setSlug] = useState(INITIAL_SLOT.lesson?.slug ?? '')
  // a coming-soon slot's slug is its id's last part, so a title edit doesn't change it
  const [slugEdited, setSlugEdited] = useState(INITIAL_SLOT.lesson !== null)
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)
  const [startError, setStartError] = useState<StartError | null>(null)
  const busy = starting

  const slugCheck = checkSlug(mcv4u, unitId, slot, slug)
  const titleError = title.trim() === '' ? 'Enter a title.' : title.trim().length > TITLE_MAX ? `At most ${TITLE_MAX} characters.` : null
  const summaryError = summary.trim() === '' ? 'Enter a one or two sentence summary.' : summary.trim().length > SUMMARY_MAX ? `At most ${SUMMARY_MAX} characters.` : null
  const formOk = !slugCheck.error && !titleError && !summaryError && file !== null && !fileError

  const chooseUnit = (next: string) => {
    setUnitId(next)
    const first = slotOptions(mcv4u.units.find((u) => u.id === next))[0]
    chooseSlot(first?.value ?? END_OF_UNIT, first?.lesson ?? null)
  }

  const chooseSlot = (value: string, lesson = slots.find((s) => s.value === value)?.lesson ?? null) => {
    setSlot(value)
    setTitle(lesson?.title ?? '')
    setSummary(lesson?.summary ?? '')
    setSlug(lesson?.slug ?? '')
    setSlugEdited(lesson !== null)
  }

  const changeTitle = (next: string) => {
    setTitle(next)
    if (!slugEdited) setSlug(slugify(next))
  }

  const chooseFile = (f: File | null) => {
    setFile(f)
    setFileError(f && !isAllowedVideo(f.name) ? `Choose a ${ALLOWED_EXTENSIONS.join(', ')} file.` : f && f.size === 0 ? 'That file is empty.' : null)
  }

  const start = async () => {
    setTouched(true)
    if (!formOk || !file) return
    setStartError(null)
    try {
      // resolves once the whole upload has run; by then this form has given way to the upload panel
      await currentUpload.start({ filename: file.name, size: file.size, unitId, slug, title: title.trim(), summary: summary.trim() }, file)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onAuthLost()
      const message = errorText(err)
      setStartError({ message, blockers: [] })
      const blockers = await findBlockers(err, slug)
      if (blockers.length > 0) setStartError({ message, blockers })
    }
  }

  const unitSlug = unit?.slug ?? ''
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Panel title="New lesson">
        <form
          className="space-y-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void start()
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Unit" htmlFor={`${id}-unit`}>
              <select id={`${id}-unit`} className={inputClass} value={unitId} onChange={(e) => chooseUnit(e.target.value)} disabled={busy}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Slot" htmlFor={`${id}-slot`} hint="A coming-soon lesson is replaced by the new one.">
              <select id={`${id}-slot`} className={inputClass} value={slot} onChange={(e) => chooseSlot(e.target.value)} disabled={busy}>
                {slots.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Title" htmlFor={`${id}-title`} error={touched ? titleError : null}>
            <input
              id={`${id}-title`}
              className={inputClass}
              value={title}
              maxLength={TITLE_MAX}
              onChange={(e) => changeTitle(e.target.value)}
              aria-invalid={touched && titleError ? true : undefined}
              disabled={busy}
            />
          </Field>

          <Field label="Summary" htmlFor={`${id}-summary`} hint="One or two sentences for the course page." error={touched ? summaryError : null}>
            <textarea
              id={`${id}-summary`}
              className={cx(inputClass, 'min-h-20 py-2.5')}
              value={summary}
              maxLength={SUMMARY_MAX}
              rows={3}
              onChange={(e) => setSummary(e.target.value)}
              aria-invalid={touched && summaryError ? true : undefined}
              disabled={busy}
            />
          </Field>

          <Field
            label="Slug"
            htmlFor={`${id}-slug`}
            error={touched || slug !== '' ? slugCheck.error : null}
            hint={
              <>
                Lesson id <code className="font-mono">{lessonIdFor(unitId, slug || '…')}</code> · address /course/{mcv4u.slug}/{unitSlug}/{slug || '…'}
              </>
            }
          >
            <input
              id={`${id}-slug`}
              className={cx(inputClass, 'font-mono')}
              value={slug}
              maxLength={60}
              spellCheck={false}
              autoCapitalize="none"
              onChange={(e) => {
                setSlug(e.target.value.toLowerCase())
                setSlugEdited(true)
              }}
              aria-invalid={(touched || slug !== '') && slugCheck.error ? true : undefined}
              disabled={busy}
            />
          </Field>
          {slugCheck.warning ? <Notice tone="warning">{slugCheck.warning}</Notice> : null}

          <Field
            label="Raw recording"
            htmlFor={`${id}-file`}
            error={fileError ?? (touched && !file ? 'Choose the recording.' : null)}
            hint={file ? `${file.name} · ${formatBytes(file.size)}` : `${ALLOWED_EXTENSIONS.join(', ')}, up to 2 GB. It goes up in 32 MB chunks; a dropped connection resumes.`}
          >
            <FileInput id={`${id}-file`} disabled={busy} onChange={(e) => chooseFile(e.target.files?.[0] ?? null)} />
          </Field>

          {startError ? (
            <Notice tone="error">
              {startError.message}
              {startError.blockers.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                  {startError.blockers.map((j) => (
                    <li key={j.id}>
                      <a href={`#/jobs/${j.id}`} className="font-semibold underline underline-offset-2">
                        {j.title || j.slug || 'Untitled'}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </Notice>
          ) : null}

          <button type="submit" className={buttonClass('primary')} disabled={busy}>
            {starting ? 'Starting…' : 'Upload and queue'}
          </button>
        </form>
      </Panel>
    </div>
  )
}
