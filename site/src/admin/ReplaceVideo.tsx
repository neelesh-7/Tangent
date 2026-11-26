/**
 * Replace a video: pick a live lesson and upload a new video for it. The job then proposes new
 * times for the chapters, callouts, notes examples and Rewatch links (retime.json), and the admin
 * confirms each one on the job page (RetimePanel) before approving. Loaded lazily by AdminApp
 * (#/replace and #/replace/<lessonId>).
 *
 * Everything about the lesson comes from the course bundled with this dashboard (the site's build
 * this tab loaded, or the API host's own build when it was last deployed). A replacement published
 * since then makes that course stale: the list says so (STALE_BUILD_HINT), and the server refuses
 * the upload (409 stale_base).
 *
 * The upload itself runs in currentUpload.ts, like a new lesson's: it carries on while other pages
 * are shown, and this page shows it in full while it belongs to this lesson.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { buttonClass, cx } from '../components/progress/styles'
import { AlertIcon, Spinner } from '../components/ui/Icon'
import { videoOverrideFor } from '../content/index'
import { mcv4u } from '../content/mcv4u/course'
import type { Lesson, Unit } from '../content/types'
import type { VideoOverride } from '../content/videoOverride'
import { collectVideoMoments, lessonFileOf, notesFollowChapters, type VideoMoments } from '../content/videoMoments'
import { ApiError } from '../lib/api'
import { STALE_BUILD_HINT, adminApi, errorText } from './adminApi'
import { currentUpload, useCurrentUpload } from './currentUpload'
import { usePolling } from './hooks'
import { absoluteTime, formatBytes, routeHash } from './jobs'
import { Field, FileInput, Notice, Panel } from './parts'
import {
  KEEP_CAPTIONS_MAX_DIFF_SEC,
  buildReplaceBase,
  clockText,
  keepCaptionsProblem,
  playsFrom,
  replaceAvailability,
  type ReplaceAvailability,
} from './replace'
import type { ReplaceBase, ReplaceStart } from './replaceTypes'
import type { Job } from './types'
import { ALLOWED_EXTENSIONS, isAllowedVideo } from './upload'
import { OtherUploadNotice, PendingUploadPanel, UploadedPanel } from './UploadViews'
import { holdsSlug } from './uploadSession'

export interface ReplaceVideoProps {
  /** the lesson picked from the list (#/replace/<lessonId>), or null for the list */
  lessonId: string | null
  /** an admin call answered 401 */
  onAuthLost: () => void
}

/**
 * The commit this dashboard (and its course) was built from. The site's build (the dashboard is its
 * /admin page) gets VITE_BUILD_COMMIT from scripts/deploy-pages.mjs; the API host's own build gets
 * TANGENT_ADMIN_BUILD_COMMIT from deploy.sh. Each build exposes only its own name (envPrefix).
 */
const BUILD_COMMIT: string = buildCommit(import.meta.env.VITE_BUILD_COMMIT, import.meta.env.TANGENT_ADMIN_BUILD_COMMIT)

/** The first non-empty commit of the two build variables, trimmed; '' for a local build. */
function buildCommit(...values: unknown[]): string {
  for (const v of values) if (typeof v === 'string' && v.trim() !== '') return v.trim()
  return ''
}

const LIST_POLL_MS = 30_000

interface LiveLesson {
  unit: Unit
  lesson: Lesson
  override: VideoOverride | undefined
}

/** Every ready lesson with a video, in course order, with the unit it sits in (not the one its id names). */
function liveLessons(): LiveLesson[] {
  const out: LiveLesson[] = []
  for (const unit of mcv4u.units) {
    for (const lesson of unit.lessons) {
      if (lesson.status === 'ready' && lesson.video) out.push({ unit, lesson, override: videoOverrideFor(lesson.id) })
    }
  }
  return out
}

const PLAYS_FROM_WORDS = { pages: 'GitHub Pages', media: 'the media host' } as const

export function ReplaceVideo({ lessonId, onAuthLost }: ReplaceVideoProps) {
  return lessonId === null ? <ReplaceList onAuthLost={onAuthLost} /> : <ReplaceLesson lessonId={lessonId} onAuthLost={onAuthLost} />
}

