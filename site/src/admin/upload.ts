/**
 * Chunked, resumable upload of a raw recording (Phase C, C3/C4).
 *
 * The server says how big a chunk is (UPLOAD_CHUNK_BYTES, 32 MiB by default) and how many there
 * are. Chunks go up one at a time (a phone-sized server keeps no big buffers), each retried up to
 * MAX_CHUNK_RETRIES times with a growing pause. The upload and job ids are kept in localStorage,
 * so after a reload the same file can be picked again and only the missing chunks are sent
 * (GET /api/admin/uploads/:id lists the ones the server has).
 *
 * Everything here is pure or takes its I/O as arguments, so it is unit-tested without a server.
 */
import { ApiError } from '../lib/api'
import { isRecord } from './jobs'

export const DEFAULT_CHUNK_BYTES = 32 * 1024 * 1024
/** retries after the first try, so up to 4 tries per chunk */
export const MAX_CHUNK_RETRIES = 3
export const ALLOWED_EXTENSIONS = ['.mov', '.mp4', '.m4v'] as const
/** UPLOAD_MAX_BYTES default on the server (2 GiB); the server has the final word */
export const DEFAULT_MAX_BYTES = 2 * 1024 * 1024 * 1024

/** ".MOV" → ".mov"; "" when the name has no extension. */
export function fileExtension(name: string): string {
  const m = /(\.[A-Za-z0-9]{1,8})$/.exec(name.trim())
  return m ? m[1].toLowerCase() : ''
}

export function isAllowedVideo(name: string): boolean {
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(fileExtension(name))
}

/** Number of chunks for a file (0 for an empty file). */
export function chunkCount(size: number, chunkSize: number): number {
  if (!(size > 0) || !(chunkSize > 0)) return 0
  return Math.ceil(size / chunkSize)
}

/** Byte range [start, end) of chunk n: every chunk is exactly chunkSize except the last. */
export function chunkRange(n: number, size: number, chunkSize: number): { start: number; end: number } {
  const start = n * chunkSize
  return { start, end: Math.min(size, start + chunkSize) }
}

/** Chunks still to send, ascending. Ignores junk and out-of-range numbers in `received`. */
export function missingChunks(chunks: number, received: readonly number[]): number[] {
  const have = new Set(received.filter((n) => Number.isInteger(n) && n >= 0 && n < chunks))
  const out: number[] = []
  for (let n = 0; n < chunks; n++) if (!have.has(n)) out.push(n)
  return out
}

/** Bytes the server holds, given the chunks it has. */
export function bytesDone(received: Iterable<number>, size: number, chunkSize: number): number {
  const chunks = chunkCount(size, chunkSize)
  let total = 0
  for (const n of new Set(received)) {
    if (!Number.isInteger(n) || n < 0 || n >= chunks) continue
    const { start, end } = chunkRange(n, size, chunkSize)
    total += end - start
  }
  return total
}

/** Pause before retry r (1-based): 1 s, 2 s, 4 s, … capped at 30 s. */
export function retryDelayMs(retry: number): number {
  return Math.min(30_000, 1000 * 2 ** Math.max(0, retry - 1))
}

/** Worth trying again: no answer, a timeout, rate limiting or a passing server error. */
export function isRetryable(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false
  const s = err.status
  return s === 0 || s === 408 || s === 429 || (s >= 500 && s !== 501 && s !== 507)
}

export function isAbort(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { name?: unknown }).name === 'AbortError'
}

export function abortError(): Error {
  const e = new Error('Upload paused')
  e.name = 'AbortError'
  return e
}

/** Thrown when a chunk keeps failing (or fails for a reason a retry can't fix). */
export class ChunkUploadError extends Error {
  readonly chunk: number
  readonly tries: number
  /** the last error (an ApiError, usually) */
  readonly reason: unknown
  constructor(chunk: number, tries: number, reason: unknown) {
    super(`Chunk ${chunk + 1} failed after ${tries} ${tries === 1 ? 'try' : 'tries'}`)
    this.name = 'ChunkUploadError'
    this.chunk = chunk
    this.tries = tries
    this.reason = reason
  }
}

export interface UploadProgress {
  /** bytes the server has (whole chunks) plus the part of the current chunk sent so far */
  done: number
  total: number
  /** 0-based chunk being sent, or -1 when finished */
  chunk: number
  chunks: number
  /** retry number of the current chunk (0 on the first try) */
  retry: number
  /** set while waiting before a retry */
  waitingMs?: number
  lastError?: unknown
}

/** Anything sliceable with a size: a File, or a Blob in tests. */
export interface ChunkSource {
  readonly size: number
  slice(start: number, end: number): Blob
}

export interface UploadPlan {
  size: number
  chunkSize: number
  chunks: number
  /** chunks the server already has */
  received: readonly number[]
}

export interface UploadDeps {
  /** PUT one chunk; reports bytes of this chunk sent so far; rejects with ApiError or an AbortError */
  put(n: number, body: Blob, onBytes: (loaded: number) => void, signal: AbortSignal): Promise<void>
  /** waits ms (rejects with an AbortError when the signal fires) */
  sleep(ms: number, signal: AbortSignal): Promise<void>
  onProgress?(p: UploadProgress): void
  signal: AbortSignal
}

