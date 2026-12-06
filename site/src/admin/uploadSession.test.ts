import { describe, expect, it } from 'vitest'
import { ApiError } from '../lib/api'
import type { JobUpload } from './types'
import { abortError, type PendingUpload } from './upload'
import {
  CANCEL_BUSY_RETRIES,
  CANCEL_BUSY_WAIT_MS,
  comparableName,
  createUploadSession,
  holdsSlug,
  matchJobUpload,
  pendingFromJob,
  type LocalFile,
  type UploadSessionDeps,
} from './uploadSession'

const LAST_MODIFIED = 1_700_000_000_000

function localFile(size: number, name = 'IMG_7685.MOV', lastModified = LAST_MODIFIED): LocalFile {
  const blob = new Blob([new Uint8Array(size)])
  return { name, lastModified, size, slice: (start, end) => blob.slice(start, end) }
}

const input = { filename: 'IMG_7685.MOV', size: 10, unitId: 'mcv4u.u3', slug: 'quotient-rule', title: 'Quotient Rule', summary: 'S.' }

/** Lets every pending promise settle (the fakes answer on microtasks; no timers run). */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * A fake admin API with 4-byte chunks. Chunk PUTs can be held "in flight" (hold = true) until
 * released, so a test can act while one is on the wire, the way a 32 MiB chunk would be.
 */
function fakeServer(opts: { saved?: PendingUpload | null; uploads?: Record<string, { status: string; received: number[] }> } = {}) {
  const uploads = new Map(Object.entries(opts.uploads ?? {}).map(([id, u]) => [id, { status: u.status, received: new Set(u.received) }]))
  const calls: string[] = []
  const sleeps: number[] = []
  const cancelErrors: unknown[] = []
  const held: { n: number; release: () => void }[] = []
  const state = { hold: false, saved: opts.saved ?? null, putError: null as unknown }
  const deps: UploadSessionDeps = {
    async createUpload(i) {
      calls.push('create')
      uploads.set('u-1', { status: 'uploading', received: new Set() })
      return { uploadId: 'u-1', jobId: 'j-1', chunkSize: 4, chunks: Math.ceil(i.size / 4) }
    },
    async uploadState(id) {
      calls.push(`state ${id}`)
      const u = uploads.get(id)
      if (!u) throw new ApiError(404, 'not_found')
      return { received: [...u.received], chunks: 0, chunkSize: 0, size: 0, status: u.status }
    },
    async completeUpload(id) {
      calls.push(`complete ${id}`)
      const u = uploads.get(id)
      if (u) u.status = 'complete'
    },
    async cancelUpload(id) {
      calls.push(`cancel ${id}`)
      if (cancelErrors.length > 0) throw cancelErrors.shift()
      const u = uploads.get(id)
      if (u) u.status = 'expired'
    },
    putChunk(id, n, body, onBytes, signal) {
      calls.push(`put ${id} ${n}`)
      return new Promise((resolve, reject) => {
        if (signal.aborted) return reject(abortError())
        signal.addEventListener('abort', () => reject(abortError()), { once: true })
        if (state.putError) return reject(state.putError)
        const finish = () => {
          uploads.get(id)?.received.add(n)
          onBytes(body.size)
          resolve()
        }
        if (state.hold) held.push({ n, release: finish })
        else finish()
      })
    },
    async sleep(ms) {
      sleeps.push(ms)
    },
    loadPending: () => state.saved,
    savePending: (p) => {
      state.saved = p
    },
    now: () => 0,
  }
  const puts = () => calls.filter((c) => c.startsWith('put')).map((c) => Number(c.split(' ')[2]))
  return { deps, calls, sleeps, held, state, uploads, cancelErrors, puts }
}

const saved = (over: Partial<PendingUpload> = {}): PendingUpload => ({
  uploadId: 'u-1',
  jobId: 'j-1',
  filename: 'IMG_7685.MOV',
  size: 10,
  lastModified: LAST_MODIFIED,
  chunkSize: 4,
  chunks: 3,
  title: 'Quotient Rule',
  startedAt: 1,
  ...over,
})

