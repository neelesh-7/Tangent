/**
 * Re-timing a replacement job (it takes the place of ExtrasEditor on the job page): everything on
 * the site that points into the lesson's video, each with its time in the video on the site now,
 * the worker's proposal from retime.json, and the time in the new video the admin confirms (or
 * "not in the new video"). Two players side by side: the live video and the new preview.
 *
 * Save sends PUT /extras (new-video seconds; notes and Rewatch moments keyed by the lesson file's
 * seconds). The job page keeps Approve disabled until retimeErrors() on the saved re-timing is
 * empty and nothing here is unsaved; the server's approve gate applies the same rule.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { buttonClass, cx, inputClass } from '../components/progress/styles'
import { Badge } from '../components/ui/Badge'
import { buttonClasses } from '../components/ui/buttonClasses'
import { Spinner } from '../components/ui/Icon'
import { ApiError } from '../lib/api'
import { MEDIA_CROSS_ORIGIN, adminApi, errorText, jobMediaUrl } from './adminApi'
import { parseTime } from './edit'
import { useNow } from './hooks'
import { countOf, lockedReason } from './jobs'
import { missingWhy } from './jobStatusText'
import { ErrorList, Notice, summaryClass } from './parts'
import {
  CALLOUT_KIND_WORDS,
  CALLOUT_MAX_SEC,
  CALLOUT_TEXT_MAX,
  CHAPTER_TITLE_MAX,
  CORRECTION_MAX_SEC,
  acceptAllHigh,
  anchorsFromChapters,
  calloutMaxSec,
  calloutProblem,
  clockText,
  extrasFromRetimeDraft,
  initialDraft,
  liveMediaUrl,
  needsYouCount,
  retimeRows,
  rowDraft,
  rowState,
  sameReplaceExtras,
  throughAnchors,
  tidyCalloutText,
  applySameTiming,
  type CalloutDraft,
  type ChapterDraft,
  type Proposal,
  type RetimeDraft,
  type RetimeRow,
  type RowState,
} from './replace'
import type { JobReplace, LessonCallout, ReplaceExtras, RetimeJson } from './replaceTypes'
import { TranscriptPanel } from './TranscriptPanel'
import type { Job } from './types'

// the kit's field (44 px tall, the white focus outline), a little tighter inside
const small = cx(inputClass, 'px-2.5 text-sm')
const round1 = (t: number) => Math.round(t * 10) / 10
/** Labels come from the lesson's markdown: drop the $ around math so they read as text. */
const plain = (s: string) => s.replace(/\$/g, '')

export interface RetimeState {
  /** something typed here isn't saved yet */
  dirty: boolean
  /** the new video's length once the preview has loaded, else retime.json's, else null */
  newDurationSec: number | null
}

