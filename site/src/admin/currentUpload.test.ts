/**
 * How this tab's upload meets a sign-out (currentUpload.ts): the dashboard's own Sign out
 * (readyToSignOut), the site's sign-out controls (canSignOut), and a sign-out in another tab of the
 * site (the account hint's storage event). The admin API is faked; the module is loaded afresh for
 * each test with its own window.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ACCOUNT_HINT_KEY } from '../lib/progress/sync'
import { MemoryStorage } from '../lib/progress/testStorage'
import type { LocalFile } from './uploadSession'

/** Chunk PUTs held "in flight" while `hold` is on, and the final check while `holdCheck` is on, until released. */
const server = vi.hoisted(() => ({ hold: false, held: [] as (() => void)[], holdCheck: false, checks: [] as (() => void)[] }))

vi.mock('./adminApi', async (importOriginal) => {
  const real = await importOriginal<typeof import('./adminApi')>()
  const { abortError } = await import('./upload')
  return {
    ...real,
    adminApi: {
      ...real.adminApi,
      createUpload: async (i: { size: number }) => ({ uploadId: 'u-1', jobId: 'j-1', chunkSize: 4, chunks: Math.ceil(i.size / 4) }),
      uploadState: async () => ({ received: [], chunks: 0, chunkSize: 0, size: 0, status: 'uploading' }),
      completeUpload: () =>
        new Promise((resolve) => {
          const pass = () => resolve({ sha256: 'x' })
          if (server.holdCheck) server.checks.push(pass)
          else pass()
        }),
      cancelUpload: async () => {},
    },
    putChunk: (_id: string, _n: number, body: Blob, onBytes: (loaded: number) => void, signal: AbortSignal) =>
      new Promise<void>((resolve, reject) => {
        if (signal.aborted) return reject(abortError())
        signal.addEventListener('abort', () => reject(abortError()), { once: true })
        const finish = () => {
          onBytes(body.size)
          resolve()
        }
        if (server.hold) server.held.push(finish)
        else finish()
      }),
  }
})

const input = { filename: 'IMG_7685.MOV', size: 10, unitId: 'mcv4u.u3', slug: 'quotient-rule', title: 'Quotient Rule', summary: 'S.' }