describe('the upload belongs to the tab, not to a page', () => {
  it('keeps sending after every page showing it has gone (the header Jobs link no longer stops it)', async () => {
    const server = fakeServer()
    server.state.hold = true
    const session = createUploadSession(server.deps)
    // New lesson is open and following the upload...
    const unsubscribe = session.subscribe(() => {})
    void session.start(input, localFile(10))
    await settle()
    expect(server.held.map((h) => h.n)).toEqual([0])
    // ...then the admin clicks Jobs: the page unsubscribes, and nothing aborts the chunk on the wire
    unsubscribe()
    server.state.hold = false
    server.held.shift()?.release()
    await settle()
    expect(server.puts()).toEqual([0, 1, 2])
    expect(server.calls.at(-1)).toBe('complete u-1')
    expect(session.getSnapshot().phase).toEqual({ kind: 'done', jobId: 'j-1', title: 'Quotient Rule' })
    expect(session.getSnapshot().pending).toBeNull()
    expect(server.state.saved).toBeNull()
  })

  it('saves the ids while it runs, so a reload can pick it up', async () => {
    const server = fakeServer()
    server.state.hold = true
    const session = createUploadSession(server.deps)
    void session.start(input, localFile(10))
    await settle()
    expect(server.state.saved).toMatchObject({ uploadId: 'u-1', jobId: 'j-1', filename: 'IMG_7685.MOV', size: 10, chunks: 3, title: 'Quotient Rule' })
    expect(session.getSnapshot().phase.kind).toBe('uploading')
  })

  it('leaves nothing behind when the server refuses to start it', async () => {
    const server = fakeServer()
    server.deps.createUpload = async () => {
      throw new ApiError(409, 'job_exists')
    }
    const session = createUploadSession(server.deps)
    await expect(session.start(input, localFile(10))).rejects.toMatchObject({ code: 'job_exists' })
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'idle' } })
    expect(server.state.saved).toBeNull()
  })

  it('refuses a second upload while one runs', async () => {
    const server = fakeServer()
    server.state.hold = true
    const session = createUploadSession(server.deps)
    void session.start(input, localFile(10))
    await settle()
    await expect(session.start(input, localFile(10))).rejects.toThrow(/already running/)
    expect(session.continueUpload(saved({ uploadId: 'u-2', jobId: 'j-2' }), localFile(10))).toBe(false)
  })
})

