/**
 * Chapters and correction callouts for the published lesson, in final-video seconds (the preview
 * is the final video, so its clock is the one to use). "Now" copies the preview's current time and
 * "Play from" plays it from a time, so both are there only once the job has a preview. A new
 * lesson's job only: a replacement job is re-timed in RetimePanel instead.
 */
import { useId, useMemo, useState, type ReactNode } from 'react'
import { buttonClass, cx, inputClass } from '../components/progress/styles'
import { CALLOUT_TEXT_MAX, CHAPTER_TITLE_MAX, draftFromExtras, extrasFromDraft, formatTime, parseTime, sameExtras, type ExtrasDraft } from './edit'
import { ErrorList, Notice } from './parts'
import type { CalloutKind, Extras } from './types'

// the kit's field (44 px tall, the white focus outline), a little tighter inside
const small = cx(inputClass, 'px-2.5 text-sm')

export function ExtrasEditor({
  initial,
  editable,
  lockedWhy,
  durationSec,
  hasPreview = false,
  missingWhy = null,
  getTime,
  seek,
  onSave,
}: {
  initial: Extras
  editable: boolean
  /** while not editable, why (lockedReason in jobs.ts): the start of the notice */
  lockedWhy: string
  /** the preview's length, once known */
  durationSec: number | undefined
  /** the job has its preview: only then is there a time for "Now" to copy, or a video to play from a time */
  hasPreview?: boolean
  /** without a preview, why the worker won't make one (missingWhy in jobStatusText.ts); null while it still may */
  missingWhy?: string | null
  /** the preview's current time, or null without a preview */
  getTime: () => number | null
  seek: (t: number) => void
  onSave: (extras: Extras) => Promise<void>
}) {
  const id = useId()
  const [saved, setSaved] = useState<Extras>(initial)
  const [draft, setDraft] = useState<ExtrasDraft>(() => draftFromExtras(initial))
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const parsed = useMemo(() => extrasFromDraft(draft, durationSec), [draft, durationSec])
  const dirty = parsed.extras === null || !sameExtras(parsed.extras, saved)

  const readTime = () => {
    const t = getTime()
    return t === null ? null : formatTime(Math.round(t * 10) / 10)
  }
  // "Now" copies the preview's time, so it is offered only while there is a preview to pause
  const nowText = editable && hasPreview ? readTime : null
  // the intro's end after "type 1:23 or 83", true to the job: Now only once there is a preview, and
  // no promise of a preview that won't come; null when the times can't change
  const howToSet = !editable
    ? null
    : hasPreview
      ? ', or press Now while the preview is paused at the right moment.'
      : missingWhy === null
        ? '. Once the worker has made the preview, Now copies where it is paused.'
        : '.'

  const setChapter = (i: number, patch: Partial<ExtrasDraft['chapters'][number]>) => {
    setDraft((d) => ({ ...d, chapters: d.chapters.map((c, k) => (k === i ? { ...c, ...patch } : c)) }))
    setMessage(null)
  }
  const setCallout = (i: number, patch: Partial<ExtrasDraft['callouts'][number]>) => {
    setDraft((d) => ({ ...d, callouts: d.callouts.map((c, k) => (k === i ? { ...c, ...patch } : c)) }))
    setMessage(null)
  }

  const save = async () => {
    const result = extrasFromDraft(draft, durationSec)
    if (result.extras === null) {
      setErrors(result.errors)
      return
    }
    setErrors([])
    setBusy(true)
    try {
      await onSave(result.extras)
      setSaved(result.extras)
      setDraft(draftFromExtras(result.extras))
      setMessage('Saved.')
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Saving failed.'])
    } finally {
      setBusy(false)
    }
  }

  // "Play from" seeks the preview, so like Now it is there only once the job has one
  const goButton = (value: string) => {
    const t = hasPreview ? parseTime(value) : null
    return t === null ? null : (
      <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => seek(t)}>
        Play from {formatTime(t)}
      </button>
    )
  }

  return (
    <div className="space-y-5">
      <p className="text-body text-muted">
        Times are in the final video{hasPreview ? ' (the preview)' : ''}
        {howToSet === null ? (
          '.'
        ) : (
          <>
            : type <code className="font-mono">1:23</code> or <code className="font-mono">83</code>
            {howToSet}
          </>
        )}
      </p>
      {!editable ? <Notice>{lockedWhy}, so its chapters and callouts can't change.</Notice> : null}

      <fieldset disabled={!editable || busy} className="space-y-2">
        <legend className="mb-2 text-body font-medium text-ink">Chapters</legend>
        {draft.chapters.length === 0 ? <p className="text-sm text-muted">No chapters yet.</p> : null}
        {draft.chapters.map((c, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-surface-2 p-3">
            <TimeInput id={`${id}-ch-${i}-t`} label="Starts" value={c.t} onChange={(v) => setChapter(i, { t: v })} nowText={nowText} />
            {/* at least 12rem (then it wraps under the time), but never wider than a phone's row */}
            <div className="min-w-[min(12rem,100%)] flex-1">
              <label htmlFor={`${id}-ch-${i}-title`} className="mb-1.5 block text-sm font-medium text-ink">
                Title
              </label>
              <input
                id={`${id}-ch-${i}-title`}
                className={small}
                value={c.title}
                maxLength={CHAPTER_TITLE_MAX}
                onChange={(e) => setChapter(i, { title: e.target.value })}
              />
            </div>
            <div className="flex items-center gap-2">
              {goButton(c.t)}
              {editable ? (
                <button
                  type="button"
                  className={buttonClass('danger-outline', 'sm')}
                  onClick={() => setDraft((d) => ({ ...d, chapters: d.chapters.filter((_, k) => k !== i) }))}
                >
                  Remove
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {editable ? (
          <button
            type="button"
            className={buttonClass('secondary', 'sm')}
            onClick={() => setDraft((d) => ({ ...d, chapters: [...d.chapters, { t: readTime() ?? (d.chapters.length === 0 ? '0:00' : ''), title: '' }] }))}
          >
            Add chapter
          </button>
        ) : null}
      </fieldset>

      <fieldset disabled={!editable || busy} className="space-y-2">
        <legend className="mb-2 text-body font-medium text-ink">Callouts</legend>
        <p className="text-sm text-muted">
          A correction shows over the video when the board or the narration has a slip; a key step typesets a line that is hard to read. Markdown with
          $latex$, one or two short paragraphs (a blank line starts the second).
        </p>
        {draft.callouts.length === 0 ? <p className="text-sm text-muted">No callouts yet.</p> : null}
        {draft.callouts.map((c, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-line bg-surface-2 p-3">
            <div className="flex flex-wrap items-end gap-2">
              <TimeInput id={`${id}-co-${i}-t`} label="From" value={c.t} onChange={(v) => setCallout(i, { t: v })} nowText={nowText} />
              <TimeInput
                id={`${id}-co-${i}-until`}
                label="Until"
                value={c.until}
                onChange={(v) => setCallout(i, { until: v })}
                nowText={nowText}
              />
              <div>
                <label htmlFor={`${id}-co-${i}-kind`} className="mb-1.5 block text-sm font-medium text-ink">
                  Kind
                </label>
                <select
                  id={`${id}-co-${i}-kind`}
                  className={small}
                  value={c.kind}
                  onChange={(e) => setCallout(i, { kind: e.target.value as CalloutKind })}
                >
                  <option value="correction">Correction</option>
                  <option value="key-step">Key step</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                {goButton(c.t)}
                {editable ? (
                  <button
                    type="button"
                    className={buttonClass('danger-outline', 'sm')}
                    onClick={() => setDraft((d) => ({ ...d, callouts: d.callouts.filter((_, k) => k !== i) }))}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
            <div>
              <label htmlFor={`${id}-co-${i}-text`} className="mb-1.5 block text-sm font-medium text-ink">
                Text
              </label>
              <textarea
                id={`${id}-co-${i}-text`}
                className={cx(small, 'min-h-16 py-2')}
                rows={3}
                value={c.text}
                maxLength={CALLOUT_TEXT_MAX}
                onChange={(e) => setCallout(i, { text: e.target.value })}
              />
            </div>
          </div>
        ))}
        {editable ? (
          <button
            type="button"
            className={buttonClass('secondary', 'sm')}
            onClick={() =>
              setDraft((d) => {
                const now = getTime()
                const t = now === null ? '' : formatTime(Math.round(now * 10) / 10)
                const until = now === null ? '' : formatTime(Math.round((now + 6) * 10) / 10)
                return { ...d, callouts: [...d.callouts, { t, until, kind: 'correction', text: '' }] }
              })
            }
          >
            Add callout
          </button>
        ) : null}
      </fieldset>

      <ErrorList errors={errors} />
      {message && !dirty ? <Notice tone="success">{message}</Notice> : null}
      {editable ? (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={buttonClass('primary', 'sm')} disabled={busy || !dirty} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save chapters and callouts'}
          </button>
          {dirty ? <span className="text-sm text-warning">Unsaved changes</span> : null}
        </div>
      ) : null}
    </div>
  )
}

function TimeInput({
  id,
  label,
  value,
  onChange,
  nowText,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  /** reads the preview's time for "Now"; null hides the button */
  nowText: (() => string | null) | null
}) {
  const bad = value.trim() !== '' && parseTime(value) === null
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="flex items-center gap-1">
        <input
          id={id}
          className={cx(small, 'max-w-28 font-mono')}
          value={value}
          inputMode="decimal"
          placeholder="0:00"
          aria-invalid={bad || undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        {nowText ? (
          <NowButton
            onClick={() => {
              const t = nowText()
              if (t !== null) onChange(t)
            }}
          >
            Now
          </NowButton>
        ) : null}
      </div>
    </div>
  )
}

function NowButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={buttonClass('ghost', 'sm')} onClick={onClick} title="Use the preview's current time">
      {children}
    </button>
  )
}
