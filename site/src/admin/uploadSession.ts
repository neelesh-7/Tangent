/**
 * The upload running (or paused) in this browser, kept outside React so it carries on while the
 * dashboard shows another page: the header strip shows its progress, the job page can add board
 * examples meanwhile, and leaving New lesson no longer stops it. One upload at a time per tab;
 * the server allows two at once in all.
 *
 * NewLesson starts one; NewLesson or the job's own page continues one (the job page can also
 * pick up an upload started in another browser, or one this browser forgot, from the ids in
 * GET /api/admin/jobs/:id). Either page can cancel one, which frees its slug and upload slot on
 * the server. Everything I/O comes in through `UploadSessionDeps`, so the logic is unit-tested
 * without a server or a DOM (uploadSession.test.ts).
 */
import { ApiError } from '../lib/api'
import { errorText } from './adminApi'
import { countOf } from './jobs'
import type { JobUpload, NewUpload, NewUploadInput, UploadState } from './types'
import {
  ChunkUploadError,
  chunkCount,
  isAbort,
  missingChunks,
  uploadMissingChunks,
  type ChunkSource,
  type PendingUpload,
  type UploadProgress,
} from './upload'

/** A file picked in this tab: a File, or anything with the same parts in tests. */
export interface LocalFile extends ChunkSource {
  readonly name: string
  readonly lastModified: number
}

export type UploadPhase =
  /** nothing running; `pending` may still hold an unfinished upload (from storage, or forgotten file) */
  | { kind: 'idle' }
  /** POST /api/admin/uploads in flight */
  | { kind: 'starting' }
  | { kind: 'uploading' }
  /** stopped: by Pause (message null) or by an error the user has to act on */
  | { kind: 'paused'; message: string | null }
  /** all chunks sent; the server is hashing the file */
  | { kind: 'finishing' }
  /** finished and queued; shown until dismissed or a sign-out (`replaceLessonId` when it replaces a live lesson's video) */
  | { kind: 'done'; jobId: string; title: string; replaceLessonId?: string }
  /**
   * finished and queued, but its final check was running when the account signed out: only a note
   * that it is under Jobs, without its title or job, since someone else may have signed in since.
   * Shown until dismissed or the next sign-out.
   */
  | { kind: 'queuedAfterSignOut' }

export interface UploadSnapshot {
  readonly pending: PendingUpload | null
  readonly phase: UploadPhase
  readonly progress: UploadProgress | null
  readonly eta: string | null
  /** the file picked for `pending` in this tab (a reload loses it) */
  readonly file: LocalFile | null
}

export interface UploadSessionDeps {
  createUpload(input: NewUploadInput): Promise<NewUpload>
  uploadState(uploadId: string): Promise<UploadState>
  completeUpload(uploadId: string): Promise<unknown>
  /** Asks the server to drop an unfinished upload (adminApi.cancelUpload). */
  cancelUpload(uploadId: string): Promise<void>
  putChunk(uploadId: string, n: number, body: Blob, onBytes: (loaded: number) => void, signal: AbortSignal): Promise<void>
  sleep(ms: number, signal: AbortSignal): Promise<void>
  /** the saved unfinished upload (localStorage), or null */
  loadPending(): PendingUpload | null
  savePending(p: PendingUpload | null): void
  /** a monotonic clock in ms, for the time-left estimate */
  now(): number
}

export interface UploadSession {
  getSnapshot(): UploadSnapshot
  subscribe(listener: () => void): () => void
  /** Called when a chunk or state call answers 401 (the session ended). */
  onAuthLost(listener: () => void): () => void
  /** Creates the upload and its job, then sends the file. Rejects (phase back to idle) when the server refuses to create it. */
  start(input: NewUploadInput, file: LocalFile): Promise<void>
  /** Continues the saved upload with `file` (or the file already picked). False when busy or there is nothing to continue. */
  resume(file?: LocalFile): boolean
  /** Makes `p` the upload of this tab and sends what the server is missing. False while another upload runs. */
  continueUpload(p: PendingUpload, file: LocalFile): boolean
  /** Stops sending. While the upload is still being created, it is saved once created and nothing is sent (paused). */
  pause(): void
  /**
   * Asks the server about the upload saved from before a reload, without its file (the dashboard
   * calls it when it opens). One the server finished, or no longer has open, is forgotten instead of
   * showing as unfinished; one with every chunk up gets its final check (the server joins a check
   * still running). No answer, or any other, leaves it as it was.
   */
  checkSaved(): Promise<void>
  /**
   * Cancels an unfinished upload on the server (it deletes what was sent and frees the slug and
   * the upload slot), first stopping this tab's run when it is that upload. This tab forgets the
   * upload once the server agreed, or once the server no longer has it open. Any other error is
   * thrown and nothing is forgotten.
   */
  cancel(uploadId: string): Promise<void>
  /** Stops and forgets the upload in this browser only (the server keeps it until it expires). */
  forget(): void
  /** Clears the "Uploaded" state, or the note left by one that finished after a sign-out. */
  dismissDone(): void
  /**
   * The account signed out (in this tab, or in another tab of the site). The "Uploaded" state goes,
   * since someone else may sign in next in this tab; one that a call made before brings back later
   * (the final check of an upload, which nothing can stop) shows only the "queuedAfterSignOut"
   * note, so nobody is left wondering where the upload went. An unfinished upload stays, to
   * continue once signed in again; pausing a running one is the caller's part (readyToSignOut asks
   * first).
   */
  signedOut(): void
  /**
   * The job was rejected on the server (the recording is gone): forgets this tab's saved upload for it
   * and clears an "Uploaded" state that still names it.
   */
  jobClosed(jobId: string): void
}