describe('pause, reload and continue', () => {
  it('pause keeps the upload; continuing sends only what the server is missing', async () => {
    const server = fakeServer()
    server.state.hold = true
    const session = createUploadSession(server.deps)
    void session.start(input, localFile(10))
    await settle()
    server.held.shift()?.release()
    await settle()
    // chunk 1 is on the wire when Pause is pressed
    session.pause()
    await settle()
    expect(session.getSnapshot().phase).toEqual({ kind: 'paused', message: null })
    expect(server.state.saved?.uploadId).toBe('u-1')
    server.state.hold = false
    expect(session.resume()).toBe(true)
    await settle()
    expect(server.puts()).toEqual([0, 1, 1, 2])
    expect(session.getSnapshot().phase.kind).toBe('done')
  })

  it('after a reload, the saved upload waits for the same file, then sends the missing chunks', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0, 2] } } })
    const session = createUploadSession(server.deps)
    expect(session.getSnapshot()).toMatchObject({ pending: { uploadId: 'u-1' }, phase: { kind: 'idle' }, file: null })
    expect(session.resume()).toBe(false) // no file picked yet
    expect(session.resume(localFile(10))).toBe(true)
    await settle()
    expect(server.puts()).toEqual([1])
    expect(session.getSnapshot().phase.kind).toBe('done')
  })

  it('finishes without sending when a lost "complete" answer had already gone through', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'complete', received: [0, 1, 2] } } })
    const session = createUploadSession(server.deps)
    session.resume(localFile(10))
    await settle()
    expect(server.puts()).toEqual([])
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'done', jobId: 'j-1' } })
  })

  it('does not take a closed upload (its job rejected, so the file was deleted) for a finished one', async () => {
    for (const status of ['deleted', 'expired']) {
      const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status, received: [0, 1, 2] } } })
      const session = createUploadSession(server.deps)
      session.resume(localFile(10))
      await settle()
      expect(server.puts()).toEqual([])
      const { phase, pending } = session.getSnapshot()
      expect(phase.kind === 'paused' && phase.message, status).toMatch(/closed this upload/)
      expect(pending?.uploadId).toBe('u-1')
    }
  })

  it('forgets the saved upload, or clears the "Uploaded" state, of a job rejected on the server', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0] } } })
    const session = createUploadSession(server.deps)
    session.jobClosed('another-job')
    expect(session.getSnapshot().pending?.uploadId).toBe('u-1')
    session.jobClosed('j-1')
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'idle' } })
    expect(server.state.saved).toBeNull()

    const done = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'complete', received: [0, 1, 2] } } })
    const s2 = createUploadSession(done.deps)
    s2.resume(localFile(10))
    await settle()
    expect(s2.getSnapshot().phase).toMatchObject({ kind: 'done', jobId: 'j-1' })
    s2.jobClosed('another-job')
    expect(s2.getSnapshot().phase.kind).toBe('done')
    s2.jobClosed('j-1')
    expect(s2.getSnapshot().phase.kind).toBe('idle')
  })

  it('says so when the server no longer has the upload', async () => {
    const server = fakeServer({ saved: saved() })
    const session = createUploadSession(server.deps)
    session.resume(localFile(10))
    await settle()
    const { phase, pending } = session.getSnapshot()
    expect(phase.kind === 'paused' && phase.message).toMatch(/no longer has this upload/)
    expect(pending?.uploadId).toBe('u-1')
  })

  it('says how many tries a failed chunk had, "1 try" when a retry could not help', async () => {
    // a 400 is not retried: one try
    const refused = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [] } } })
    refused.state.putError = new ApiError(400, 'invalid_chunk_size')
    const s1 = createUploadSession(refused.deps)
    s1.resume(localFile(10))
    await settle()
    const p1 = s1.getSnapshot().phase
    expect(p1.kind === 'paused' && p1.message).toMatch(/^Chunk 1 of 3 failed after 1 try\. /)

    // a 503 is retried until the last of its tries
    const busy = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [] } } })
    busy.state.putError = new ApiError(503, 'unavailable')
    const s2 = createUploadSession(busy.deps)
    s2.resume(localFile(10))
    await settle()
    const p2 = s2.getSnapshot().phase
    expect(p2.kind === 'paused' && p2.message).toMatch(/^Chunk 1 of 3 failed after 4 tries\. /)
  })

  it('pauses with a sign-in message and tells the app when the session ends', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [] } } })
    server.state.putError = new ApiError(401, 'unauthenticated')
    const session = createUploadSession(server.deps)
    let signedOut = 0
    session.onAuthLost(() => signedOut++)
    session.resume(localFile(10))
    await settle()
    const { phase } = session.getSnapshot()
    expect(phase.kind === 'paused' && phase.message).toMatch(/signed out/)
    expect(signedOut).toBe(1)
  })

  it("continues, from a job's page, an upload this browser doesn't hold", async () => {
    const server = fakeServer({ uploads: { 'u-9': { status: 'uploading', received: [0] } } })
    const session = createUploadSession(server.deps)
    const upload: JobUpload = { id: 'u-9', filename: 'IMG_7685.MOV', ext: '.mov', size: 10, chunkSize: 4, chunks: 3, receivedCount: 1, sha256: null }
    const file = localFile(10)
    const p = pendingFromJob({ id: 'j-9', title: 'Chain Rule', createdAt: 5 }, upload, file)
    expect(p).not.toBeNull()
    expect(session.continueUpload(p!, file)).toBe(true)
    await settle()
    expect(server.puts()).toEqual([1, 2])
    expect(session.getSnapshot().phase).toEqual({ kind: 'done', jobId: 'j-9', title: 'Chain Rule' })
    expect(server.state.saved).toBeNull()
  })
})