export function RetimePanel({
  job,
  replaces,
  editable,
  onSave,
  onAuthLost,
  onState,
}: {
  job: Job
  replaces: JobReplace
  editable: boolean
  onSave: (extras: ReplaceExtras) => Promise<void>
  onAuthLost: () => void
  onState: (s: RetimeState) => void
}) {
  const id = useId()
  const base = replaces.base
  const hasRetime = job.outputs.includes('retime.json')
  const hasPreview = job.outputs.includes('preview.mp4')
  const now = useNow(60_000)
  // why the proposals or the new video won't come (null while the worker may still make them)
  const missing = missingWhy(job, now)
  // the rows ask for the admin only while their times can change and there is a new video to set them by
  const asking = editable && hasPreview
  // the new video is still to come, so the rows wait for it
  const waiting = editable && !hasPreview && missing === null
  const [retime, setRetime] = useState<RetimeJson | null>(null)
  const [retimeError, setRetimeError] = useState<string | null>(null)
  const [previewDuration, setPreviewDuration] = useState<number | null>(null)
  const liveRef = useRef<HTMLVideoElement>(null)
  const newRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (!hasRetime) return
    let alive = true
    adminApi
      .retime(job.id)
      .then((r) => {
        if (!alive) return
        setRetime(r)
        setRetimeError(r ? null : "the server has no proposals for this job")
      })
      .catch((err: unknown) => {
        if (!alive) return
        if (err instanceof ApiError && err.status === 401) return onAuthLost()
        setRetimeError(errorText(err))
      })
    return () => {
      alive = false
    }
  }, [job.id, hasRetime, onAuthLost])

  const rows = useMemo(() => retimeRows(base, retime), [base, retime])
  const rowsById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows])
  const [saved, setSaved] = useState<ReplaceExtras | null>(job.replaceExtras ?? null)
  const [draft, setDraft] = useState<RetimeDraft>(() => initialDraft(base, retimeRows(base, null), job.replaceExtras))
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  /**
   * "Needs a look": the rows that needed the admin when it was turned on, plus any that need them
   * since. A row stays while it is being typed in, so it doesn't vanish once its first digit reads
   * as a time. Null when the filter is off.
   */
  const [needsShown, setNeedsShown] = useState<ReadonlySet<string> | null>(null)
  // the filter goes with the rows that ask for the admin: a job locked meanwhile shows every row
  const onlyNeeds = asking && needsShown !== null

  // the server's copy changed (saved here, or from another tab): it is what Approve checks
  const serverSaved = JSON.stringify(job.replaceExtras ?? null)
  const [seenServer, setSeenServer] = useState(serverSaved)
  if (seenServer !== serverSaved) {
    setSeenServer(serverSaved)
    setSaved(job.replaceExtras ?? null)
  }

  const newDurationSec = previewDuration ?? (retime && retime.newDurationSec > 0 ? retime.newDurationSec : null)
  const parsed = useMemo(() => extrasFromRetimeDraft(draft, rows, base, newDurationSec), [draft, rows, base, newDurationSec])
  const dirty = parsed.extras === null || !sameReplaceExtras(parsed.extras, saved)
  const needs = needsYouCount(rows, draft)
  const readyCount = rows.filter((r) => {
    const d = rowDraft(r, draft)
    return rowState(r, d.value, d.gone) === 'ready'
  }).length
  // coverage: the share of the old video's words retime.py found in the new one
  const matched = retime ? `Matched ${Math.round(retime.coverage * 100)}% of the old video's words.` : ''
  // rows, not the worker's moments: notes examples and Rewatch links at one time share a row
  const todo = asking
    ? needs === 0
      ? 'Nothing needs you.'
      : `${needs} ${needs === 1 ? 'row needs' : 'rows need'} you.`
    : waiting && needs > 0
      ? `${countOf(needs, 'row')} to set once the new video arrives.`
      : ''

  const stateRef = useRef(onState)
  useEffect(() => {
    stateRef.current = onState
  })
  useEffect(() => {
    stateRef.current({ dirty, newDurationSec })
  }, [dirty, newDurationSec])

  // where an unlisted base second lands: through the chapters, once they all have their new times
  const anchors = useMemo(() => {
    if (newDurationSec === null) return null
    const chapters: { t: number; title: string }[] = []
    for (const c of draft.chapters) {
      if (c.gone) continue
      const t = parseTime(c.t)
      if (t === null) return null
      chapters.push({ t, title: c.title.trim() })
    }
    chapters.sort((a, b) => a.t - b.t)
    return anchorsFromChapters(base.chapters, chapters, base.durationSec, newDurationSec, base.chaptersLocked)
  }, [draft.chapters, base, newDurationSec])

  const seek = (ref: RefObject<HTMLVideoElement | null>, t: number) => {
    const v = ref.current
    if (!v) return
    v.currentTime = t
    void v.play().catch(() => {})
  }
  // the new video's controls ("Use preview time", its play buttons) exist only once there is a new video
  const previewTime = hasPreview ? (): number | null => (newRef.current ? round1(newRef.current.currentTime) : null) : null
  const playNew = hasPreview ? (t: number) => seek(newRef, t) : null

  const change = (fn: (d: RetimeDraft) => RetimeDraft) => {
    setDraft(fn)
    setMessage(null)
  }
  const setMoment = (rowId: string, patch: Partial<{ value: string; gone: boolean }>) =>
    change((d) => ({ ...d, moments: { ...d.moments, [rowId]: { ...(d.moments[rowId] ?? { value: '', gone: false }), ...patch } } }))
  const setChapter = (i: number, patch: Partial<ChapterDraft>) => change((d) => ({ ...d, chapters: d.chapters.map((c, k) => (k === i ? { ...c, ...patch } : c)) }))
  const setCallout = (i: number, patch: Partial<CalloutDraft>) => change((d) => ({ ...d, callouts: d.callouts.map((c, k) => (k === i ? { ...c, ...patch } : c)) }))

  const save = async () => {
    const result = extrasFromRetimeDraft(draft, rows, base, newDurationSec)
    if (result.extras === null) {
      setErrors(result.errors)
      return
    }
    setErrors([])
    setBusy(true)
    try {
      await onSave(result.extras)
      setSaved(result.extras)
      setMessage('Saved.')
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Saving failed.'])
    } finally {
      setBusy(false)
    }
  }

  const needsLook = (state: RowState) => state === 'needs' || state === 'error'
  const show = (key: string, state: RowState) => !onlyNeeds || needsShown?.has(key) === true || needsLook(state)
  const momentRows = rows.filter((r) => r.kind === 'moment')
  const liveSrc = liveMediaUrl(base.live.src)

  // the panel's rows by key ('ch:<i>', the moment row's id, 'co:<i>'), with their state now
  const chapterState = (c: ChapterDraft): RowState => {
    const row = c.liveIndex !== null ? rowsById.get(`chapter:${c.liveIndex}`) : undefined
    return row ? rowState(row, c.t, c.gone) : c.t.trim() === '' || parseTime(c.t) === null ? 'needs' : 'done'
  }
  const calloutState = (c: CalloutDraft): RowState => {
    const row = c.liveIndex !== null ? rowsById.get(`callout:${c.liveIndex}`) : undefined
    return row ? rowState(row, c.t, c.gone) : c.t.trim() === '' || parseTime(c.t) === null ? 'needs' : 'done'
  }
  const toggleNeeds = (on: boolean) => {
    if (!on) return setNeedsShown(null)
    const keys = new Set<string>()
    draft.chapters.forEach((c, i) => {
      if (needsLook(chapterState(c))) keys.add(`ch:${i}`)
    })
    for (const r of momentRows) {
      const m = draft.moments[r.id] ?? { value: '', gone: false }
      if (needsLook(rowState(r, m.value, m.gone))) keys.add(r.id)
    }
    draft.callouts.forEach((c, i) => {
      if (needsLook(calloutState(c))) keys.add(`co:${i}`)
    })
    setNeedsShown(keys)
  }

  return (
    <div className="space-y-4">
      <Notice>
        This job replaces the video of <span className="font-medium">{job.title || replaces.lessonId}</span>. Below is everything on the site that points
        into the video, with its time in the video on the site now. Give each one its time in the new video, or mark it not in the new video, then save and
        approve. Unlisted moments follow the chapters.
      </Notice>

      {/* what is left to do only while the rows ask for the admin: a locked job's rows need no one,
          and before the new video arrives they wait for it */}
      {matched || todo ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <p className="font-medium text-ink">
            {[matched, todo].filter((s) => s !== '').join(' ')}
            {asking && readyCount > 0 ? <span className="font-normal text-muted"> {countOf(readyCount, 'confident suggestion')} to accept.</span> : null}
          </p>
          {asking ? (
            <label className="inline-flex min-h-11 items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-brand-600 dark:accent-brand-400"
                checked={onlyNeeds}
                onChange={(e) => toggleNeeds(e.target.checked)}
              />
              Needs a look
            </label>
          ) : null}
          {asking && readyCount > 0 ? (
            <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => change((d) => acceptAllHigh(d, rows, base, newDurationSec))}>
              Accept all high ({readyCount})
            </button>
          ) : null}
          {asking && retime?.sameTiming ? (
            <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => change((d) => applySameTiming(d, rows, base, newDurationSec))}>
              Same timing: keep the old times
            </button>
          ) : null}
        </div>
      ) : null}
      {!hasRetime ? (
        missing !== null ? (
          // a job the admin must still finish gets the warning; a locked one is only told why
          <Notice tone={editable ? 'warning' : undefined}>
            No proposals: {missing}.{editable && hasPreview ? ' You can still set every time by hand with the two players.' : ''}
          </Notice>
        ) : (
          <Notice tone="warning">
            {hasPreview
              ? 'No proposals yet: the worker writes them once it has processed the video. You can still set every time by hand with the two players.'
              : 'No proposals yet: the worker writes them, with the new video, once it has processed the upload. Set the new times then.'}
          </Notice>
        )
      ) : retimeError ? (
        <Notice tone="warning">Couldn't load the proposals: {retimeError}</Notice>
      ) : !retime ? (
        <div className="flex items-center gap-2 text-sm text-muted">
          <Spinner /> Loading the proposals…
        </div>
      ) : null}
      {!editable ? <Notice>{lockedReason(job.status, job.step)}, so its times can't change.</Notice> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <fieldset disabled={!editable || busy} className="min-w-0 space-y-6">
          <Section
            title="Chapters"
            note={base.chaptersLocked ? 'The notes follow these chapters, so their titles and order stay.' : 'Titles can change, and a chapter can be removed or added.'}
          >
            {draft.chapters.map((c, i) => {
              const row = c.liveIndex !== null ? rowsById.get(`chapter:${c.liveIndex}`) : undefined
              const state = chapterState(c)
              if (!show(`ch:${i}`, state)) return null
              return (
                <RowBox key={i} state={c.gone ? 'gone' : state} asks={asking}>
                  <div className="flex flex-wrap items-center gap-2">
                    {base.chaptersLocked ? (
                      <span className="font-medium text-ink">{c.title}</span>
                    ) : (
                      <input
                        aria-label={`Chapter ${i + 1} title`}
                        className={cx(small, 'min-w-[min(12rem,100%)] flex-1')}
                        value={c.title}
                        maxLength={CHAPTER_TITLE_MAX}
                        disabled={c.gone}
                        onChange={(e) => setChapter(i, { title: e.target.value })}
                      />
                    )}
                    {!base.chaptersLocked && editable ? (
                      <button type="button" className={buttonClass('danger-outline', 'sm')} onClick={() => setChapter(i, { gone: !c.gone })}>
                        {c.gone ? 'Keep it' : 'Remove'}
                      </button>
                    ) : null}
                  </div>
                  {c.gone ? (
                    <p className="text-xs text-muted">Removed from the new video.</p>
                  ) : (
                    <TimeLine
                      id={`${id}-ch-${i}`}
                      row={row}
                      value={c.t}
                      editable={editable}
                      onValue={(v) => setChapter(i, { t: v })}
                      playOld={(t) => seek(liveRef, t)}
                      playNew={playNew}
                      previewTime={previewTime}
                    />
                  )}
                </RowBox>
              )
            })}
            {!base.chaptersLocked && editable ? (
              <button
                type="button"
                className={buttonClass('secondary', 'sm')}
                onClick={() => {
                  const t = previewTime?.() ?? null
                  // shown under "Needs a look" too, while it gets its title
                  setNeedsShown((s) => (s ? new Set([...s, `ch:${draft.chapters.length}`]) : s))
                  change((d) => ({ ...d, chapters: [...d.chapters, { title: '', t: t === null ? '' : clockText(t), gone: false, liveIndex: null }] }))
                }}
              >
                Add chapter
              </button>
            ) : null}
          </Section>

          <Section
            title="Examples in the notes and Rewatch links"
            note='"Watch it" in the notes and "Rewatch" in practice feedback jump to these. One marked not in the new video loses its link.'
          >
            {momentRows.length === 0 ? <p className="text-sm text-faint">This lesson has none.</p> : null}
            {momentRows.map((row) => {
              const m = draft.moments[row.id] ?? { value: '', gone: false }
              const state = rowState(row, m.value, m.gone)
              if (!show(row.id, state)) return null
              const kinds = [...new Set(row.moments.map((x) => x.kind))]
              const follow = anchors && newDurationSec !== null ? throughAnchors(anchors, row.base, newDurationSec) : null
              return (
                <RowBox key={row.id} state={m.gone ? 'gone' : state} asks={asking}>
                  <div className="flex flex-wrap items-start gap-2">
                    {kinds.map((k) => (
                      <Badge key={k} tone="outline" size="sm">
                        {k === 'notes' ? 'Notes' : 'Rewatch'}
                      </Badge>
                    ))}
                    {/* below sm, when the badges leave it under 9rem, the label wraps to its own line instead of a sliver */}
                    <span className="min-w-0 flex-1 text-sm text-ink [overflow-wrap:anywhere] max-sm:min-w-[min(9rem,100%)]">
                      {row.moments.map((x) => plain(x.label)).join(' · ')}
                    </span>
                  </div>
                  {row.goneNow && !m.gone ? (
                    <p className="text-xs text-muted">
                      The video on the site now leaves this out, so its old time is only where the chapters put it. Give it a time if the new video has it,
                      or mark it not in the new video.
                    </p>
                  ) : null}
                  {m.gone ? (
                    <p className="text-xs text-muted">Not in the new video: its link is hidden.</p>
                  ) : (
                    <TimeLine
                      id={`${id}-${row.id}`}
                      row={row}
                      value={m.value}
                      editable={editable}
                      onValue={(v) => setMoment(row.id, { value: v })}
                      playOld={(t) => seek(liveRef, t)}
                      playNew={playNew}
                      previewTime={previewTime}
                      follow={row.proposal?.confidence === 'high' ? null : follow}
                    />
                  )}
                  <GoneBox id={`${id}-${row.id}-gone`} checked={m.gone} onChange={(gone) => setMoment(row.id, { gone })} />
                </RowBox>
              )
            })}
          </Section>

          <Section
            title="Callouts"
            note={`One or two short paragraphs, at most ${CALLOUT_TEXT_MAX} characters and ${CALLOUT_MAX_SEC} s on screen (a correction up to ${CORRECTION_MAX_SEC} s, while the slip is on the board).`}
          >
            {draft.callouts.length === 0 ? <p className="text-sm text-faint">No callouts.</p> : null}
            {draft.callouts.map((c, i) => {
              const row = c.liveIndex !== null ? rowsById.get(`callout:${c.liveIndex}`) : undefined
              const state = calloutState(c)
              if (!show(`co:${i}`, state)) return null
              const old = c.liveIndex !== null ? base.live.callouts[c.liveIndex] : undefined
              return (
                <CalloutBox
                  key={i}
                  id={`${id}-co-${i}`}
                  index={i}
                  draft={c}
                  row={row}
                  old={old}
                  state={state}
                  editable={editable}
                  asks={asking}
                  newDurationSec={newDurationSec}
                  onChange={(patch) => setCallout(i, patch)}
                  onRemove={() => {
                    // the filter's keys of the callouts after it move up one
                    setNeedsShown((s) => {
                      if (!s) return s
                      const next = new Set<string>()
                      for (const key of s) {
                        const k = key.startsWith('co:') ? Number(key.slice(3)) : -1
                        if (k === -1 || k < i) next.add(key)
                        else if (k > i) next.add(`co:${k - 1}`)
                      }
                      return next
                    })
                    change((d) => ({ ...d, callouts: d.callouts.filter((_, k) => k !== i) }))
                  }}
                  playOld={(t) => seek(liveRef, t)}
                  playNew={playNew}
                  previewTime={previewTime}
                />
              )
            })}
            {editable ? (
              <button
                type="button"
                className={buttonClass('secondary', 'sm')}
                onClick={() => {
                  const t = previewTime?.() ?? null
                  // shown under "Needs a look" too, while it gets its text
                  setNeedsShown((s) => (s ? new Set([...s, `co:${draft.callouts.length}`]) : s))
                  change((d) => ({
                    ...d,
                    callouts: [
                      ...d.callouts,
                      { kind: 'correction', text: '', t: t === null ? '' : clockText(t), until: t === null ? '' : clockText(t + 6), gone: false, liveIndex: null },
                    ],
                  }))
                }}
              >
                Add callout
              </button>
            ) : null}
          </Section>

          <Section title="Poster">
            {replaces.poster === 'new' ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label htmlFor={`${id}-poster`} className="mb-1.5 block text-sm font-medium text-ink">
                      Frame of the new video
                    </label>
                    <input
                      id={`${id}-poster`}
                      className={cx(small, 'max-w-28 font-mono')}
                      value={draft.posterT}
                      inputMode="decimal"
                      placeholder="auto"
                      aria-invalid={draft.posterT.trim() !== '' && parseTime(draft.posterT) === null ? true : undefined}
                      onChange={(e) => change((d) => ({ ...d, posterT: e.target.value }))}
                    />
                  </div>
                  {editable ? (
                    <button
                      type="button"
                      className={buttonClass('secondary', 'sm')}
                      disabled={!hasPreview}
                      onClick={() => {
                        const t = previewTime?.() ?? null
                        if (t !== null) change((d) => ({ ...d, posterT: clockText(t) }))
                      }}
                    >
                      Use this frame as the poster
                    </button>
                  ) : null}
                  {hasPreview && parseTime(draft.posterT) !== null ? <PlayButton label="Show this frame" onClick={() => seek(newRef, parseTime(draft.posterT) ?? 0)} /> : null}
                </div>
                <p className="text-xs text-muted">Pause the new video on a clear frame and press the button. Left empty, the worker picks a frame.</p>
              </div>
            ) : (
              <p className="text-sm text-muted">The current poster stays{base.live.poster ? ` (${base.live.poster})` : ''}.</p>
            )}
          </Section>

          <ErrorList errors={errors} />
          {message && !dirty ? <Notice tone="success">{message}</Notice> : null}
          {editable ? (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={buttonClass('primary', 'sm')} disabled={busy || (!dirty && saved !== null)} onClick={() => void save()}>
                {busy ? 'Saving…' : 'Save the new times'}
              </button>
              {dirty ? <span className="text-sm text-warning">{saved ? 'Unsaved changes' : 'Not saved yet'}</span> : null}
            </div>
          ) : null}
        </fieldset>

        {/* top-24: below the dashboard's sticky header */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-1.5">
            <h3 className="text-body font-medium text-ink">On the site now</h3>
            {liveSrc ? (
              <video ref={liveRef} className="aspect-video w-full rounded-card bg-black" controls preload="metadata" playsInline src={liveSrc} />
            ) : (
              <p className="text-sm text-muted">No live video address.</p>
            )}
            <p className="text-xs text-muted">{clockText(base.live.durationSec)} long. The "old" times play here.</p>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-body font-medium text-ink">New video</h3>
            {hasPreview ? (
              <video
                ref={newRef}
                className="aspect-video w-full rounded-card bg-black"
                controls
                preload="metadata"
                playsInline
                crossOrigin={MEDIA_CROSS_ORIGIN}
                poster={job.outputs.includes('poster.jpg') ? jobMediaUrl(job.id, 'poster') : undefined}
                onLoadedMetadata={(e) => setPreviewDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : null)}
              >
                <source src={jobMediaUrl(job.id, 'preview')} type="video/mp4" />
                {job.outputs.includes('captions.vtt') ? <track kind="captions" src={jobMediaUrl(job.id, 'captions')} srcLang="en" label="English" /> : null}
              </video>
            ) : (
              <p className="rounded-card border border-line bg-surface-2 p-4 text-sm text-muted">
                {missing === null ? 'No preview yet. The worker uploads it when processing finishes.' : `No preview: ${missing}.`}
              </p>
            )}
            {newDurationSec !== null || (hasPreview && editable) ? (
              <p className="text-xs text-muted">
                {[newDurationSec !== null ? `${clockText(newDurationSec)} long.` : '', hasPreview && editable ? '"Use preview time" copies where this video is paused.' : '']
                  .filter((s) => s !== '')
                  .join(' ')}
              </p>
            ) : null}
          </div>
          {job.outputs.includes('captions.vtt') && hasPreview ? (
            <details>
              <summary className={summaryClass}>Transcript of the new video</summary>
              <div className="mt-2">
                <TranscriptPanel jobId={job.id} videoRef={newRef} seek={(t) => seek(newRef, t)} />
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-body font-medium text-ink">{title}</h3>
      {note ? <p className="text-xs text-muted">{note}</p> : null}
      <div className="space-y-2">{children}</div>
    </section>
  )
}