export const isBusyPhase = (phase: UploadPhase): boolean => phase.kind === 'starting' || phase.kind === 'uploading' || phase.kind === 'finishing'

/** Statuses after which the slug is free again (the server's findActiveJobBySlug skips these). */
const CLOSED_JOB_STATUSES = ['failed', 'rejected', 'published']
export const holdsSlug = (status: string): boolean => !CLOSED_JOB_STATUSES.includes(status)

/** Builds the saved-upload record for a job's unfinished upload (from GET /api/admin/jobs/:id) and the file picked for it. */
export function pendingFromJob(
  job: { id: string; title: string; createdAt: number | null; replaces?: { lessonId: string } | null },
  upload: JobUpload,
  file: LocalFile,
): PendingUpload | null {
  if (!upload.id || !(upload.size > 0) || !(upload.chunkSize > 0) || chunkCount(upload.size, upload.chunkSize) !== upload.chunks) return null
  const p: PendingUpload = {
    uploadId: upload.id,
    jobId: job.id,
    // the local name: the server's copy is cleaned display text and may differ slightly
    filename: file.name,
    size: upload.size,
    lastModified: file.lastModified > 0 ? file.lastModified : 0,
    chunkSize: upload.chunkSize,
    chunks: upload.chunks,
    title: job.title,
    startedAt: job.createdAt ?? 0,
  }
  if (job.replaces?.lessonId) p.replaceLessonId = job.replaces.lessonId
  return p
}

/** The "done" phase for an upload (it names the lesson whose video it replaces, if any). */
const donePhase = (p: PendingUpload): UploadPhase =>
  p.replaceLessonId ? { kind: 'done', jobId: p.jobId, title: p.title, replaceLessonId: p.replaceLessonId } : { kind: 'done', jobId: p.jobId, title: p.title }

// control characters, and the invisible ones the server strips (uploads.ts cleanText)
// oxlint-disable-next-line no-control-regex
const HIDDEN_CHARS_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g

/** A file name compared the way the server stores it: no control or invisible characters, spaces collapsed, case ignored. */
export function comparableName(name: string): string {
  return name.replace(HIDDEN_CHARS_RE, '').replace(/\s+/g, ' ').trim().toLowerCase()
}

/** Can `file` be the recording behind this job's upload? 'size' when only the name differs. */
export function matchJobUpload(upload: { filename: string; size: number }, file: { name: string; size: number }): 'yes' | 'size' | 'no' {
  if (file.size !== upload.size) return 'no'
  return comparableName(file.name) === comparableName(upload.filename) ? 'yes' : 'size'
}

/** A chunk still being written, or the final check running, makes the server answer upload_busy for a moment. */
export const CANCEL_BUSY_RETRIES = 3
export const CANCEL_BUSY_WAIT_MS = 1500

/** The server has nothing open to cancel: the upload is gone, finished or expired. */
const nothingToCancel = (err: unknown): boolean =>
  err instanceof ApiError && ((err.status === 404 && err.code === 'not_found') || (err.status === 409 && err.code === 'upload_closed'))

const MESSAGES = {
  gone: 'The server no longer has this upload (it removes unfinished uploads 48 hours after their last chunk). Discard it and start again.',
  closed: 'The server closed this upload (its job was rejected or cancelled, or it expired), so it cannot continue. Discard it here and start again.',
  signedOut: 'You were signed out, so the upload paused. Sign in again, then continue it.',
} as const

function etaText(seconds: number): string {
  return seconds < 90 ? 'about a minute left' : `about ${Math.round(seconds / 60)} min left`
}