describe('pause while the upload is being created', () => {
  it('saves the upload once the server made it, sends nothing, and shows it paused to continue later', async () => {
    const server = fakeServer()
    const create = server.deps.createUpload
    let answer = () => {}
    server.deps.createUpload = (i) => new Promise((resolve) => (answer = () => resolve(create(i))))
    const session = createUploadSession(server.deps)
    const file = localFile(10)
    const started = session.start(input, file)
    expect(session.getSnapshot().phase.kind).toBe('starting')
    // the admin signs out (readyToSignOut pauses) before POST /api/admin/uploads answers
    session.pause()
    answer()
    await started
    expect(server.puts()).toEqual([])
    expect(session.getSnapshot()).toMatchObject({ phase: { kind: 'paused', message: null }, pending: { uploadId: 'u-1', jobId: 'j-1' }, file })
    expect(server.state.saved?.uploadId).toBe('u-1')
    // continued later: everything goes up
    expect(session.resume()).toBe(true)
    await settle()
    expect(server.puts()).toEqual([0, 1, 2])
    expect(session.getSnapshot().phase.kind).toBe('done')
  })

  it('drops the request when the server refuses to create it, so the next upload runs', async () => {
    const server = fakeServer()
    const create = server.deps.createUpload
    let refuse = true
    server.deps.createUpload = async (i) => {
      if (refuse) {
        refuse = false
        throw new ApiError(409, 'job_exists')
      }
      return create(i)
    }
    const session = createUploadSession(server.deps)
    const first = session.start(input, localFile(10))
    session.pause()
    await expect(first).rejects.toMatchObject({ code: 'job_exists' })
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'idle' } })
    await session.start(input, localFile(10))
    expect(server.puts()).toEqual([0, 1, 2])
    expect(session.getSnapshot().phase.kind).toBe('done')
  })
})