function localFile(size: number): LocalFile {
  const blob = new Blob([new Uint8Array(size)])
  return { name: 'IMG_7685.MOV', lastModified: 1_700_000_000_000, size, slice: (start, end) => blob.slice(start, end) }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

let win: EventTarget & { localStorage: MemoryStorage; confirm: ReturnType<typeof vi.fn> }

beforeEach(() => {
  server.hold = false
  server.held.length = 0
  server.holdCheck = false
  server.checks.length = 0
  win = Object.assign(new EventTarget(), { localStorage: new MemoryStorage(), confirm: vi.fn(() => true) })
  vi.stubGlobal('window', win)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function load() {
  vi.resetModules()
  const upload = await import('./currentUpload')
  const guard = await import('../lib/signOutGuard')
  const views = await import('./UploadViews')
  return { ...upload, canSignOut: guard.canSignOut, UploadStrip: views.UploadStrip }
}

/** A storage event from another tab of the same site. */
function storageEvent(key: string | null, newValue: string | null): Event {
  return Object.assign(new Event('storage'), { key, newValue, oldValue: null })
}

describe('a sign-out in this tab', () => {
  it('the dashboard\'s own Sign out clears the "Uploaded" notice, without asking', async () => {
    const { currentUpload, readyToSignOut } = await load()
    await currentUpload.start(input, localFile(10))
    expect(currentUpload.getSnapshot().phase).toMatchObject({ kind: 'done', jobId: 'j-1' })
    expect(readyToSignOut()).toBe(true)
    expect(win.confirm).not.toHaveBeenCalled()
    expect(currentUpload.getSnapshot().phase).toEqual({ kind: 'idle' })
  })

  it("the site's sign-out controls (canSignOut) clear it too", async () => {
    const { currentUpload, canSignOut } = await load()
    await currentUpload.start(input, localFile(10))
    expect(canSignOut()).toBe(true)
    expect(currentUpload.getSnapshot().phase).toEqual({ kind: 'idle' })
  })

  it('asks first while an upload runs: "no" changes nothing, "yes" pauses it and keeps it to continue', async () => {
    const { currentUpload, readyToSignOut, canSignOut } = await load()
    server.hold = true
    void currentUpload.start(input, localFile(10))
    await settle()
    expect(currentUpload.getSnapshot().phase.kind).toBe('uploading')

    win.confirm.mockReturnValue(false)
    expect(readyToSignOut()).toBe(false)
    expect(canSignOut()).toBe(false)
    expect(win.confirm).toHaveBeenCalledTimes(2)
    expect(win.confirm).toHaveBeenLastCalledWith('Sign out? The upload pauses until you sign in again and continue it.')
    await settle()
    expect(currentUpload.getSnapshot()).toMatchObject({ phase: { kind: 'uploading' }, pending: { uploadId: 'u-1' } })

    win.confirm.mockReturnValue(true)
    expect(readyToSignOut()).toBe(true)
    await settle()
    expect(currentUpload.getSnapshot()).toMatchObject({ phase: { kind: 'paused', message: null }, pending: { uploadId: 'u-1' } })

    // signed in again: it continues, and its "Uploaded" notice shows as usual
    server.hold = false
    expect(currentUpload.resume()).toBe(true)
    await settle()
    expect(currentUpload.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'done', jobId: 'j-1' } })
  })

  it('during the final check, which nothing can pause, it promises no pause but says where the upload will be', async () => {
    const { currentUpload, readyToSignOut, UploadStrip } = await load()
    server.holdCheck = true
    const started = currentUpload.start(input, localFile(10))
    await settle()
    expect(currentUpload.getSnapshot().phase.kind).toBe('finishing')

    win.confirm.mockReturnValue(false)
    expect(readyToSignOut()).toBe(false)
    const asked = String(win.confirm.mock.lastCall?.[0])
    expect(asked).not.toMatch(/pause|continue/i)
    expect(asked).toMatch(/already checking/)
    expect(asked).toMatch(/under Jobs/)
    // "no": nothing changed, and it still ends in "Uploaded"
    expect(currentUpload.getSnapshot()).toMatchObject({ phase: { kind: 'finishing' }, pending: { uploadId: 'u-1' } })

    win.confirm.mockReturnValue(true)
    expect(readyToSignOut()).toBe(true)
    expect(currentUpload.getSnapshot().phase.kind).toBe('finishing')
    server.checks.shift()?.()
    await started
    // queued, as the question said: whoever is signed in now gets a note pointing to Jobs, on every
    // page, without the lesson's title or its job
    expect(currentUpload.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'queuedAfterSignOut' } })
    for (const route of [{ view: 'new' }, { view: 'home' }, { view: 'job', id: 'j-1' }] as const) {
      const html = renderToStaticMarkup(createElement(UploadStrip, { route }))
      expect(html, route.view).toContain('now queued for the pipeline')
      expect(html, route.view).toContain('href="#/jobs"')
      expect(html, route.view).not.toContain('Quotient Rule')
      expect(html, route.view).not.toContain('j-1')
    }
    expect(renderToStaticMarkup(createElement(UploadStrip, { route: { view: 'jobs' } }))).not.toContain('href="#/jobs"')
    // the next sign-out clears it, without asking
    win.confirm.mockClear()
    expect(readyToSignOut()).toBe(true)
    expect(win.confirm).not.toHaveBeenCalled()
    expect(currentUpload.getSnapshot().phase).toEqual({ kind: 'idle' })
    expect(renderToStaticMarkup(createElement(UploadStrip, { route: { view: 'home' } }))).toBe('')
  })

  it('a final check that passes before the sign-out still shows "Uploaded" until then', async () => {
    const { currentUpload, readyToSignOut } = await load()
    server.holdCheck = true
    const started = currentUpload.start(input, localFile(10))
    await settle()
    server.checks.shift()?.()
    await started
    expect(currentUpload.getSnapshot().phase).toMatchObject({ kind: 'done', jobId: 'j-1', title: 'Quotient Rule' })
    expect(readyToSignOut()).toBe(true)
    expect(win.confirm).not.toHaveBeenCalled()
    expect(currentUpload.getSnapshot().phase).toEqual({ kind: 'idle' })
  })
})

