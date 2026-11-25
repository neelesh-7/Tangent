/**
 * Client for the admin routes (server/admin.ts). Every call goes to API_ORIGIN (config.ts) with
 * the session cookie:
 *
 * - The dashboard as a page of the site (https://stayonthetangent.ca/admin, src/pages/AdminPage.tsx)
 *   is built with API_ORIGIN = https://api.stayonthetangent.ca: every URL is absolute and every
 *   call sends the cookie cross-origin (fetch `credentials: 'include'`, XHR `withCredentials`).
 *   The API host answers /api/admin/* with CORS for the site's origin, and its admin gate takes
 *   same-site requests (the site, api. and media. share one registrable domain).
 * - The API host's own build (vite.admin.config.ts, /admin/ on that host) and local dev leave
 *   API_ORIGIN empty: paths stay relative and same-origin, as before.
 *
 * JSON writes send `Content-Type: application/json` (the CSRF guard rejects anything else); only
 * the chunk PUT sends application/octet-stream, which the server accepts on that route alone.
 *
 * Errors are ApiError from src/lib/api.ts: the server's `{ error: '<code>' }`, or status 0 with
 * 'network' / 'timeout' when no answer arrived.
 */
import { API_ORIGIN } from '../config'
import { ApiError } from '../lib/api'
import { isRecord, normalizeJob } from './jobs'
import { normalizeReplace, normalizeReplaceExtras, normalizeRetime } from './replace'
import type { ReplaceExtras, RetimeJson } from './replaceTypes'
import type { Extras, Job, NewUpload, NewUploadInput, Pair, UploadState } from './types'
import { abortError } from './upload'

const TIMEOUT_MS = 20_000
/**
 * GET /api/admin/me decides what /admin shows first, and runs alongside the site's own session
 * check (GET /api/me, 15 s): giving up sooner keeps a host that doesn't answer to one wait before
 * "Can't open the dashboard", and each Try again short. It is a tiny answer.
 */
export const ME_TIMEOUT_MS = 10_000
/** The server reads the whole file to hash it (up to 2 GiB on a small VM). */
const COMPLETE_TIMEOUT_MS = 20 * 60_000
/** One 32 MiB chunk on a slow home connection. */
const CHUNK_TIMEOUT_MS = 15 * 60_000

export type Method = 'GET' | 'POST' | 'PUT'

/** An admin route's URL: `/api/admin/...` on API_ORIGIN (absolute), or as it is when API_ORIGIN is empty. */
export function adminUrl(path: string): string {
  return API_ORIGIN + path
}

/** Sends the session cookie: cross-origin to API_ORIGIN when it is set, else same-origin only. */
export const ADMIN_CREDENTIALS: RequestCredentials = API_ORIGIN ? 'include' : 'same-origin'

/**
 * What to do when the course bundled into this dashboard is older than what is live (a newer or
 * rolled-back replacement, a lesson published since). The site's /admin page is part of the site's
 * build, which the worker publishes on approval: usually the tab was opened before that publish,
 * and a reload is enough. The API host's own build (vite.admin.config.ts, base /admin/, only where
 * the host doesn't redirect to the site) gets its course when the API host is deployed.
 */
export const STALE_BUILD_HINT: string =
  import.meta.env.BASE_URL === '/admin/' ? 'Redeploy the API host first.' : 'Reload this page. If it still shows, publish the site again.'

/**
 * One JSON call to the API host: the parsed answer, or ApiError with the server's error code
 * (status 0 with 'network' or 'timeout' when no answer arrived). Shared with the pages that keep
 * their own calls (Replace a video, Analytics). `path` is the route (`/api/admin/...`).
 */