describe('signing out', () => {
  it('clears the "Uploaded" state, so whoever signs in next in this tab never sees it', async () => {
    const server = fakeServer()
    const session = createUploadSession(server.deps)
    await session.start(input, localFile(10))
    expect(session.getSnapshot().phase).toMatchObject({ kind: 'done', jobId: 'j-1' })
    session.signedOut()
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'idle' } })
  })

  it('keeps a paused or unfinished upload, which continues once signed in again and then shows "Uploaded"', async () => {
    const server = fakeServer()
    server.state.hold = true
    const session = createUploadSession(server.deps)
    void session.start(input, localFile(10))
    await settle()
    // what the sign-out does while one runs (readyToSignOut, once the admin said yes)
    session.pause()
    session.signedOut()
    await settle()
    expect(session.getSnapshot()).toMatchObject({ phase: { kind: 'paused', message: null }, pending: { uploadId: 'u-1' } })
    expect(server.state.saved?.uploadId).toBe('u-1')
    // signed in again: Continue
    server.state.hold = false
    expect(session.resume()).toBe(true)
    await settle()
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'done', jobId: 'j-1' } })

    // one saved from before a reload stays too
    const reloaded = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0] } } })
    const s2 = createUploadSession(reloaded.deps)
    s2.signedOut()
    expect(s2.getSnapshot()).toMatchObject({ pending: { uploadId: 'u-1' }, phase: { kind: 'idle' } })
    expect(reloaded.state.saved?.uploadId).toBe('u-1')
  })

  it('shows only a note, not "Uploaded", when a final check running at the sign-out goes through afterwards', async () => {
    const server = fakeServer()
    const complete = server.deps.completeUpload
    let answer = () => {}
    server.deps.completeUpload = (id) => new Promise((resolve) => (answer = () => resolve(complete(id))))
    const session = createUploadSession(server.deps)
    const started = session.start(input, localFile(10))
    await settle()
    expect(session.getSnapshot().phase.kind).toBe('finishing')
    session.pause()
    session.signedOut()
    // pause can't stop the check: it is still running, and the upload still shows as being checked
    await settle()
    expect(session.getSnapshot()).toMatchObject({ pending: { uploadId: 'u-1' }, phase: { kind: 'finishing' } })
    answer()
    await started
    // queued on the server (the job is in the Jobs list), and nothing left to continue here; the
    // note names neither the lesson nor the job
    expect(server.calls.at(-1)).toBe('complete u-1')
    expect(session.getSnapshot()).toMatchObject({ pending: null })
    expect(session.getSnapshot().phase).toEqual({ kind: 'queuedAfterSignOut' })
    expect(server.state.saved).toBeNull()
    // Dismiss clears it
    session.dismissDone()
    expect(session.getSnapshot().phase).toEqual({ kind: 'idle' })
  })

  it('shows only a note when the check of a saved upload goes through after a sign-out', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0, 1, 2] } } })
    const complete = server.deps.completeUpload
    let answer = () => {}
    server.deps.completeUpload = (id) => new Promise((resolve) => (answer = () => resolve(complete(id))))
    const session = createUploadSession(server.deps)
    const checked = session.checkSaved()
    await settle()
    expect(session.getSnapshot().phase.kind).toBe('finishing')
    session.signedOut()
    answer()
    await checked
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'queuedAfterSignOut' } })
    expect(server.state.saved).toBeNull()
  })

  it('the next sign-out clears the note too, and a new upload starts from it', async () => {
    const server = fakeServer()
    const complete = server.deps.completeUpload
    let answer = () => {}
    server.deps.completeUpload = (id) => new Promise((resolve) => (answer = () => resolve(complete(id))))
    const session = createUploadSession(server.deps)
    const started = session.start(input, localFile(10))
    await settle()
    session.signedOut()
    answer()
    await started
    expect(session.getSnapshot().phase.kind).toBe('queuedAfterSignOut')
    session.signedOut()
    expect(session.getSnapshot().phase).toEqual({ kind: 'idle' })

    // left showing, the note doesn't stand in the way of the next upload, which shows "Uploaded" as usual
    const again = session.start(input, localFile(10))
    await settle()
    session.signedOut()
    answer()
    await again
    expect(session.getSnapshot().phase.kind).toBe('queuedAfterSignOut')
    server.deps.completeUpload = complete
    await session.start(input, localFile(10))
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'done', jobId: 'j-1', title: 'Quotient Rule' } })
  })
})

