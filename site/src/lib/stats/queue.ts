/**
 * The send queue for anonymous counts. Merges equal counts, then sends them to POST /api/stats:
 * at 30 queued counts, 60 s after the first one, and when the page is hidden or closed (the caller
 * wires those). Each request is a simple CORS request: `text/plain`, no cookie
 * (`credentials: 'omit'`), no Referer (the page address never leaves), `keepalive` so it
 * survives the page closing. No retries: a failed send is dropped. A 429 pauses counting for
 * 10 minutes: `paused()` tells the caller not to mark anything as counted meanwhile, and counts
 * already queued wait for the pause to end.
 */
import { MAX_BODY_BYTES, MAX_EVENTS, metricSpec, STATS_VERSION, type StatsTuple } from './contract'

/** Sends one body; resolves with the status (0 when no answer arrived). */
export type Transport = (url: string, body: string) => Promise<number>

export const FLUSH_AT_EVENTS = 30
export const FLUSH_DELAY_MS = 60_000
export const BACKOFF_MS = 10 * 60_000
/** Room left for the batch wrapper under the server's 8 KB limit. */
const BODY_BUDGET = MAX_BODY_BYTES - 200

export interface QueueOptions {
  url: string
  /** Checked when counts are added and again when they are sent. */
  allowed: () => boolean
  send?: Transport
  now?: () => number
  flushAt?: number
  delayMs?: number
  backoffMs?: number
  /** each batch as it goes out (debug mode only) */
  onSend?: (events: StatsTuple[]) => void
}

export interface StatsQueue {
  add(events: readonly StatsTuple[]): void
  /** Sends everything queued now. */
  flush(): void
  /** Queued counts (merged). */
  size(): number
  /** Drops what is queued (counting was turned off). */
  clear(): void
  /** True during the pause after a 429: nothing new is taken, so nothing should be marked as sent. */
  paused(): boolean
  dispose(): void
}

/** The browser transport: fetch, text/plain, no cookie, no Referer, keepalive. */
export const fetchTransport: Transport = async (url, body) => {
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body,
    })
    return res.status
  } catch {
    return 0
  }
}

/** Splits counts into request bodies of at most MAX_EVENTS tuples and about 8 KB each. */
export function batches(events: readonly StatsTuple[]): string[] {
  const out: string[] = []
  let chunk: StatsTuple[] = []
  let bytes = 0
  const push = () => {
    if (chunk.length > 0) out.push(JSON.stringify({ v: STATS_VERSION, e: chunk }))
    chunk = []
    bytes = 0
  }
  for (const t of events) {
    const size = JSON.stringify(t).length + 1
    if (chunk.length >= MAX_EVENTS || bytes + size > BODY_BUDGET) push()
    chunk.push(t)
    bytes += size
  }
  push()
  return out
}

export function createQueue(opts: QueueOptions): StatsQueue {
  const send = opts.send ?? fetchTransport
  const now = opts.now ?? Date.now
  const flushAt = opts.flushAt ?? FLUSH_AT_EVENTS
  const delayMs = opts.delayMs ?? FLUSH_DELAY_MS
  const backoffMs = opts.backoffMs ?? BACKOFF_MS

  /** queued tuples in order; `open` points at the tuple still taking merges for each metric|key|bucket */
  let queued: StatsTuple[] = []
  const open = new Map<string, StatsTuple>()
  let timer: ReturnType<typeof setTimeout> | null = null
  let pausedUntil = 0

  function stopTimer(): void {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function clear(): void {
    queued = []
    open.clear()
    stopTimer()
  }

  const paused = () => now() < pausedUntil

  function flush(): void {
    stopTimer()
    if (queued.length === 0) return
    if (paused() && opts.allowed()) {
      // counted before the 429 arrived: send them when the pause ends (unless the page closes first)
      timer = setTimeout(flush, pausedUntil - now())
      return
    }
    const events = queued
    clear()
    if (!opts.allowed()) return
    for (const body of batches(events)) {
      void send(opts.url, body).then(
        (status) => {
          if (status === 429) pausedUntil = now() + backoffMs
        },
        () => {},
      )
    }
    opts.onSend?.(events)
  }

  function add(events: readonly StatsTuple[]): void {
    if (events.length === 0 || paused() || !opts.allowed()) return
    for (const t of events) {
      const [metric, key, bucket, n = 1] = t
      const nMax = metricSpec(metric)?.nMax ?? 1
      const k = `${metric}\t${key}\t${bucket}`
      let left = n
      const cur = open.get(k)
      if (cur) {
        const room = nMax - (cur[3] ?? 1)
        const take = Math.min(room, left)
        cur[3] = (cur[3] ?? 1) + take
        left -= take
      }
      while (left > 0) {
        const take = Math.min(nMax, left)
        const tuple: StatsTuple = [metric, key, bucket, take]
        queued.push(tuple)
        open.set(k, tuple)
        left -= take
      }
    }
    if (queued.length >= flushAt) flush()
    else if (queued.length > 0 && timer === null) timer = setTimeout(flush, delayMs)
  }

  return {
    add,
    flush,
    size: () => queued.length,
    clear,
    paused,
    dispose: clear,
  }
}
