import { describe, expect, it } from 'vitest'
import { ApiError } from '../lib/api'
import {
  ChunkUploadError,
  MAX_CHUNK_RETRIES,
  bytesDone,
  chunkCount,
  chunkRange,
  fileExtension,
  fileMatchesPending,
  isAllowedVideo,
  pendingFileMatch,
  isRetryable,
  missingChunks,
  parsePending,
  retryDelayMs,
  serializePending,
  uploadMissingChunks,
  type PendingUpload,
  type UploadDeps,
  type UploadProgress,
} from './upload'

const MiB = 1024 * 1024

describe('chunk math', () => {
  it('counts chunks: all exactly chunkSize except the last', () => {
    expect(chunkCount(0, 32 * MiB)).toBe(0)
    expect(chunkCount(1, 32 * MiB)).toBe(1)
    expect(chunkCount(32 * MiB, 32 * MiB)).toBe(1)
    expect(chunkCount(32 * MiB + 1, 32 * MiB)).toBe(2)
    // the largest known clip
    expect(chunkCount(1_431_471_070, 32 * MiB)).toBe(43)
  })

  it('gives each chunk its byte range', () => {
    const size = 1_431_471_070
    expect(chunkRange(0, size, 32 * MiB)).toEqual({ start: 0, end: 32 * MiB })
    expect(chunkRange(42, size, 32 * MiB)).toEqual({ start: 42 * 32 * MiB, end: size })
    expect(chunkRange(2, 10, 4)).toEqual({ start: 8, end: 10 })
  })

  it('lists the missing chunks and ignores junk in received', () => {
    expect(missingChunks(5, [])).toEqual([0, 1, 2, 3, 4])
    expect(missingChunks(5, [0, 2, 4])).toEqual([1, 3])
    expect(missingChunks(3, [0, 1, 2, 2, 7, -1, 1.5])).toEqual([])
  })

  it('counts the bytes the server holds', () => {
    expect(bytesDone([], 10, 4)).toBe(0)
    expect(bytesDone([0, 2], 10, 4)).toBe(6)
    expect(bytesDone([0, 1, 2, 2, 9], 10, 4)).toBe(10)
  })

  it('backs off 1 s, 2 s, 4 s and retries only what a retry can fix', () => {
    expect([1, 2, 3].map(retryDelayMs)).toEqual([1000, 2000, 4000])
    expect(retryDelayMs(20)).toBe(30_000)
    expect(isRetryable(new ApiError(0, 'network'))).toBe(true)
    expect(isRetryable(new ApiError(503, 'http_503'))).toBe(true)
    expect(isRetryable(new ApiError(429, 'rate_limited'))).toBe(true)
    expect(isRetryable(new ApiError(400, 'bad_chunk'))).toBe(false)
    expect(isRetryable(new ApiError(507, 'insufficient_storage'))).toBe(false)
    expect(isRetryable(new Error('x'))).toBe(false)
  })

  it('accepts .mov, .mp4 and .m4v only', () => {
    expect(fileExtension('IMG_7685.MOV')).toBe('.mov')
    expect(fileExtension('noext')).toBe('')
    expect(isAllowedVideo('a.mp4')).toBe(true)
    expect(isAllowedVideo('a.M4V')).toBe(true)
    expect(isAllowedVideo('a.avi')).toBe(false)
    expect(isAllowedVideo('a.mov.txt')).toBe(false)
  })
})

/** A fake server: put() fails according to `failures[n]` (a list of errors to throw first). */
function fakeDeps(failures: Record<number, unknown[]> = {}) {
  const puts: { n: number; size: number }[] = []
  const sleeps: number[] = []
  const progress: UploadProgress[] = []
  const ac = new AbortController()
  const deps: UploadDeps = {
    async put(n, body, onBytes) {
      puts.push({ n, size: body.size })
      const queue = failures[n]
      if (queue && queue.length > 0) throw queue.shift()
      onBytes(Math.floor(body.size / 2))
      onBytes(body.size)
    },
    async sleep(ms) {
      sleeps.push(ms)
    },
    onProgress: (p) => progress.push(p),
    signal: ac.signal,
  }
  return { deps, puts, sleeps, progress, ac }
}