describe('the saved upload, checked when the dashboard opens', () => {
  it('clears one whose final check went through while the tab reloaded, and shows it queued', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'complete', received: [0, 1, 2] } } })
    const session = createUploadSession(server.deps)
    const checked = session.checkSaved()
    // nothing waits on the answer: the page shows the saved upload meanwhile
    expect(session.getSnapshot()).toMatchObject({ pending: { uploadId: 'u-1' }, phase: { kind: 'idle' } })
    await checked
    expect(server.calls).toEqual(['state u-1'])
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'done', jobId: 'j-1', title: 'Quotient Rule' } })
    expect(server.state.saved).toBeNull()
  })

  it('finishes one with every chunk up (the server was still checking it), without the file', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0, 1, 2] } } })
    const complete = server.deps.completeUpload
    let answer = () => {}
    server.deps.completeUpload = (id) => new Promise((resolve) => (answer = () => resolve(complete(id))))
    const session = createUploadSession(server.deps)
    const checked = session.checkSaved()
    await settle()
    expect(session.getSnapshot().phase.kind).toBe('finishing')
    answer()
    await checked
    expect(server.calls).toEqual(['state u-1', 'complete u-1'])
    expect(server.puts()).toEqual([])
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'done', jobId: 'j-1' } })
    expect(server.state.saved).toBeNull()
  })

  it('leaves it as it was when that final check fails', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0, 1, 2] } } })
    server.deps.completeUpload = async () => {
      throw new ApiError(409, 'size_mismatch')
    }
    const session = createUploadSession(server.deps)
    await session.checkSaved()
    expect(session.getSnapshot()).toMatchObject({ pending: { uploadId: 'u-1' }, phase: { kind: 'idle' } })
    expect(server.state.saved?.uploadId).toBe('u-1')
  })

  it('clears one the server no longer has, or no longer takes (the worker has it, or it was closed)', async () => {
    const cases = [{ uploads: {} }, ...['downloaded', 'deleted', 'expired'].map((status) => ({ uploads: { 'u-1': { status, received: [0, 1, 2] } } }))]
    for (const c of cases) {
      const server = fakeServer({ saved: saved(), ...c })
      const session = createUploadSession(server.deps)
      await session.checkSaved()
      expect(session.getSnapshot(), JSON.stringify(c)).toMatchObject({ pending: null, phase: { kind: 'idle' } })
      expect(server.state.saved).toBeNull()
      expect(server.calls).toEqual(['state u-1'])
    }
  })

  it('keeps one that still waits for chunks, and one it could not ask about', async () => {
    const unfinished = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0, 2] } } })
    const s1 = createUploadSession(unfinished.deps)
    await s1.checkSaved()
    expect(s1.getSnapshot()).toMatchObject({ pending: { uploadId: 'u-1' }, phase: { kind: 'idle' } })
    expect(unfinished.calls).toEqual(['state u-1'])

    for (const err of [new ApiError(0, 'network'), new ApiError(401, 'unauthenticated'), new ApiError(500, 'http_500')]) {
      const server = fakeServer({ saved: saved() })
      server.deps.uploadState = async () => {
        throw err
      }
      const session = createUploadSession(server.deps)
      let authLost = 0
      session.onAuthLost(() => authLost++)
      await session.checkSaved()
      expect(session.getSnapshot(), err.code).toMatchObject({ pending: { uploadId: 'u-1' }, phase: { kind: 'idle' } })
      expect(server.state.saved?.uploadId).toBe('u-1')
      // the page's own session check deals with a sign-out
      expect(authLost).toBe(0)
    }
  })

  it('drops a late answer when the upload was discarded meanwhile', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'complete', received: [0, 1, 2] } } })
    const state = server.deps.uploadState
    let answer = () => {}
    server.deps.uploadState = (id) => new Promise((resolve) => (answer = () => resolve(state(id))))
    const session = createUploadSession(server.deps)
    const checked = session.checkSaved()
    session.forget()
    answer()
    await checked
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'idle' } })
  })

  it('asks nothing when there is no saved upload, or one is running', async () => {
    const empty = fakeServer()
    await createUploadSession(empty.deps).checkSaved()
    expect(empty.calls).toEqual([])

    const server = fakeServer()
    server.state.hold = true
    const session = createUploadSession(server.deps)
    void session.start(input, localFile(10))
    await settle()
    await session.checkSaved()
    expect(server.calls).toEqual(['create', 'put u-1 0'])
  })
})