const STATE_STYLE: Record<RowState | 'gone', { border: string; badge: ReactNode }> = {
  done: { border: 'border-line', badge: <Badge tone="success" size="sm">Set</Badge> },
  ready: { border: 'border-brand-200', badge: <Badge tone="brand" size="sm">Suggested</Badge> },
  needs: { border: 'border-warning-mark/60', badge: <Badge tone="warning" size="sm">Needs you</Badge> },
  error: { border: 'border-danger-mark/60', badge: <Badge tone="danger" size="sm">Check the time</Badge> },
  gone: { border: 'border-line border-dashed', badge: <Badge tone="outline" size="sm">Not in the new video</Badge> },
}

/** A row with no time on a job whose rows don't ask for the admin (locked, or waiting for the new video). */
const NOT_SET = { border: 'border-line', badge: <Badge tone="outline" size="sm">Not set</Badge> }

/** asks: the row may ask for the admin ("Needs you", "Suggested", "Check the time"); otherwise one with no time is only "Not set". */
function RowBox({ state, asks, children }: { state: RowState | 'gone'; asks: boolean; children: ReactNode }) {
  const s = asks || state === 'done' || state === 'gone' ? STATE_STYLE[state] : NOT_SET
  return (
    <div className={cx('relative space-y-2 rounded-xl border bg-surface-2 p-3', s.border)}>
      {/* below sm the badge sits on its own line above the content, so a narrow row keeps its whole
          width; from sm it sits in the corner, beside a gutter wider than it ("Not in the new video"
          is wider than the others, so that state gets a wider gutter). sm:block makes the wrapper a
          plain block again from sm, so the badge keeps its old baseline spot */}
      <div className="flex justify-end sm:absolute sm:top-2 sm:right-2 sm:block">{s.badge}</div>
      <div className={cx('space-y-2', state === 'gone' ? 'sm:pr-36' : 'sm:pr-28')}>{children}</div>
    </div>
  )
}

function PlayButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={buttonClasses({ variant: 'ghost', size: 'icon-sm' })} onClick={onClick} aria-label={label} title={label}>
      ▶
    </button>
  )
}

const CONFIDENCE_WORDS: Record<Proposal['confidence'], { tone: 'success' | 'warning' | 'outline'; text: string }> = {
  high: { tone: 'success', text: 'high confidence' },
  low: { tone: 'warning', text: 'low confidence' },
  none: { tone: 'outline', text: 'no match' },
}

/** Old time (plays the live video), the proposal, and the new time with its buttons. */
function TimeLine({
  id,
  row,
  value,
  editable,
  onValue,
  playOld,
  playNew,
  previewTime,
  follow,
  label = 'New time',
}: {
  id: string
  row: RetimeRow | undefined
  value: string
  editable: boolean
  onValue: (v: string) => void
  playOld: (t: number) => void
  /** null while there is no new video (no preview yet) */
  playNew: ((t: number) => void) | null
  /** where the new video is paused; null while there is none */
  previewTime: (() => number | null) | null
  /** where the chapters put it, when there is no good proposal */
  follow?: number | null
  label?: string
}) {
  const p = row?.proposal ?? null
  const t = parseTime(value)
  const bad = value.trim() !== '' && t === null
  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-2 text-sm">
      <div>
        <span className="mb-1.5 block text-sm font-medium text-ink">Old</span>
        {row ? (
          <span className="inline-flex items-center gap-1 font-mono">
            {clockText(row.live)}
            <PlayButton label={`Play the video on the site from ${clockText(row.live)}`} onClick={() => playOld(row.live)} />
          </span>
        ) : (
          <span className="text-muted">new</span>
        )}
      </div>
      <div>
        <span className="mb-1.5 block text-sm font-medium text-ink">Suggested</span>
        {p && p.proposed !== null ? (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span className="font-mono">{clockText(p.proposed)}</span>
            <Badge tone={CONFIDENCE_WORDS[p.confidence].tone} size="sm">
              {CONFIDENCE_WORDS[p.confidence].text}
            </Badge>
            {editable ? (
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center text-sm font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2"
                onClick={() => onValue(clockText(p.proposed ?? 0))}
              >
                Use suggestion
              </button>
            ) : null}
          </span>
        ) : follow !== undefined && follow !== null ? (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span className="font-mono">{clockText(follow)}</span>
            <Badge tone="outline" size="sm">
              from the chapters
            </Badge>
            {editable ? (
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center text-sm font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2"
                onClick={() => onValue(clockText(follow))}
              >
                Use it
              </button>
            ) : null}
          </span>
        ) : (
          <span className="text-muted">{p ? 'no match in the new captions' : 'none'}</span>
        )}
      </div>
      <div>
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
        {/* below sm only: on a narrow row the buttons go under the field instead of past the row;
            from sm the group stays on one line as before */}
        <span className="inline-flex items-center gap-1 max-sm:flex-wrap">
          <input
            id={id}
            className={cx(small, 'max-w-28 font-mono')}
            value={value}
            inputMode="decimal"
            placeholder="m:ss.s"
            aria-invalid={bad || undefined}
            onChange={(e) => onValue(e.target.value)}
          />
          {editable && previewTime ? (
            <button
              type="button"
              className={buttonClass('ghost', 'sm')}
              title="Copy where the new video is paused"
              onClick={() => {
                const now = previewTime()
                if (now !== null) onValue(clockText(now))
              }}
            >
              Use preview time
            </button>
          ) : null}
          {t !== null && playNew ? <PlayButton label={`Play the new video from ${clockText(t)}`} onClick={() => playNew(t)} /> : null}
        </span>
      </div>
      {p && p.confidence !== 'high' && (p.oldText || p.newText) ? (
        <details className="w-full text-xs text-muted">
          <summary className={summaryClass}>What was compared</summary>
          <p className="mt-1">
            Old words: <q>{p.oldText || '(none)'}</q>
          </p>
          <p>
            New words: <q>{p.newText || '(none)'}</q>
          </p>
        </details>
      ) : null}
    </div>
  )
}

