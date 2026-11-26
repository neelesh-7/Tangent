/**
 * New lesson: choose where it goes (a unit and one of its coming-soon lessons, or the end of the
 * unit), check the title, summary and slug, pick the raw recording and upload it in chunks. The
 * job then waits in the queue for the pipeline worker.
 *
 * The upload runs in currentUpload.ts, not in this page, so going to Jobs or the job's page
 * doesn't stop it (the header follows its progress). A reload loses nothing either: the upload's
 * ids stay in localStorage, and picking the same file again sends only the chunks the server is
 * missing. The job's page can continue it as well, from this browser or another one. The panels
 * that show a running or finished upload are shared with Replace a video (UploadViews.tsx).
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
import { ALLOWED_EXTENSIONS, isAllowedVideo } from './upload'
import { OtherUploadNotice, PendingUploadPanel, UploadedPanel } from './UploadViews'
import { holdsSlug } from './uploadSession'

const INITIAL_SLOT = slotOptions(mcv4u.units[0])[0] ?? { value: END_OF_UNIT, lesson: null }

export function NewLesson({ onAuthLost }: { onAuthLost: () => void }) {
  const snap = useCurrentUpload()
  const { phase, pending } = snap
  // a replacement video's upload is shown on its own page (Replace a video); only one runs per tab
  if (phase.kind === 'done' && !phase.replaceLessonId) return <UploadedPanel jobId={phase.jobId} title={phase.title} replacement={false} />
  if (pending?.replaceLessonId) return <OtherUploadNotice title="New lesson" pending={pending} />
  if (pending) return <PendingUploadPanel snap={snap} pending={pending} onAuthLost={onAuthLost} />
  return <NewLessonForm starting={phase.kind === 'starting'} onAuthLost={onAuthLost} />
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
    <div className="max-w-2xl space-y-4">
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
              // the address has no spaces: it may break anywhere rather than widen a phone's page
              <span className="[overflow-wrap:anywhere]">
                Lesson id <code className="font-mono">{lessonIdFor(unitId, slug || '…')}</code> · address /course/{mcv4u.slug}/{unitSlug}/{slug || '…'}
              </span>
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
                      <a href={`#/jobs/${j.id}`} className="font-medium underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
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