describe('cancel', () => {
  it('stops the chunk on the wire first, then has the server drop the upload, then forgets it', async () => {
    const server = fakeServer()
    server.state.hold = true
    const session = createUploadSession(server.deps)
    void session.start(input, localFile(10))
    await settle()
    await session.cancel('u-1')
    expect(server.calls).toEqual(['create', 'put u-1 0', 'cancel u-1'])
    expect(session.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'idle' }, file: null })
    expect(server.state.saved).toBeNull()
    // the aborted chunk's late answer changes nothing
    await settle()
    expect(session.getSnapshot().phase).toEqual({ kind: 'idle' })
  })

  it('waits and tries again while the server is still writing a chunk', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0] } } })
    server.cancelErrors.push(new ApiError(409, 'upload_busy'), new ApiError(409, 'upload_busy'))
    const session = createUploadSession(server.deps)
    await session.cancel('u-1')
    expect(server.calls.filter((c) => c === 'cancel u-1')).toHaveLength(3)
    expect(server.sleeps).toEqual([CANCEL_BUSY_WAIT_MS, CANCEL_BUSY_WAIT_MS])
    expect(session.getSnapshot().pending).toBeNull()
  })

  it(`gives up after ${CANCEL_BUSY_RETRIES} busy answers and keeps the upload`, async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0] } } })
    for (let i = 0; i <= CANCEL_BUSY_RETRIES; i++) server.cancelErrors.push(new ApiError(409, 'upload_busy'))
    const session = createUploadSession(server.deps)
    await expect(session.cancel('u-1')).rejects.toMatchObject({ code: 'upload_busy' })
    expect(session.getSnapshot().pending?.uploadId).toBe('u-1')
  })

  it('keeps the upload when the server refuses, so nobody thinks the slug is free', async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [0] } } })
    server.cancelErrors.push(new ApiError(404, 'cancel_unsupported'))
    const session = createUploadSession(server.deps)
    await expect(session.cancel('u-1')).rejects.toMatchObject({ code: 'cancel_unsupported' })
    expect(session.getSnapshot().pending?.uploadId).toBe('u-1')
    expect(server.state.saved?.uploadId).toBe('u-1')
  })

  it('forgets an upload the server no longer has open (gone, finished or expired)', async () => {
    for (const err of [new ApiError(404, 'not_found'), new ApiError(409, 'upload_closed')]) {
      const server = fakeServer({ saved: saved() })
      server.cancelErrors.push(err)
      const session = createUploadSession(server.deps)
      await session.cancel('u-1')
      expect(session.getSnapshot().pending).toBeNull()
      expect(server.state.saved).toBeNull()
    }
  })

  it("cancelling another job's upload leaves this tab's own alone", async () => {
    const server = fakeServer({ saved: saved(), uploads: { 'u-1': { status: 'uploading', received: [] }, 'u-2': { status: 'uploading', received: [] } } })
    const session = createUploadSession(server.deps)
    await session.cancel('u-2')
    expect(server.calls).toEqual(['cancel u-2'])
    expect(session.getSnapshot().pending?.uploadId).toBe('u-1')
  })
})

describe('matching a job upload to a picked file', () => {
  const upload: JobUpload = { id: 'u-1', filename: 'IMG_7685.MOV', ext: '.mov', size: 1_431_471_070, chunkSize: 32 * 1024 * 1024, chunks: 43, receivedCount: 5, sha256: null }

  it('compares names the way the server cleans them', () => {
    expect(comparableName(' IMG​_7685\u0000.MOV ')).toBe('img_7685.mov')
    expect(matchJobUpload(upload, { name: 'img_7685.mov', size: upload.size })).toBe('yes')
    expect(matchJobUpload(upload, { name: 'renamed.mov', size: upload.size })).toBe('size')
    expect(matchJobUpload(upload, { name: 'IMG_7685.MOV', size: upload.size - 1 })).toBe('no')
  })

  it("builds the saved record from the job, keeping the local file's name and date", () => {
    const file = localFile(0, 'IMG_7685.MOV')
    const p = pendingFromJob({ id: 'j-1', title: 'Quotient Rule', createdAt: null }, upload, { ...file, size: upload.size })
    expect(p).toEqual({
      uploadId: 'u-1',
      jobId: 'j-1',
      filename: 'IMG_7685.MOV',
      size: upload.size,
      lastModified: LAST_MODIFIED,
      chunkSize: upload.chunkSize,
      chunks: 43,
      title: 'Quotient Rule',
      startedAt: 0,
    })
    expect(pendingFromJob({ id: 'j-1', title: '', createdAt: null }, { ...upload, chunks: 44 }, file)).toBeNull()
    expect(pendingFromJob({ id: 'j-1', title: '', createdAt: null }, { ...upload, id: '' }, file)).toBeNull()
  })

  it('knows which statuses still hold the slug on the server', () => {
    expect(['uploading', 'queued', 'processing', 'ready_for_review', 'approved', 'publishing'].every(holdsSlug)).toBe(true)
    expect(['failed', 'rejected', 'published'].some(holdsSlug)).toBe(false)
  })
})