/** The jobs list, refreshed now and then, for what blocks a replacement (an open job, a newer replacement). */
function useJobs(onAuthLost: () => void, ms = LIST_POLL_MS): { jobs: Job[] | null; error: string | null } {
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)
  const load = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    try {
      setJobs(await adminApi.jobs())
      setError(null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onAuthLost()
      setError(errorText(err))
    } finally {
      inFlight.current = false
    }
  }, [onAuthLost])
  usePolling(() => void load(), ms)
  return { jobs, error }
}

function BuildLine() {
  return (
    <p className="text-xs text-faint">
      {BUILD_COMMIT ? (
        <>
          Course as of commit <code className="font-mono">{BUILD_COMMIT}</code>.
        </>
      ) : (
        'Course as of this dashboard build (a local build, so no commit is recorded).'
      )}
    </p>
  )
}

function Blocked({ availability }: { availability: ReplaceAvailability }) {
  if (availability.kind === 'ok') return null
  const href = routeHash({ view: 'job', id: availability.jobId })
  return availability.kind === 'busy' ? (
    <span>
      A job is open for this lesson.{' '}
      <a href={href} className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
        Open it
      </a>
    </span>
  ) : (
    <span>
      {availability.rolledBack
        ? 'The replacement this dashboard knows was rolled back after it was built.'
        : 'A newer replacement was published after this dashboard was built.'}{' '}
      {STALE_BUILD_HINT}{' '}
      <a href={href} className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
        The job
      </a>
    </span>
  )
}

// ---------------------------------------------------------------------------------------------
// The list