export async function request(method: Method, path: string, body?: unknown, timeoutMs = TIMEOUT_MS): Promise<unknown> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const init: RequestInit = { method, credentials: ADMIN_CREDENTIALS, headers, cache: 'no-store' }
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body ?? {})
  }
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  init.signal = controller.signal
  let res: Response
  let raw: string
  try {
    res = await fetch(adminUrl(path), init)
    raw = await res.text()
  } catch {
    throw new ApiError(0, timedOut ? 'timeout' : 'network')
  } finally {
    clearTimeout(timer)
  }
  let data: unknown = undefined
  if (raw !== '') {
    try {
      data = JSON.parse(raw) as unknown
    } catch {
      if (res.ok) throw new ApiError(res.status, 'bad_response')
    }
  }
  if (res.status < 200 || res.status >= 300) {
    throw new ApiError(res.status, isRecord(data) && typeof data.error === 'string' ? data.error : `http_${res.status}`)
  }
  return data
}

const job = (id: string) => `/api/admin/jobs/${encodeURIComponent(id)}`
const upload = (id: string) => `/api/admin/uploads/${encodeURIComponent(id)}`

const positiveInt = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null)

/**
 * One job from the job JSON: normalizeJob, plus a replacement job's `replaces` and its extras as
 * the server keeps them (normalizeJob keeps only what a new lesson uses: no title callouts, no
 * moments or poster frame).
 */
export function toJob(v: unknown): Job | null {
  const found = normalizeJob(v)
  if (!found || !isRecord(v)) return found
  const replaces = normalizeReplace(v.replaces)
  found.replaces = replaces
  found.replaceExtras = replaces ? normalizeReplaceExtras(v.extras) : null
  return found
}

export const adminApi = {
  /** 200 for an admin; ApiError 401 (signed out), 403 (not an admin) or 404 (admin turned off). */
  async me(): Promise<{ username: string }> {
    const data = await request('GET', '/api/admin/me', undefined, ME_TIMEOUT_MS)
    if (!isRecord(data) || typeof data.username !== 'string' || data.admin !== true) throw new ApiError(200, 'bad_response')
    return { username: data.username }
  },

  async createUpload(input: NewUploadInput): Promise<NewUpload> {
    const data = await request('POST', '/api/admin/uploads', input)
    if (!isRecord(data) || typeof data.uploadId !== 'string' || typeof data.jobId !== 'string') throw new ApiError(200, 'bad_response')
    const chunkSize = positiveInt(data.chunkSize)
    const chunks = positiveInt(data.chunks)
    if (chunkSize === null || chunks === null) throw new ApiError(200, 'bad_response')
    return { uploadId: data.uploadId, jobId: data.jobId, chunkSize, chunks }
  },

  async uploadState(uploadId: string): Promise<UploadState> {
    const data = await request('GET', upload(uploadId))
    if (!isRecord(data) || !Array.isArray(data.received)) throw new ApiError(200, 'bad_response')
    return {
      received: data.received.filter((n): n is number => typeof n === 'number' && Number.isInteger(n)),
      chunks: typeof data.chunks === 'number' ? data.chunks : 0,
      chunkSize: typeof data.chunkSize === 'number' ? data.chunkSize : 0,
      size: typeof data.size === 'number' ? data.size : 0,
      status: typeof data.status === 'string' ? data.status : '',
    }
  },

  async completeUpload(uploadId: string): Promise<{ sha256: string }> {
    const data = await request('POST', `${upload(uploadId)}/complete`, {}, COMPLETE_TIMEOUT_MS)
    return { sha256: isRecord(data) && typeof data.sha256 === 'string' ? data.sha256 : '' }
  },

  /**
   * POST /api/admin/uploads/:id/cancel: the server deletes what was sent of an unfinished upload,
   * rejects its job and frees the slug and the upload slot. A 404 means the upload is gone, or the
   * server has no cancel route yet; the second shows as an upload that still answers 'uploading',
   * reported as `cancel_unsupported` so nobody believes it was cancelled.
   */
  async cancelUpload(uploadId: string): Promise<void> {
    try {
      await request('POST', `${upload(uploadId)}/cancel`, {})
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 404)) throw err
      const state = await adminApi.uploadState(uploadId).catch(() => null)
      if (state?.status === 'uploading') throw new ApiError(404, 'cancel_unsupported')
      throw err
    }
  },

  async jobs(): Promise<Job[]> {
    const data = await request('GET', '/api/admin/jobs')
    if (!isRecord(data) || !Array.isArray(data.jobs)) throw new ApiError(200, 'bad_response')
    return data.jobs.map(toJob).filter((j): j is Job => j !== null)
  },

  async job(id: string): Promise<Job> {
    const found = toJob(await request('GET', job(id)))
    if (!found) throw new ApiError(200, 'bad_response')
    return found
  },

  /** A replacement job's re-timing (new-video seconds; moments keyed by the lesson file's seconds). */
  async saveReplaceExtras(id: string, extras: ReplaceExtras): Promise<void> {
    await request('PUT', `${job(id)}/extras`, extras)
  },

  /** outputs/retime.json of a replacement job, or null while the worker hasn't written it. */
  async retime(id: string): Promise<RetimeJson | null> {
    let data: unknown
    try {
      data = await request('GET', `${job(id)}/retime`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null
      throw err
    }
    const retime = normalizeRetime(data)
    if (!retime) throw new ApiError(200, 'bad_response')
    return retime
  },

  async saveAnswers(id: string, pairs: Pair[]): Promise<void> {
    await request('PUT', `${job(id)}/answers`, { pairs })
  },

  async saveExtras(id: string, extras: Extras): Promise<void> {
    await request('PUT', `${job(id)}/extras`, extras)
  },

  async approve(id: string, note: string): Promise<void> {
    await request('POST', `${job(id)}/approve`, note.trim() ? { note: note.trim() } : {})
  },

  async reject(id: string, note: string): Promise<void> {
    await request('POST', `${job(id)}/reject`, note.trim() ? { note: note.trim() } : {})
  },

  /** The captions file as text (for the transcript). */
  async captions(id: string, signal?: AbortSignal): Promise<string> {
    let res: Response
    try {
      res = await fetch(adminUrl(`${job(id)}/captions`), { credentials: ADMIN_CREDENTIALS, cache: 'no-store', signal })
    } catch {
      throw new ApiError(0, 'network')
    }
    if (!res.ok) throw new ApiError(res.status, `http_${res.status}`)
    return res.text()
  },
}

