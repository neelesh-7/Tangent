import { useEffect, useState } from 'react'
import { parseVtt, transcriptRows, type TranscriptRow } from './vtt'

export type TranscriptState =
  | { status: 'none' } // the lesson has no captions
  | { status: 'loading' }
  | { status: 'ready'; rows: TranscriptRow[] }
  | { status: 'error' } // fetch failed, or the file had no usable cues

const cache = new Map<string, Promise<TranscriptRow[]>>()

/** Fetches and parses a captions file once per page load (a failed fetch can be retried later). */
export function loadTranscript(url: string): Promise<TranscriptRow[]> {
  const hit = cache.get(url)
  if (hit) return hit
  const p = fetch(url, { credentials: 'same-origin' })
    .then((r) => {
      if (!r.ok) throw new Error(`captions ${r.status}`)
      return r.text()
    })
    .then((text) => transcriptRows(parseVtt(text)))
  cache.set(url, p)
  p.catch(() => cache.delete(url))
  return p
}

/** The transcript rows for a lesson's captions file. Never throws; 'error' and 'none' mean "hide the transcript". */
export function useTranscript(url: string | undefined): TranscriptState {
  const [state, setState] = useState<{ url: string | undefined; value: TranscriptState }>({ url, value: url ? { status: 'loading' } : { status: 'none' } })

  useEffect(() => {
    if (!url) return
    let live = true
    loadTranscript(url).then(
      (rows) => {
        if (live) setState({ url, value: rows.length > 0 ? { status: 'ready', rows } : { status: 'error' } })
      },
      () => {
        if (live) setState({ url, value: { status: 'error' } })
      },
    )
    return () => {
      live = false
    }
  }, [url])

  if (!url) return { status: 'none' }
  // a different lesson's captions are still loading
  return state.url === url ? state.value : { status: 'loading' }
}