/** Checks the server's numbers against the file before anything is sent. */
export function planProblem(file: ChunkSource, plan: Pick<UploadPlan, 'size' | 'chunkSize' | 'chunks'>): string | null {
  if (file.size !== plan.size) return `The file is ${file.size} bytes but the upload expects ${plan.size}.`
  if (!(plan.chunkSize > 0) || chunkCount(plan.size, plan.chunkSize) !== plan.chunks) return 'The server sent an upload plan that does not add up.'
  return null
}

/**
 * Sends every chunk the server doesn't have yet, in order. Resolves when all are sent; rejects
 * with an AbortError when paused, or a ChunkUploadError when a chunk can't be sent.
 */
export async function uploadMissingChunks(file: ChunkSource, plan: UploadPlan, deps: UploadDeps): Promise<void> {
  const problem = planProblem(file, plan)
  if (problem) throw new Error(problem)
  const have = new Set(plan.received)
  const todo = missingChunks(plan.chunks, plan.received)
  const report = (p: Omit<UploadProgress, 'total' | 'chunks'>) => deps.onProgress?.({ ...p, total: plan.size, chunks: plan.chunks })
  for (const n of todo) {
    const { start, end } = chunkRange(n, plan.size, plan.chunkSize)
    const base = bytesDone(have, plan.size, plan.chunkSize)
    for (let retry = 0; ; retry++) {
      if (deps.signal.aborted) throw abortError()
      report({ done: base, chunk: n, retry })
      try {
        await deps.put(n, file.slice(start, end), (loaded) => report({ done: base + Math.min(loaded, end - start), chunk: n, retry }), deps.signal)
        break
      } catch (err) {
        if (isAbort(err) || deps.signal.aborted) throw abortError()
        if (retry >= MAX_CHUNK_RETRIES || !isRetryable(err)) throw new ChunkUploadError(n, retry + 1, err)
        const waitingMs = retryDelayMs(retry + 1)
        report({ done: base, chunk: n, retry: retry + 1, waitingMs, lastError: err })
        await deps.sleep(waitingMs, deps.signal)
      }
    }
    have.add(n)
  }
  report({ done: plan.size, chunk: -1, retry: 0 })
}

/** A wait that a pause cuts short. */
export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError())
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

// ---------------------------------------------------------------------------------------------
// Resume after a reload: the ids live in localStorage (this browser only)

export const PENDING_KEY = 'tangent.admin.upload.v1'

export interface PendingUpload {
  uploadId: string
  jobId: string
  filename: string
  size: number
  /** File.lastModified when the upload started (0 if unknown) */
  lastModified: number
  chunkSize: number
  chunks: number
  title: string
  startedAt: number
  /** set when the upload replaces the video of this live lesson (Replace a video), absent for a new lesson */
  replaceLessonId?: string
}

/** A lesson id as the dashboard's hash routes accept it (jobs.ts ROUTE_ID). */
const LESSON_ID_RE = /^[A-Za-z0-9_.:-]{1,120}$/

export function serializePending(p: PendingUpload): string {
  return JSON.stringify({ v: 1, ...p })
}

/** The saved upload, or null when there is none or it doesn't parse. */
export function parsePending(raw: string | null): PendingUpload | null {
  if (!raw) return null
  let v: unknown
  try {
    v = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(v) || v.v !== 1) return null
  const { uploadId, jobId, filename, size, lastModified, chunkSize, chunks, title, startedAt, replaceLessonId } = v
  if (typeof uploadId !== 'string' || !uploadId || typeof jobId !== 'string' || !jobId || typeof filename !== 'string') return null
  if (typeof size !== 'number' || !(size > 0) || typeof chunkSize !== 'number' || !(chunkSize > 0)) return null
  if (typeof chunks !== 'number' || chunkCount(size, chunkSize) !== chunks) return null
  const out: PendingUpload = {
    uploadId,
    jobId,
    filename,
    size,
    lastModified: typeof lastModified === 'number' ? lastModified : 0,
    chunkSize,
    chunks,
    title: typeof title === 'string' ? title : '',
    startedAt: typeof startedAt === 'number' ? startedAt : 0,
  }
  if (typeof replaceLessonId === 'string' && LESSON_ID_RE.test(replaceLessonId)) out.replaceLessonId = replaceLessonId
  return out
}

type PickedFile = { name: string; size: number; lastModified?: number }

/**
 * How a picked file compares with the one the saved upload was started with: `same` (name, size and,
 * when both are known, date), `date` (same name and size but another date: a phone's photo picker can
 * hand over a fresh copy each time, so ask rather than refuse) or `no`.
 */
export function pendingFileMatch(p: PendingUpload, file: PickedFile): 'same' | 'date' | 'no' {
  if (file.name !== p.filename || file.size !== p.size) return 'no'
  if (p.lastModified > 0 && file.lastModified !== undefined && file.lastModified > 0 && file.lastModified !== p.lastModified) return 'date'
  return 'same'
}

/** Can this file continue the saved upload? (Same name and size; see pendingFileMatch.) */
export function fileMatchesPending(p: PendingUpload, file: PickedFile): boolean {
  return pendingFileMatch(p, file) !== 'no'
}

/** The question to ask before continuing with a file whose date differs. */
export const DATE_MISMATCH_QUESTION =
  'That file has the same name and size as the upload, but a different date (a phone can give a fresh copy each time it is picked). Continue only if it is the same recording. Continue?'