/**
 * URL of a job's preview video, captions or poster on the API host (absolute when API_ORIGIN is
 * set). From the site these are same-site requests, so the SameSite=Lax session cookie goes along.
 */
export function jobMediaUrl(id: string, name: 'preview' | 'captions' | 'poster'): string {
  return adminUrl(`${job(id)}/${name}`)
}

/**
 * The `crossOrigin` of a <video> that plays a job's preview with its captions <track>. A browser
 * loads a <track> from another origin only when its <video> is crossorigin (the <track> has no
 * attribute of its own), so with API_ORIGIN set the preview and its captions are CORS requests
 * with the cookie (the API host answers /api/admin/* with CORS for the site). Same-origin: none.
 */
export const MEDIA_CROSS_ORIGIN: 'use-credentials' | undefined = API_ORIGIN ? 'use-credentials' : undefined

/**
 * PUT one chunk as application/octet-stream, with upload progress (XMLHttpRequest: fetch has
 * none). The Blob is streamed from disk, never read into memory.
 */
export function putChunk(uploadId: string, n: number, body: Blob, onBytes: (loaded: number) => void, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError())
    const xhr = new XMLHttpRequest()
    const onAbort = () => xhr.abort()
    const done = (fn: () => void) => {
      signal.removeEventListener('abort', onAbort)
      fn()
    }
    xhr.open('PUT', adminUrl(`${upload(uploadId)}/chunks/${n}`))
    // the session cookie goes along to API_ORIGIN too (a CORS preflight asks first: PUT, octet-stream)
    xhr.withCredentials = ADMIN_CREDENTIALS === 'include'
    xhr.setRequestHeader('Content-Type', 'application/octet-stream')
    xhr.setRequestHeader('Accept', 'application/json')
    xhr.timeout = CHUNK_TIMEOUT_MS
    xhr.upload.onprogress = (e) => onBytes(e.loaded)
    xhr.onload = () =>
      done(() => {
        if (xhr.status >= 200 && xhr.status < 300) return resolve()
        let code = `http_${xhr.status}`
        try {
          const data = JSON.parse(xhr.responseText) as unknown
          if (isRecord(data) && typeof data.error === 'string') code = data.error
        } catch {
          // not JSON (a proxy's error page): keep http_<status>
        }
        reject(new ApiError(xhr.status, code))
      })
    xhr.onerror = () => done(() => reject(new ApiError(0, 'network')))
    xhr.ontimeout = () => done(() => reject(new ApiError(0, 'timeout')))
    xhr.onabort = () => done(() => reject(abortError()))
    signal.addEventListener('abort', onAbort, { once: true })
    xhr.send(body)
  })
}