export function createUploadSession(deps: UploadSessionDeps): UploadSession {
  let snap: UploadSnapshot = { pending: deps.loadPending(), phase: { kind: 'idle' }, progress: null, eta: null, file: null }
  const listeners = new Set<() => void>()
  const authListeners = new Set<() => void>()
  let controller: AbortController | null = null
  /** bumped whenever a run starts or the upload is forgotten; an older run then drops its results */
  let runId = 0
  let rate: { t: number; bytes: number } | null = null
  /** Pause (or a sign-out) came while POST /api/admin/uploads was in flight, before there was a run to abort */
  let pauseOnCreate = false
  let checking = false
  /** bumped by signedOut(): a call made before then shows only the neutral note when it answers */
  let signOuts = 0

  const set = (patch: Partial<UploadSnapshot>) => {
    snap = { ...snap, ...patch }
    for (const l of [...listeners]) l()
  }

  const setPending = (p: PendingUpload | null, file: LocalFile | null) => {
    deps.savePending(p)
    set({ pending: p, file, progress: null, eta: null })
  }

  /**
   * `p` is on the server and queued: nothing left to continue. Shown as "Uploaded", or only as the
   * neutral note when the account signed out since the call that learned it was made (`since`, from
   * signOuts): the job is in the Jobs list either way.
   */
  const finished = (p: PendingUpload, since: number) => {
    setPending(null, null)
    set({ phase: since === signOuts ? donePhase(p) : { kind: 'queuedAfterSignOut' } })
  }

  const busy = () => isBusyPhase(snap.phase)

  const onProgress = (my: number, p: UploadProgress) => {
    if (my !== runId) return
    const now = deps.now()
    if (!rate || p.waitingMs) {
      rate = { t: now, bytes: p.done }
      set({ progress: p, eta: null })
      return
    }
    const seconds = (now - rate.t) / 1000
    const sent = p.done - rate.bytes
    set({ progress: p, eta: seconds > 5 && sent > 0 ? etaText(((p.total - p.done) / sent) * seconds) : snap.eta })
  }

  /** Sends whatever the server is missing for `p`, then asks it to check the whole file. */
  const run = async (p: PendingUpload, file: LocalFile, known?: readonly number[]): Promise<void> => {
    const my = ++runId
    const since = signOuts
    const ac = new AbortController()
    controller = ac
    rate = null
    set({ phase: { kind: 'uploading' }, eta: null })
    const stale = () => my !== runId
    try {
      let received = known
      if (!received) {
        const state = await deps.uploadState(p.uploadId)
        if (stale()) return
        if (state.status !== 'uploading' && state.status !== '') {
          const complete = state.status === 'complete' || state.status === 'downloaded'
          if (complete && missingChunks(p.chunks, state.received).length === 0) {
            // already complete (a "complete" whose answer got lost): nothing left to send
            finished(p, since)
            return
          }
          const closed = state.status === 'deleted' || state.status === 'expired'
          set({
            phase: {
              kind: 'paused',
              message: closed ? MESSAGES.closed : `The server won't take more of this upload (status: ${state.status}). Discard it and start again.`,
            },
          })
          return
        }
        received = state.received
      }
      set({ progress: null })
      await uploadMissingChunks(
        file,
        { size: p.size, chunkSize: p.chunkSize, chunks: p.chunks, received },
        {
          put: (n, body, onBytes, signal) => deps.putChunk(p.uploadId, n, body, onBytes, signal),
          sleep: deps.sleep,
          onProgress: (progress) => onProgress(my, progress),
          signal: ac.signal,
        },
      )
      if (stale()) return
      set({ phase: { kind: 'finishing' } })
      // Pause (a sign-out) can't stop this call, which takes no signal: it may still finish after one
      await deps.completeUpload(p.uploadId)
      if (stale()) return
      finished(p, since)
    } catch (err) {
      if (stale()) return
      if (isAbort(err)) {
        set({ phase: { kind: 'paused', message: null } })
        return
      }
      const cause = err instanceof ChunkUploadError ? err.reason : err
      if (cause instanceof ApiError && cause.status === 401) {
        set({ phase: { kind: 'paused', message: MESSAGES.signedOut } })
        for (const l of [...authListeners]) l()
        return
      }
      if (cause instanceof ApiError && cause.status === 404) {
        set({ phase: { kind: 'paused', message: MESSAGES.gone } })
        return
      }
      const where = err instanceof ChunkUploadError ? `Chunk ${err.chunk + 1} of ${p.chunks} failed after ${countOf(err.tries, 'try', 'tries')}. ` : ''
      set({ phase: { kind: 'paused', message: where + errorText(cause) } })
    } finally {
      if (controller === ac) controller = null
    }
  }

  function forget(): void {
    runId++
    controller?.abort()
    controller = null
    setPending(null, null)
    set({ phase: { kind: 'idle' } })
  }

  function dismissDone(): void {
    if (snap.phase.kind === 'done' || snap.phase.kind === 'queuedAfterSignOut') set({ phase: { kind: 'idle' } })
  }

  return {
    getSnapshot: () => snap,

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    onAuthLost(listener) {
      authListeners.add(listener)
      return () => authListeners.delete(listener)
    },

    async start(input, file) {
      if (busy()) throw new Error('An upload is already running in this tab. Wait for it to finish or pause it.')
      pauseOnCreate = false
      set({ phase: { kind: 'starting' } })
      let created: NewUpload
      try {
        created = await deps.createUpload(input)
      } catch (err) {
        set({ phase: { kind: 'idle' } })
        throw err
      }
      const p: PendingUpload = {
        uploadId: created.uploadId,
        jobId: created.jobId,
        filename: file.name,
        size: file.size,
        lastModified: file.lastModified,
        chunkSize: created.chunkSize,
        chunks: created.chunks,
        title: input.title,
        startedAt: Date.now(),
      }
      if (input.replaces) p.replaceLessonId = input.replaces.lessonId
      setPending(p, file)
      if (pauseOnCreate) {
        // paused (or signed out) while it was being created: keep it to continue later, send nothing
        pauseOnCreate = false
        set({ phase: { kind: 'paused', message: null } })
        return
      }
      await run(p, file, [])
    },

    resume(file) {
      const p = snap.pending
      const f = file ?? snap.file
      if (busy() || !p || !f) return false
      if (f !== snap.file) set({ file: f })
      void run(p, f)
      return true
    },

    continueUpload(p, file) {
      if (busy()) return false
      runId++
      setPending(p, file)
      void run(p, file)
      return true
    },

    pause() {
      // no run to abort yet while starting: start() honours it once the upload exists
      if (snap.phase.kind === 'starting') pauseOnCreate = true
      controller?.abort()
    },

    async checkSaved() {
      const p = snap.pending
      if (checking || !p || snap.phase.kind !== 'idle') return
      checking = true
      const my = runId
      const since = signOuts
      // the admin may have continued, discarded or replaced it meanwhile: then this answer is old
      const untouched = () => my === runId && snap.pending === p && snap.phase.kind === 'idle'
      try {
        let state: UploadState
        try {
          state = await deps.uploadState(p.uploadId)
        } catch (err) {
          if (untouched() && err instanceof ApiError && err.status === 404 && err.code === 'not_found') setPending(null, null)
          return
        }
        if (!untouched()) return
        const allUp = missingChunks(p.chunks, state.received).length === 0
        if (state.status === 'complete' && allUp) {
          // the tab was reloaded during the final check, which went through: it is queued
          finished(p, since)
        } else if (state.status === 'downloaded' || state.status === 'deleted' || state.status === 'expired') {
          // the worker has it, or the server closed it: nothing left to continue (Discard would only forget it)
          setPending(null, null)
        } else if ((state.status === 'uploading' || state.status === '') && allUp) {
          // every chunk is up, so no file is needed: ask for the final check again (it joins one still running)
          const mine = ++runId
          set({ phase: { kind: 'finishing' } })
          try {
            await deps.completeUpload(p.uploadId)
          } catch {
            // left as it was: continuing it with the file runs the check again and says what went wrong
            if (mine === runId) set({ phase: { kind: 'idle' } })
            return
          }
          if (mine !== runId) return
          finished(p, since)
        }
      } finally {
        checking = false
      }
    },

    async cancel(uploadId) {
      // stop sending first, so no chunk of ours is being written while the server drops the file
      if (snap.pending?.uploadId === uploadId) controller?.abort()
      for (let attempt = 0; ; attempt++) {
        try {
          await deps.cancelUpload(uploadId)
          break
        } catch (err) {
          if (nothingToCancel(err)) break
          if (attempt < CANCEL_BUSY_RETRIES && err instanceof ApiError && err.code === 'upload_busy') {
            await deps.sleep(CANCEL_BUSY_WAIT_MS, new AbortController().signal)
            continue
          }
          throw err
        }
      }
      if (snap.pending?.uploadId === uploadId) forget()
    },

    forget,

    dismissDone,

    signedOut() {
      signOuts++
      dismissDone()
    },

    jobClosed(jobId) {
      if (snap.pending?.jobId === jobId) forget()
      else if (snap.phase.kind === 'done' && snap.phase.jobId === jobId) set({ phase: { kind: 'idle' } })
    },
  }
}