function GoneBox({ id, checked, onChange }: { id: string; checked: boolean; onChange: (gone: boolean) => void }) {
  return (
    <label htmlFor={id} className="inline-flex min-h-11 items-center gap-2 text-sm text-ink">
      <input id={id} type="checkbox" className="size-4 shrink-0 accent-brand-600 dark:accent-brand-400" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      Not in the new video
    </label>
  )
}

function CalloutBox({
  id,
  index,
  draft: c,
  row,
  old,
  state,
  editable,
  asks,
  newDurationSec,
  onChange,
  onRemove,
  playOld,
  playNew,
  previewTime,
}: {
  id: string
  index: number
  draft: CalloutDraft
  row: RetimeRow | undefined
  old: LessonCallout | undefined
  state: RowState
  editable: boolean
  /** the row may ask for the admin (RowBox) */
  asks: boolean
  newDurationSec: number | null
  onChange: (patch: Partial<CalloutDraft>) => void
  onRemove: () => void
  playOld: (t: number) => void
  /** null while there is no new video (no preview yet) */
  playNew: ((t: number) => void) | null
  /** where the new video is paused; null while there is none */
  previewTime: (() => number | null) | null
}) {
  const t = parseTime(c.t)
  const until = parseTime(c.until)
  const length = t !== null && until !== null ? round1(until - t) : null
  const problem = t !== null && until !== null ? calloutProblem({ t, until, text: tidyCalloutText(c.text), kind: c.kind }, newDurationSec) : null
  const maxSec = calloutMaxSec(c.kind)
  const oldLength = old ? old.until - old.t : 6
  /** a start time, keeping the callout's length on screen */
  const startAt = (v: string) => {
    const s = parseTime(v)
    onChange(s === null ? { t: v } : { t: v, until: clockText(newDurationSec !== null ? Math.min(s + oldLength, newDurationSec) : s + oldLength) })
  }
  return (
    <RowBox state={c.gone ? 'gone' : state} asks={asks}>
      <div className="flex flex-wrap items-end gap-2">
        {/* below sm the kind takes the whole line, so the select isn't squeezed to its text */}
        <div className="max-sm:w-full">
          <label htmlFor={`${id}-kind`} className="mb-1.5 block text-sm font-medium text-ink">
            Callout {index + 1}
          </label>
          <select id={`${id}-kind`} className={small} value={c.kind} disabled={c.gone} onChange={(e) => onChange({ kind: e.target.value as LessonCallout['kind'] })}>
            {(Object.keys(CALLOUT_KIND_WORDS) as LessonCallout['kind'][]).map((k) => (
              <option key={k} value={k}>
                {CALLOUT_KIND_WORDS[k]}
              </option>
            ))}
          </select>
        </div>
        {old ? (
          <span className="pb-2.5 text-xs text-muted">
            On the site now: {clockText(old.t)} to {clockText(old.until)}
          </span>
        ) : editable ? (
          <button type="button" className={buttonClass('danger-outline', 'sm')} onClick={onRemove}>
            Remove
          </button>
        ) : null}
      </div>
      {c.gone ? (
        <p className="text-xs text-muted [overflow-wrap:anywhere]">Not in the new video: {plain(c.text)}</p>
      ) : (
        <>
          <div>
            <label htmlFor={`${id}-text`} className="mb-1.5 block text-sm font-medium text-ink">
              Text (markdown with $latex$; a blank line starts the second paragraph)
            </label>
            <textarea
              id={`${id}-text`}
              className={cx(small, 'min-h-16 py-2 font-mono text-xs')}
              rows={3}
              value={c.text}
              maxLength={CALLOUT_TEXT_MAX}
              onChange={(e) => onChange({ text: e.target.value })}
            />
          </div>
          <TimeLine
            id={`${id}-t`}
            row={row}
            value={c.t}
            editable={editable}
            onValue={startAt}
            playOld={playOld}
            playNew={playNew}
            previewTime={previewTime}
            label="From"
          />
          <div className="flex flex-wrap items-end gap-2 text-sm">
            <div>
              <label htmlFor={`${id}-until`} className="mb-1.5 block text-sm font-medium text-ink">
                Until
              </label>
              {/* wraps below sm only, like the time field above */}
              <span className="inline-flex items-center gap-1 max-sm:flex-wrap">
                <input
                  id={`${id}-until`}
                  className={cx(small, 'max-w-28 font-mono')}
                  value={c.until}
                  inputMode="decimal"
                  placeholder="m:ss.s"
                  aria-invalid={(c.until.trim() !== '' && until === null) || undefined}
                  onChange={(e) => onChange({ until: e.target.value })}
                />
                {editable && previewTime ? (
                  <button
                    type="button"
                    className={buttonClass('ghost', 'sm')}
                    onClick={() => {
                      const now = previewTime()
                      if (now !== null) onChange({ until: clockText(now) })
                    }}
                  >
                    Use preview time
                  </button>
                ) : null}
              </span>
            </div>
            {length !== null ? (
              <span
                className={cx(
                  'pb-2 text-xs',
                  length > maxSec || length <= 0 ? 'font-medium text-danger' : length > CALLOUT_MAX_SEC ? 'font-medium text-warning' : 'text-muted',
                )}
              >
                {length} s on screen
                {length > maxSec
                  ? ` (at most ${maxSec} s)`
                  : length > CALLOUT_MAX_SEC
                    ? ` (more than ${CALLOUT_MAX_SEC} s: only while the slip is still on the board)`
                    : ''}
              </span>
            ) : null}
          </div>
          {problem && !(length !== null && length > maxSec) ? <p className="text-sm text-danger">This callout: {problem}.</p> : null}
        </>
      )}
      {old ? <GoneBox id={`${id}-gone`} checked={c.gone} onChange={(gone) => onChange({ gone })} /> : null}
    </RowBox>
  )
}