/** Plain words for an error code from the admin routes (the code itself is shown too). */
export function errorText(err: unknown): string {
  if (!(err instanceof ApiError)) return err instanceof Error ? err.message : 'Something went wrong.'
  const known: Record<string, string> = {
    network: "Can't reach the server. Check the connection.",
    timeout: 'The server took too long to answer.',
    bad_response: 'The server sent something unexpected.',
    unauthenticated: 'You are signed out. Sign in again.',
    forbidden: 'This account is not allowed to do that.',
    not_found: 'Not found (it may have been removed).',
    rate_limited: 'Too many tries. Wait a few minutes.',
    payload_too_large: 'That is bigger than the server accepts.',
    unsupported_media_type: 'The server refused the file type.',
    cross_site_request: 'The server blocked this request as cross-site. Open the dashboard from the site itself.',
    insufficient_storage: 'The server is low on disk space.',
    invalid_unit: "The server doesn't accept that unit.",
    invalid_slug: "The server doesn't accept that slug.",
    invalid_title: 'The title is missing or too long.',
    invalid_summary: 'The summary is too long or has characters the server refuses.',
    invalid_filename: "The server doesn't accept that file name.",
    invalid_extension: 'Only .mov, .mp4 and .m4v files can be uploaded.',
    invalid_size: 'The file is empty or bigger than the server accepts.',
    invalid_file: "That file doesn't look like a video (its first bytes have no ftyp box).",
    invalid_chunk: 'The server refused a chunk number.',
    invalid_chunk_size: 'A chunk arrived with the wrong size.',
    job_exists: 'A job for this slug is already open. Open it from Jobs to continue or cancel its upload, or reject it once it has been processed.',
    too_many_uploads:
      'Two unfinished uploads are already open (an upload stays open until it is finished or cancelled). Continue or cancel one from its job page first.',
    upload_closed: 'This upload is closed (finished, or removed by the server).',
    upload_busy: 'The server is still writing a chunk or checking this upload. Try again in a minute.',
    cancel_unsupported:
      "This server can't cancel an unfinished upload yet, so its slug and one of the two upload slots stay held until the server removes it, 48 hours after its last chunk.",
    incomplete: 'The server is still missing some chunks.',
    size_mismatch: "The file on the server isn't the declared size.",
    invalid_state: 'The job has moved on since this page loaded. It has been refreshed.',
    invalid_answers: 'The server refused the examples.',
    invalid_extras: 'The server refused the chapters or callouts.',
    invalid_note: 'The note is too long.',
    stale_base: `This lesson's video was replaced after this dashboard was built, so it doesn't know the current video. ${STALE_BUILD_HINT} Then start again.`,
    retime_incomplete:
      'Some moments still need a time in the new video (or to be marked as not in it), a time is past the end of the new video, or the chapters no longer match the notes. Finish the re-timing first.',
    already_live:
      "This replacement's commit is already on GitHub main, so it can't be rejected. Publish the site as its log says, or roll it back (docs/REUPLOAD.md).",
    invalid_replaces: 'The server refused the replacement details.',
  }
  const byStatus: Record<number, string> = {
    409: 'That clashes with the current state (another upload or a status change).',
    413: known.payload_too_large,
    429: 'Too many at once. Wait for an upload to finish.',
    507: known.insufficient_storage,
  }
  const words = known[err.code] ?? byStatus[err.status] ?? (err.status >= 500 ? 'The server had a problem.' : 'The server refused that.')
  return err.status > 0 ? `${words} (${err.code}, HTTP ${err.status})` : words
}
