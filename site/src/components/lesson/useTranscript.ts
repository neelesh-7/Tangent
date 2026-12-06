import { useEffect, useState } from 'react'
import { parseVtt, transcriptRows, type TranscriptRow } from './vtt'

export type TranscriptState =
  | { status: 'none' } // the lesson has no captions
  | { status: 'loading' }
  | { status: 'ready'; rows: TranscriptRow[] }
  | { status: 'error' } // fetch failed, or the file had no usable cues

const cache = new Map<string, Promise<TranscriptRow[]>>()

/**
 * The rows of every captions file that has loaded, so a lesson opened again in this page load (Back
 * from practice) has its transcript in its first render. Starting on the skeleton instead made the page
 * a few hundred pixels shorter at the moment ScrollRestoration put the scroll position back, which cut
 * a deep position short.
 */
const loaded = new Map<string, TranscriptRow[]>()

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
  p.then(
    (rows) => void loaded.set(url, rows),
    () => cache.delete(url),
  )
  return p
}

/** What useTranscript shows for `url` before (or without) waiting: 'ready' at once when its file has loaded. */
function knownState(url: string | undefined): TranscriptState {
  if (!url) return { status: 'none' }
  const rows = loaded.get(url)
  if (!rows) return { status: 'loading' }
  return rows.length > 0 ? { status: 'ready', rows } : { status: 'error' }
}

/** True when two states show the same thing (the same rows, not just equal ones). */
function sameState(a: TranscriptState, b: TranscriptState): boolean {
  if (a.status === 'ready') return b.status === 'ready' && a.rows === b.rows
  return a.status === b.status
}

/** The transcript rows for a lesson's captions file. Never throws; 'error' and 'none' mean "hide the transcript". */
export function useTranscript(url: string | undefined): TranscriptState {
  const [state, setState] = useState<{ url: string | undefined; value: TranscriptState }>(() => ({ url, value: knownState(url) }))

  useEffect(() => {
    if (!url) return
    let live = true
    // Asked even when the first render had the rows: the answer is then the same rows and changes
    // nothing. Not asking would leave a file that finished loading between that render and this effect
    // (a fetch started by an earlier visit) on 'loading' for good.
    const settle = (value: TranscriptState) => {
      if (live) setState((s) => (s.url === url && sameState(s.value, value) ? s : { url, value }))
    }
    loadTranscript(url).then(
      (rows) => settle(rows.length > 0 ? { status: 'ready', rows } : { status: 'error' }),
      () => settle({ status: 'error' }),
    )
    return () => {
      live = false
    }
  }, [url])

  if (!url) return { status: 'none' }
  // another lesson's captions: ready at once if that file has loaded, otherwise still loading
  return state.url === url ? state.value : knownState(url)
}