function ReplaceList({ onAuthLost }: { onAuthLost: () => void }) {
  const lessons = useMemo(() => liveLessons(), [])
  const { jobs, error } = useJobs(onAuthLost)
  const units = useMemo(() => {
    const byUnit = new Map<string, { unit: Unit; rows: LiveLesson[] }>()
    for (const l of lessons) {
      const entry = byUnit.get(l.unit.id) ?? { unit: l.unit, rows: [] }
      entry.rows.push(l)
      byUnit.set(l.unit.id, entry)
    }
    return [...byUnit.values()]
  }, [lessons])

  return (
    <Panel title="Replace a video">
      <div className="space-y-5">
        <div className="space-y-1.5 text-sm text-muted">
          <p>
            Upload a new video for a live lesson. The worker proposes the new time of every chapter, callout, notes example and Rewatch link, you check each one
            on the job page, and the lesson switches to the new video once you approve.
          </p>
          <BuildLine />
        </div>
        {error ? <Notice tone="warning">Couldn't load the jobs, so open jobs aren't shown: {error}</Notice> : null}
        {units.length === 0 ? <p className="text-sm text-muted">No lesson has a video yet.</p> : null}
        {units.map(({ unit, rows }) => (
          <section key={unit.id} aria-labelledby={`unit-${unit.id}`}>
            <h3 id={`unit-${unit.id}`} className="mb-2 text-body font-medium text-ink">
              Unit {unit.number}: {unit.title}
            </h3>
            {/*
              Below sm the table has two columns (the lesson, with its length and where it plays
              from under the title, and the button), so it fits a phone with the button in view.
              `relative` keeps the sr-only header text inside this box: without a positioned
              ancestor it was placed against the page and widened it.
            */}
            <div className="relative -mx-4 overflow-x-auto sm:mx-0">
              <table className="w-full border-collapse text-left text-sm sm:min-w-[40rem]">
                <thead>
                  <tr className="border-b border-line text-sm text-muted">
                    <th scope="col" className="px-4 py-2 font-medium sm:pl-0">
                      Lesson
                    </th>
                    <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">
                      Length
                    </th>
                    <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">
                      Plays from
                    </th>
                    <th scope="col" className="py-2 pr-4 pl-3 font-medium sm:pr-3">
                      <span className="sr-only">Replace</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ lesson, override }) => {
                    const video = lesson.video
                    if (!video) return null
                    const availability = jobs ? replaceAvailability(lesson, override?.jobId ?? null, jobs, holdsSlug) : { kind: 'ok' as const }
                    const length = clockText(Math.round(video.durationSec))
                    const replacedOn = override ? `Replaced on ${absoluteTime(override.createdAt)}` : null
                    return (
                      <tr key={lesson.id} className="border-b border-line align-top last:border-b-0">
                        <td className="px-4 py-3 sm:pl-0">
                          <div className="text-body font-medium text-ink">{lesson.title}</div>
                          <div className="font-mono text-xs text-muted [overflow-wrap:anywhere]">{lesson.id}</div>
                          <div className="mt-1 text-xs text-muted sm:hidden">
                            <span className="font-mono">{length}</span> · plays from {PLAYS_FROM_WORDS[playsFrom(video)]}
                            {replacedOn ? <div className="text-faint">{replacedOn}</div> : null}
                          </div>
                          {availability.kind !== 'ok' ? (
                            <div className="mt-1 flex items-start gap-1 text-sm text-warning">
                              <AlertIcon size={14} className="mt-[0.2rem] shrink-0" />
                              <span className="min-w-0">
                                <Blocked availability={availability} />
                              </span>
                            </div>
                          ) : null}
                        </td>
                        <td className="hidden px-3 py-3 font-mono text-xs whitespace-nowrap text-muted sm:table-cell">{length}</td>
                        <td className="hidden px-3 py-3 text-muted sm:table-cell">
                          {PLAYS_FROM_WORDS[playsFrom(video)]}
                          {replacedOn ? <div className="text-xs text-faint">{replacedOn}</div> : null}
                        </td>
                        <td className="py-3 pr-4 pl-3 text-right sm:pr-3">
                          {availability.kind === 'ok' ? (
                            <a href={routeHash({ view: 'replace', lessonId: lesson.id })} className={buttonClass('secondary', 'sm')}>
                              Replace
                            </a>
                          ) : (
                            <button type="button" className={buttonClass('secondary', 'sm')} disabled>
                              Replace
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </Panel>
  )
}

// ---------------------------------------------------------------------------------------------
// One lesson

function ReplaceLesson({ lessonId, onAuthLost }: { lessonId: string; onAuthLost: () => void }) {
  const snap = useCurrentUpload()
  const found = useMemo(() => liveLessons().find((l) => l.lesson.id === lessonId), [lessonId])
  const { phase, pending } = snap

  if (!found) {
    return (
      <div className="max-w-2xl">
        <Panel title="Lesson not found">
          <p className="text-sm text-muted [overflow-wrap:anywhere]">
            No live lesson with a video has the id <code className="font-mono">{lessonId}</code> in this dashboard's course.{' '}
            <a href={routeHash({ view: 'replace', lessonId: null })} className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
              Back to the lessons
            </a>
          </p>
        </Panel>
      </div>
    )
  }
  if (phase.kind === 'done' && phase.replaceLessonId === lessonId) return <UploadedPanel jobId={phase.jobId} title={phase.title} replacement />
  if (pending && pending.replaceLessonId === lessonId) return <PendingUploadPanel snap={snap} pending={pending} onAuthLost={onAuthLost} />
  if (pending) return <OtherUploadNotice title={`Replace the video of ${found.lesson.title}`} pending={pending} />
  return <ReplaceForm live={found} starting={phase.kind === 'starting'} onAuthLost={onAuthLost} />
}

type Moments = { kind: 'loading' } | { kind: 'ready'; moments: VideoMoments; base: ReplaceBase } | { kind: 'error'; message: string }

/** Reads a video file's length in the browser, when it can (null when it can't, e.g. some .mov files). */
function probeDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    let url = ''
    try {
      url = URL.createObjectURL(file)
    } catch {
      resolve(null)
      return
    }
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.muted = true
    let settled = false
    const done = (d: number | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      v.removeAttribute('src')
      v.load()
      URL.revokeObjectURL(url)
      resolve(d)
    }
    const timer = window.setTimeout(() => done(null), 15_000)
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) && v.duration > 0 ? v.duration : null)
    v.onerror = () => done(null)
    v.src = url
  })
}

interface StartError {
  message: string
  blockers: Pick<Job, 'id' | 'title' | 'slug'>[]
}

