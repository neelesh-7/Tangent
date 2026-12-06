/**
 * The upload and job texts rendered to static markup (the tests run without a DOM), from made-up
 * uploads and jobs: a count of one reads in the singular (any recording up to 32 MiB is one chunk),
 * and a job whose inputs can no longer change says truthfully why.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AnswersForm } from './AnswersForm'
import { ExtrasEditor } from './ExtrasEditor'
import { makeJob } from './home/fixtures'
import { lockedReason } from './jobs'
import { JobUploadPanel } from './JobUploadPanel'
import type { JobUpload } from './types'
import type { PendingUpload } from './upload'
import { PendingUploadPanel, UploadProgressView } from './UploadViews'
import type { UploadSnapshot } from './uploadSession'

const sources = import.meta.glob<string>(['./**/*.ts', './**/*.tsx', '!./**/*.test.*'], { query: '?raw', import: 'default', eager: true })

const noop = () => {}
const text = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')

const MIB = 1024 * 1024
/** demo.mp4 from the simulation: 12.6 MB, so one chunk of 32 MiB */
const SMALL = 13_254_361

function pending(size: number): PendingUpload {
  return {
    uploadId: 'u-1',
    jobId: 'j-1',
    filename: 'demo.mp4',
    size,
    lastModified: 1,
    chunkSize: 32 * MIB,
    chunks: Math.ceil(size / (32 * MIB)),
    title: 'Demo lesson',
    startedAt: 1,
  }
}

function pendingPanel(p: PendingUpload): string {
  const snap: UploadSnapshot = { pending: p, phase: { kind: 'paused', message: null }, progress: null, eta: null, file: null }
  return text(renderToStaticMarkup(createElement(PendingUploadPanel, { snap, pending: p, onAuthLost: noop })))
}

function jobUploadPanel(receivedCount: number, size: number): string {
  const upload: JobUpload = { id: 'u-9', filename: 'demo.mp4', ext: '.mp4', size, chunkSize: 32 * MIB, chunks: Math.ceil(size / (32 * MIB)), receivedCount, sha256: null }
  const job = makeJob('j-9', { status: 'uploading', step: 'uploading', upload })
  return text(renderToStaticMarkup(createElement(JobUploadPanel, { job, upload, onChanged: noop, onAuthLost: noop })))
}

describe('upload counts', () => {
  it('the unfinished upload says "1 chunk" for a recording under 32 MB', () => {
    expect(pendingPanel(pending(SMALL))).toContain('demo.mp4 · 12.6 MB · 1 chunk of 32.0 MB')
    expect(pendingPanel(pending(SMALL))).not.toContain('1 chunks')
    expect(pendingPanel(pending(70 * MIB))).toContain('demo.mp4 · 70.0 MB · 3 chunks of 32.0 MB')
  })

  it("a job's upload from another browser says how many of its chunks are on the server, singular for one", () => {
    expect(jobUploadPanel(1, SMALL)).toContain('1 of 1 chunk of demo.mp4 (12.6 MB) is on the server.')
    expect(jobUploadPanel(0, SMALL)).toContain('0 of 1 chunk of demo.mp4 (12.6 MB) are on the server.')
    expect(jobUploadPanel(2, 70 * MIB)).toContain('2 of 3 chunks of demo.mp4 (70.0 MB) are on the server.')
  })

  it('a job whose every chunk is on the server says only the final check is left, not that missing chunks are sent', () => {
    // continuing then sends no chunk and asks the server to check the whole file (uploadSession.ts)
    const done = "Only the server's final check of the whole file is left. To run it from this browser, choose the same file. Nothing more is sent."
    const missing = 'To continue from this browser, choose the same file. Only the chunks the server is missing are sent.'
    for (const page of [jobUploadPanel(1, SMALL), jobUploadPanel(3, 70 * MIB)]) {
      expect(page).toContain(done)
      expect(page).not.toContain('missing')
    }
    for (const page of [jobUploadPanel(0, SMALL), jobUploadPanel(2, 70 * MIB)]) {
      expect(page).toContain(missing)
      expect(page).not.toContain('final check')
    }
  })

  it('once the last chunk is up, the check notice reads true for a one-chunk recording', () => {
    const p = pending(SMALL)
    const snap: UploadSnapshot = {
      pending: p,
      phase: { kind: 'finishing' },
      progress: { done: SMALL, total: SMALL, chunk: -1, chunks: 1, retry: 0 },
      eta: null,
      file: null,
    }
    const page = text(renderToStaticMarkup(createElement(UploadProgressView, { snap })))
    expect(page).toContain('The whole file is up. The server is checking it')
    expect(page).not.toContain('All chunks')
  })

  it('no admin text puts a count straight before the plural "chunks"', () => {
    // "{n} chunks" or "${n} chunks" reads "1 chunks" for every small recording: use countOf or chunksReceived (jobs.ts)
    const found = Object.entries(sources).flatMap(([file, src]) => [...src.matchAll(/\}\s*chunks\b/g)].map((m) => `${file}: ${src.slice(Math.max(0, m.index - 40), m.index + 10)}`))
    expect(found).toEqual([])
  })
})

describe('a job whose inputs can no longer change', () => {
  const cancelled = lockedReason('rejected', 'upload_cancelled')
  const answers = (why: string) =>
    text(renderToStaticMarkup(createElement(AnswersForm, { initial: [], editable: false, lockedWhy: why, checks: null, onSave: async () => {} })))
  const extras = (why: string) =>
    text(
      renderToStaticMarkup(
        createElement(ExtrasEditor, {
          initial: { chapters: [], callouts: [] },
          editable: false,
          lockedWhy: why,
          durationSec: undefined,
          getTime: () => null,
          seek: noop,
          onSave: async () => {},
        }),
      ),
    )

  it('one cancelled during its upload says so, not that it is past review', () => {
    expect(answers(cancelled)).toContain("This job's upload was cancelled, so its examples can't change.")
    expect(extras(cancelled)).toContain("This job's upload was cancelled, so its chapters and callouts can't change.")
    for (const page of [answers(cancelled), extras(cancelled)]) expect(page).not.toContain('past review')
  })

  it('a rejected job says it was rejected, and an approved or published one that it is past review', () => {
    expect(answers(lockedReason('rejected', 'rejected'))).toContain("This job was rejected, so its examples can't change.")
    expect(answers(lockedReason('published', 'published'))).toContain("This job is past review, so its examples can't change.")
    expect(extras(lockedReason('approved', 'approved'))).toContain("This job is past review, so its chapters and callouts can't change.")
  })

  it('an editable job shows no such notice', () => {
    const page = text(renderToStaticMarkup(createElement(AnswersForm, { initial: [], editable: true, lockedWhy: cancelled, checks: null, onSave: async () => {} })))
    expect(page).not.toContain("can't change")
  })
})
