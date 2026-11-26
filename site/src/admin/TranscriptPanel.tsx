/** The preview's transcript, built from its captions; a row's time seeks the preview there. */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { cx } from '../components/progress/styles'
import { Spinner } from '../components/ui/Icon'
import { adminApi, errorText } from './adminApi'
import { formatTime } from './edit'
import { Notice } from './parts'
import { rowIndexAt, transcriptFromVtt, type TranscriptRow } from './transcript'

export function TranscriptPanel({ jobId, videoRef, seek }: { jobId: string; videoRef: RefObject<HTMLVideoElement | null>; seek: (t: number) => void }) {
  const [rows, setRows] = useState<TranscriptRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [current, setCurrent] = useState(-1)
  const listRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const ac = new AbortController()
    adminApi
      .captions(jobId, ac.signal)
      .then((vtt) => setRows(transcriptFromVtt(vtt)))
      .catch((err: unknown) => {
        if (!ac.signal.aborted) setError(errorText(err))
      })
    return () => ac.abort()
  }, [jobId])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !rows) return
    const onTime = () => setCurrent(rowIndexAt(rows, video.currentTime))
    video.addEventListener('timeupdate', onTime)
    return () => video.removeEventListener('timeupdate', onTime)
  }, [videoRef, rows])

  useEffect(() => {
    if (current < 0) return
    const el = listRef.current?.querySelector<HTMLElement>(`[data-row="${current}"]`)
    const list = listRef.current
    if (el && list) {
      const top = el.offsetTop - list.offsetTop
      if (top < list.scrollTop || top > list.scrollTop + list.clientHeight - el.clientHeight) list.scrollTo({ top: Math.max(0, top - 40) })
    }
  }, [current])

  if (error) return <Notice tone="error">Couldn't load the captions: {error}</Notice>
  if (!rows)
    return (
      <div className="flex items-center gap-2 text-sm text-muted">
        <Spinner /> Loading the transcript…
      </div>
    )
  if (rows.length === 0) return <p className="text-sm text-muted">The captions file has no cues.</p>
  return (
    <ol ref={listRef} className="relative max-h-[28rem] space-y-0.5 overflow-y-auto pr-1 text-sm leading-relaxed">
      {rows.map((r, i) => (
        // the cue playing now: a white bar down its left edge as well as the tint (a tint alone is
        // too close to the panel to see); every row keeps the 2 px border so the text never moves
        <li key={i} data-row={i} className={cx('flex gap-3 px-2 py-1', i === current ? 'border-l-2 border-l-brand-600 bg-brand-50' : 'border-l-2 border-l-transparent')}>
          {/* a 44 by 44 px target: -my-1 pt-1 stretches it over the row's padding (so a one-line cue
              stays 44 px tall) while the time still lines up with the cue's first line; the focus
              outline sits inside it, so the list's scroll box never clips it */}
          <button
            type="button"
            className="-my-1 inline-flex min-h-11 min-w-11 shrink-0 items-start px-1 pt-1 font-mono text-xs text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:-outline-offset-2"
            onClick={() => seek(r.t)}
          >
            {formatTime(Math.floor(r.t))}
          </button>
          <span className="text-ink">{r.text}</span>
        </li>
      ))}
    </ol>
  )
}