function ReplaceForm({ live, starting, onAuthLost }: { live: LiveLesson; starting: boolean; onAuthLost: () => void }) {
  const id = useId()
  const { lesson, unit, override } = live
  const video = lesson.video
  const [moments, setMoments] = useState<Moments>({ kind: 'loading' })
  const [mode, setMode] = useState<ReplaceStart['mode'] | null>(null)
  const [captions, setCaptions] = useState<ReplaceStart['captions'] | null>(null)
  const [poster, setPoster] = useState<ReplaceStart['poster'] | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [fileDuration, setFileDuration] = useState<number | null | 'probing'>(null)
  const probeRef = useRef(0)
  const [touched, setTouched] = useState(false)
  const [startError, setStartError] = useState<StartError | null>(null)
  const { jobs } = useJobs(onAuthLost)
  const availability = jobs ? replaceAvailability(lesson, override?.jobId ?? null, jobs, holdsSlug) : ({ kind: 'ok' } as const)

  // sampling the practice problems for Rewatch moments takes a second or two: after the first paint
  useEffect(() => {
    let alive = true
    const timer = window.setTimeout(() => {
      try {
        const fileLesson = lessonFileOf(lesson.id)
        if (!fileLesson?.video) throw new Error("This dashboard's course has no lesson file with a video for this lesson.")
        const collected = collectVideoMoments(fileLesson)
        const base = buildReplaceBase({ file: fileLesson, live: lesson, override, moments: collected, chaptersLocked: notesFollowChapters(fileLesson) })
        if (alive) setMoments({ kind: 'ready', moments: collected, base })
      } catch (err) {
        if (alive) setMoments({ kind: 'error', message: err instanceof Error ? err.message : 'Collecting the moments failed.' })
      }
    }, 30)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [lesson, override])

  if (!video) return null
  const liveDuration = video.durationSec
  const knownDuration = typeof fileDuration === 'number' ? fileDuration : null
  const captionsProblem = mode === 'final' ? keepCaptionsProblem(liveDuration, knownDuration) : null
  const effectiveCaptions = captions === 'keep' && captionsProblem ? null : captions

  const chooseFile = async (f: File | null) => {
    const probe = ++probeRef.current
    setFile(f)
    setFileDuration(null)
    setFileError(f && !isAllowedVideo(f.name) ? `Choose a ${ALLOWED_EXTENSIONS.join(', ')} file.` : f && f.size === 0 ? 'That file is empty.' : null)
    if (!f || !isAllowedVideo(f.name)) return
    setFileDuration('probing')
    const d = await probeDuration(f)
    // a file picked since then has its own probe
    if (probe === probeRef.current) setFileDuration(d)
  }

  const ready = moments.kind === 'ready'
  const formOk = ready && mode !== null && effectiveCaptions !== null && poster !== null && file !== null && !fileError && availability.kind === 'ok'
  const busy = starting

  const start = async () => {
    setTouched(true)
    if (!formOk || !file || moments.kind !== 'ready' || mode === null || effectiveCaptions === null || poster === null) return
    setStartError(null)
    const replaces: ReplaceStart = { lessonId: lesson.id, mode, captions: effectiveCaptions, poster, base: moments.base }
    try {
      await currentUpload.start(
        { filename: file.name, size: file.size, unitId: unit.id, slug: lesson.slug, title: lesson.title, summary: lesson.summary, replaces },
        file,
      )
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onAuthLost()
      const message = errorText(err)
      setStartError({ message, blockers: [] })
      if (err instanceof ApiError && (err.code === 'job_exists' || err.code === 'too_many_uploads')) {
        try {
          const all = await adminApi.jobs()
          const blockers = err.code === 'job_exists' ? all.filter((j) => j.slug === lesson.slug && holdsSlug(j.status)) : all.filter((j) => j.status === 'uploading')
          if (blockers.length > 0) setStartError({ message, blockers })
        } catch {
          // the message alone
        }
      }
    }
  }

  return (
    <div className="max-w-3xl space-y-4">
      <a href={routeHash({ view: 'replace', lessonId: null })} className="inline-flex min-h-11 items-center text-body font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
        ← All lessons
      </a>
      <Panel title={`Replace the video of ${lesson.title}`}>
        <form
          className="space-y-6"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void start()
          }}
        >
          <div className="space-y-1.5 text-sm text-muted">
            <p className="[overflow-wrap:anywhere]">
              Unit {unit.number}: {unit.title} · <span className="font-mono text-xs">{lesson.id}</span>
            </p>
            <p>
              The video on the site now is {clockText(Math.round(liveDuration))} long and plays from {PLAYS_FROM_WORDS[playsFrom(video)]}
              {override ? `, a replacement from ${absoluteTime(override.createdAt)}` : ''}.
            </p>
            <BuildLine />
          </div>

          {availability.kind !== 'ok' ? (
            <Notice tone="warning">
              <Blocked availability={availability} />
            </Notice>
          ) : null}

          {moments.kind === 'loading' ? (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Spinner /> Finding everything that points into the video…
            </div>
          ) : moments.kind === 'error' ? (
            <Notice tone="error">{moments.message}</Notice>
          ) : (
            <WhatChanges moments={moments.moments} base={moments.base} captions={effectiveCaptions} poster={poster} />
          )}

          <ChoiceGroup
            legend="What kind of file is it?"
            name={`${id}-mode`}
            value={mode}
            onChange={setMode}
            disabled={busy}
            error={touched && mode === null ? 'Choose what kind of file it is.' : null}
            options={[
              { value: 'final', label: 'Finished video, used as is', hint: 'Already edited: the worker only renders it to 720p. Most lesson videos are this kind.' },
              { value: 'raw', label: 'Raw recording, cut automatically', hint: 'One unedited take: the worker cuts the pauses and retakes, like a new lesson.' },
            ]}
          />

          <ChoiceGroup
            legend="Captions"
            name={`${id}-captions`}
            value={effectiveCaptions}
            onChange={setCaptions}
            disabled={busy}
            error={touched && effectiveCaptions === null ? 'Choose the captions.' : null}
            options={[
              { value: 'new', label: 'Make new captions', hint: 'Transcribed from the new video. Fixes typed into the current captions are not carried over.' },
              {
                value: 'keep',
                label: 'Keep the current captions',
                hint:
                  captionsProblem ??
                  (mode === 'raw'
                    ? `Only when the cut video ends up within ${KEEP_CAPTIONS_MAX_DIFF_SEC} s of the current length; the job fails otherwise.`
                    : `Only when the words and their timing are unchanged (the new video within ${KEEP_CAPTIONS_MAX_DIFF_SEC} s of ${clockText(liveDuration)}).`),
                disabled: captionsProblem !== null,
              },
            ]}
          />

          <ChoiceGroup
            legend="Poster"
            name={`${id}-poster`}
            value={poster}
            onChange={setPoster}
            disabled={busy}
            error={touched && poster === null ? 'Choose the poster.' : null}
            options={[
              { value: 'new', label: 'A frame of the new video', hint: 'You can pick the frame while re-timing; otherwise the worker picks one.' },
              { value: 'keep', label: 'Keep the current poster', hint: video.poster ? video.poster : 'The lesson has no poster now.' },
            ]}
          />

          <Field
            label="The new video"
            htmlFor={`${id}-file`}
            error={fileError ?? (touched && !file ? 'Choose the video file.' : null)}
            hint={
              file
                ? `${file.name} · ${formatBytes(file.size)}${fileDuration === 'probing' ? ' · reading its length…' : knownDuration !== null ? ` · ${clockText(Math.round(knownDuration))} long` : ''}`
                : `${ALLOWED_EXTENSIONS.join(', ')}, up to 2 GB, one file (splice several takes into one first). It goes up in 32 MB chunks; a dropped connection resumes.`
            }
          >
            <FileInput id={`${id}-file`} disabled={busy} onChange={(e) => void chooseFile(e.target.files?.[0] ?? null)} />
          </Field>

          {startError ? (
            <Notice tone="error">
              {startError.message}
              {startError.blockers.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                  {startError.blockers.map((j) => (
                    <li key={j.id}>
                      <a href={routeHash({ view: 'job', id: j.id })} className="font-medium underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
                        {j.title || j.slug || 'Untitled'}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </Notice>
          ) : null}

          <button type="submit" className={buttonClass('primary')} disabled={busy || !ready || availability.kind !== 'ok'}>
            {starting ? 'Starting…' : 'Upload and queue'}
          </button>
        </form>
      </Panel>
    </div>
  )
}

/** "These stay" and "These change", from the moments the new video must re-time. Exported for its render test. */
export function WhatChanges({
  moments,
  base,
  captions,
  poster,
}: {
  moments: VideoMoments
  base: ReplaceBase
  captions: ReplaceStart['captions'] | null
  poster: ReplaceStart['poster'] | null
}) {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
  const chapters = base.moments.filter((m) => m.kind === 'chapter').length
  const callouts = base.live.callouts.length
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <List title="These stay">
        <li>The lesson's title, summary, address, notes and goals</li>
        <li>Its practice questions, and its place in unit tests and the exam</li>
        <li>Everyone's progress: a learner who finished the video stays finished, and a half-watched one carries over</li>
        <li>The current video file, so the change can be undone</li>
      </List>
      <List title="These change">
        <li>The video: a new file on the media host</li>
        <li>
          {n(chapters, 'chapter', 'chapters')}: new start times
          {base.chaptersLocked ? ' (their titles stay: the notes follow them)' : ' (titles can change)'}
        </li>
        <li>{n(callouts, 'callout', 'callouts')}: new times (you can also edit or drop them)</li>
        <li>{n(moments.notes.length, 'notes example', 'notes examples')}: the time "Watch it" jumps to</li>
        <li>{n(moments.rewatch.length, 'Rewatch link', 'Rewatch links')} in practice feedback: their times</li>
        <li>Captions: {captions === 'keep' ? 'kept as they are' : captions === 'new' ? 'made from the new video' : 'your choice below'}</li>
        <li>Poster: {poster === 'keep' ? 'kept as it is' : poster === 'new' ? 'a frame of the new video' : 'your choice below'}</li>
      </List>
      <div className="space-y-2 text-xs text-muted sm:col-span-2">
        <p>Printed worksheets and shared links with a time in them keep the old times.</p>
        {moments.clockTimes.length > 0 ? (
          <Notice tone="warning">
            <p>
              {moments.clockTimes.length === 1 ? 'This text names' : 'These texts name'} a time in the video in words, which re-timing can't change.
              A callout can be edited while re-timing; anything else needs a code edit after the new video is live.
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              {moments.clockTimes.map((c, i) => {
                // markdown with $latex$: shown as text, without the dollar signs (like the re-timing panel)
                const words = c.text.replace(/\$/g, '')
                return (
                  <li key={i}>
                    <span className="font-medium">{c.where}</span> ({c.times.join(', ')}): {words.length > 160 ? `${words.slice(0, 159)}…` : words}
                  </li>
                )
              })}
            </ul>
          </Notice>
        ) : null}
      </div>
    </div>
  )
}

function List({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-3 sm:p-4">
      <h3 className="mb-1.5 text-body font-medium text-ink">{title}</h3>
      <ul className="list-disc space-y-1 pl-4 text-sm text-muted">{children}</ul>
    </div>
  )
}

interface Choice<T extends string> {
  value: T
  label: string
  hint?: string
  disabled?: boolean
}

/** A required choice: radio buttons with no default. */
function ChoiceGroup<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  disabled,
  error,
}: {
  legend: string
  name: string
  value: T | null
  onChange: (v: T) => void
  options: Choice<T>[]
  disabled?: boolean
  error?: string | null
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1.5 text-sm font-medium text-ink">{legend}</legend>
      <div className="space-y-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cx(
              'flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm',
              value === o.value ? 'border-brand-500 bg-brand-50' : 'border-line hover:bg-surface-2',
              o.disabled && 'cursor-not-allowed opacity-60',
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              disabled={o.disabled}
              onChange={() => onChange(o.value)}
              className="mt-0.5 size-4 shrink-0 accent-brand-600 dark:accent-brand-400"
            />
            <span className="min-w-0">
              <span className="block font-medium text-ink">{o.label}</span>
              {o.hint ? <span className="mt-0.5 block text-sm text-muted [overflow-wrap:anywhere]">{o.hint}</span> : null}
            </span>
          </label>
        ))}
      </div>
      {error ? (
        <p className="mt-1.5 flex items-start gap-1.5 text-sm text-danger">
          <AlertIcon size={16} className="mt-0.5 shrink-0" />
          <span className="min-w-0">{error}</span>
        </p>
      ) : null}
    </fieldset>
  )
}