describe('a sign-out in another tab of the site', () => {
  it('clears the "Uploaded" notice here when the account hint goes, and nothing else does', async () => {
    const { currentUpload } = await load()
    await currentUpload.start(input, localFile(10))
    // a sync or a sign-in elsewhere rewrites the hint; other keys come and go
    win.dispatchEvent(storageEvent(ACCOUNT_HINT_KEY, '{"account":{"username":"someone"}}'))
    win.dispatchEvent(storageEvent('tangent.progress', null))
    expect(currentUpload.getSnapshot().phase.kind).toBe('done')
    win.dispatchEvent(storageEvent(ACCOUNT_HINT_KEY, null))
    expect(currentUpload.getSnapshot().phase).toEqual({ kind: 'idle' })
  })

  it('clears it when all storage is cleared, unless the account is still remembered', async () => {
    const { currentUpload } = await load()
    await currentUpload.start(input, localFile(10))
    win.localStorage.setItem(ACCOUNT_HINT_KEY, '{"account":{"username":"someone"}}')
    win.dispatchEvent(storageEvent(null, null))
    expect(currentUpload.getSnapshot().phase.kind).toBe('done')
    win.localStorage.removeItem(ACCOUNT_HINT_KEY)
    win.dispatchEvent(storageEvent(null, null))
    expect(currentUpload.getSnapshot().phase).toEqual({ kind: 'idle' })
  })

  it('leaves a final check running, and then shows only the note', async () => {
    const { currentUpload } = await load()
    server.holdCheck = true
    const started = currentUpload.start(input, localFile(10))
    await settle()
    win.dispatchEvent(storageEvent(ACCOUNT_HINT_KEY, null))
    expect(currentUpload.getSnapshot().phase.kind).toBe('finishing')
    server.checks.shift()?.()
    await started
    expect(currentUpload.getSnapshot()).toMatchObject({ pending: null, phase: { kind: 'queuedAfterSignOut' } })
  })

  it('leaves an unfinished upload alone', async () => {
    const { currentUpload } = await load()
    server.hold = true
    void currentUpload.start(input, localFile(10))
    await settle()
    currentUpload.pause()
    await settle()
    win.dispatchEvent(storageEvent(ACCOUNT_HINT_KEY, null))
    expect(currentUpload.getSnapshot()).toMatchObject({ phase: { kind: 'paused', message: null }, pending: { uploadId: 'u-1' } })
  })
})

describe("the upload's links", () => {
  /** Every link in the markup: its words and its classes. */
  const links = (html: string) =>
    [...html.matchAll(/<a [^>]*class="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(([, cls, inner]) => ({ text: inner.replace(/<[^>]+>/g, ''), classes: cls.split(' ') }))

  it('stand beside the words, each a target 44 px tall to tap, in every state of the strip and the unfinished upload', async () => {
    const { currentUpload, readyToSignOut, UploadStrip } = await load()
    const { PendingUploadPanel } = await import('./UploadViews')
    const strip = () => links(renderToStaticMarkup(createElement(UploadStrip, { route: { view: 'home' } })))
    const seen: string[] = []
    const check = (found: ReturnType<typeof links>) => {
      for (const { text, classes } of found) {
        seen.push(text)
        expect(classes, text).toEqual(expect.arrayContaining(['inline-flex', 'min-h-11', 'items-center']))
      }
    }

    // running: Details
    server.hold = true
    void currentUpload.start(input, localFile(10))
    await settle()
    check(strip())
    // paused: Continue it, and the unfinished upload's own Open its job
    expect(readyToSignOut()).toBe(true)
    await settle()
    check(strip())
    const snap = currentUpload.getSnapshot()
    if (!snap.pending) throw new Error('the paused upload should be kept')
    check(links(renderToStaticMarkup(createElement(PendingUploadPanel, { snap, pending: snap.pending, onAuthLost: () => {} }))))
    // continued to the end: Open the job
    server.hold = false
    expect(currentUpload.resume()).toBe(true)
    await settle()
    check(strip())
    // a final check that ran on through a sign-out: Open Jobs
    currentUpload.dismissDone()
    server.holdCheck = true
    const started = currentUpload.start(input, localFile(10))
    await settle()
    expect(readyToSignOut()).toBe(true)
    server.checks.shift()?.()
    await started
    check(strip())

    expect(seen).toEqual(['Details', 'Continue it', 'Open its job', 'Open the job', 'Open Jobs'])
  })
})