describe('uploadMissingChunks', () => {
  const file = new Blob([new Uint8Array(10)])

  it('sends every chunk in order with the right sizes and ends at 100%', async () => {
    const { deps, puts, progress } = fakeDeps()
    await uploadMissingChunks(file, { size: 10, chunkSize: 4, chunks: 3, received: [] }, deps)
    expect(puts).toEqual([
      { n: 0, size: 4 },
      { n: 1, size: 4 },
      { n: 2, size: 2 },
    ])
    expect(progress.at(-1)).toMatchObject({ done: 10, total: 10, chunk: -1 })
    // progress never goes backwards
    const done = progress.map((p) => p.done)
    expect(done).toEqual([...done].sort((a, b) => a - b))
  })

  it('resumes: only the chunks the server is missing', async () => {
    const { deps, puts, progress } = fakeDeps()
    await uploadMissingChunks(file, { size: 10, chunkSize: 4, chunks: 3, received: [0, 2] }, deps)
    expect(puts.map((p) => p.n)).toEqual([1])
    expect(progress[0].done).toBe(6)
  })

  it('retries a failing chunk with backoff, then carries on', async () => {
    const { deps, puts, sleeps } = fakeDeps({ 1: [new ApiError(0, 'network'), new ApiError(502, 'http_502')] })
    await uploadMissingChunks(file, { size: 10, chunkSize: 4, chunks: 3, received: [] }, deps)
    expect(puts.map((p) => p.n)).toEqual([0, 1, 1, 1, 2])
    expect(sleeps).toEqual([1000, 2000])
  })

  it(`gives up after ${MAX_CHUNK_RETRIES} retries`, async () => {
    const err = () => new ApiError(0, 'timeout')
    const { deps, puts, sleeps } = fakeDeps({ 0: [err(), err(), err(), err(), err()] })
    const run = uploadMissingChunks(file, { size: 10, chunkSize: 4, chunks: 3, received: [] }, deps)
    await expect(run).rejects.toBeInstanceOf(ChunkUploadError)
    await run.catch((e: ChunkUploadError) => {
      expect(e.chunk).toBe(0)
      expect(e.tries).toBe(MAX_CHUNK_RETRIES + 1)
    })
    expect(puts).toHaveLength(MAX_CHUNK_RETRIES + 1)
    expect(sleeps).toEqual([1000, 2000, 4000])
  })

  it('does not retry an error a retry cannot fix', async () => {
    const { deps, puts } = fakeDeps({ 0: [new ApiError(400, 'bad_chunk')] })
    await expect(uploadMissingChunks(file, { size: 10, chunkSize: 4, chunks: 3, received: [] }, deps)).rejects.toMatchObject({ tries: 1 })
    expect(puts).toHaveLength(1)
  })

  it('stops with an AbortError when paused', async () => {
    const { deps, ac } = fakeDeps()
    ac.abort()
    await expect(uploadMissingChunks(file, { size: 10, chunkSize: 4, chunks: 3, received: [] }, deps)).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('refuses a plan that does not match the file', async () => {
    const { deps, puts } = fakeDeps()
    await expect(uploadMissingChunks(file, { size: 11, chunkSize: 4, chunks: 3, received: [] }, deps)).rejects.toThrow(/11/)
    await expect(uploadMissingChunks(file, { size: 10, chunkSize: 4, chunks: 2, received: [] }, deps)).rejects.toThrow(/add up/)
    expect(puts).toHaveLength(0)
  })
})

describe('resume after a reload', () => {
  const pending: PendingUpload = {
    uploadId: 'u-1',
    jobId: 'j-1',
    filename: 'IMG_7685.MOV',
    size: 1_431_471_070,
    lastModified: 1_700_000_000_000,
    chunkSize: 32 * MiB,
    chunks: 43,
    title: 'Derivatives Using the Quotient Rule',
    startedAt: 5,
  }

  it('round-trips through storage', () => {
    expect(parsePending(serializePending(pending))).toEqual(pending)
  })

  it('ignores missing, broken or inconsistent saves', () => {
    expect(parsePending(null)).toBeNull()
    expect(parsePending('not json')).toBeNull()
    expect(parsePending(JSON.stringify({ ...pending }))).toBeNull() // no version
    expect(parsePending(JSON.stringify({ v: 1, ...pending, chunks: 44 }))).toBeNull()
    expect(parsePending(JSON.stringify({ v: 1, ...pending, uploadId: '' }))).toBeNull()
  })

  it('matches the same file only', () => {
    const same = { name: 'IMG_7685.MOV', size: 1_431_471_070, lastModified: 1_700_000_000_000 }
    expect(fileMatchesPending(pending, same)).toBe(true)
    expect(fileMatchesPending(pending, { ...same, size: 1 })).toBe(false)
    expect(fileMatchesPending(pending, { ...same, name: 'other.MOV' })).toBe(false)
    // another date alone (a phone's picker can hand over a fresh copy): allowed, after a question
    expect(fileMatchesPending(pending, { ...same, lastModified: 1 })).toBe(true)
    expect(pendingFileMatch(pending, { ...same, lastModified: 1 })).toBe('date')
    expect(pendingFileMatch(pending, same)).toBe('same')
    expect(pendingFileMatch(pending, { ...same, name: 'other.MOV', lastModified: 1 })).toBe('no')
    expect(pendingFileMatch({ ...pending, lastModified: 0 }, { ...same, lastModified: 1 })).toBe('same')
  })
})
