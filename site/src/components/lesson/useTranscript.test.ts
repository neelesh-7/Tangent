/**
 * useTranscript has a captions file that loaded earlier in this page load in its first render. Back from
 * practice to a lesson whose Transcript tab was open, React Router's ScrollRestoration puts the scroll
 * position back once, as the page first commits. The transcript started on its skeleton then (about
 * 190 px tall against 390 to 490 px for the transcript), so the page was shorter than when the learner
 * left it and a position near its end (the transcript sits just above the lesson links) was cut short.
 * Rendered to static markup in node (effects never run there), with a stand-in fetch.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadTranscript, useTranscript } from './useTranscript'
import source from './useTranscript.ts?raw'

afterEach(() => {
  vi.unstubAllGlobals()
})

const VTT = 'WEBVTT\n\n00:00.000 --> 00:03.000\nFirst we look at the graph.\n\n00:03.000 --> 00:06.000\nThen we find its slope.\n'

function Probe({ url }: { url?: string }) {
  const state = useTranscript(url)
  return createElement('p', null, state.status === 'ready' ? `ready:${state.rows.length}` : state.status)
}

const firstRender = (url?: string) => renderToStaticMarkup(createElement(Probe, { url })).replace(/<\/?p>/g, '')

function stubFetch(answer: () => Promise<{ ok: boolean; status?: number; text: () => Promise<string> }>) {
  const fetch = vi.fn(answer)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

describe('useTranscript’s first render', () => {
  it('a captions file loaded earlier in this page load is ready at once (Back from practice)', async () => {
    stubFetch(async () => ({ ok: true, text: async () => VTT }))
    const url = '/media/captions/back-from-practice.vtt'
    const rows = await loadTranscript(url)
    expect(rows.length).toBeGreaterThan(0)
    expect(firstRender(url)).toBe(`ready:${rows.length}`) // before: 'loading', the skeleton
  })

  it('a file not loaded yet starts on loading, and a lesson without captions has none', () => {
    stubFetch(async () => ({ ok: true, text: async () => VTT }))
    expect(firstRender('/media/captions/not-yet.vtt')).toBe('loading')
    expect(firstRender(undefined)).toBe('none')
  })

  it('a loaded file with no cues hides the tab at once', async () => {
    stubFetch(async () => ({ ok: true, text: async () => 'WEBVTT\n' }))
    const url = '/media/captions/empty.vtt'
    await loadTranscript(url)
    expect(firstRender(url)).toBe('error')
  })

  it('a failed fetch is not kept: the next visit loads the file again', async () => {
    const failing = stubFetch(async () => ({ ok: false, status: 503, text: async () => '' }))
    const url = '/media/captions/flaky.vtt'
    await expect(loadTranscript(url)).rejects.toThrow('captions 503')
    expect(failing).toHaveBeenCalledTimes(1)
    expect(firstRender(url)).toBe('loading')
    const working = stubFetch(async () => ({ ok: true, text: async () => VTT }))
    const rows = await loadTranscript(url)
    expect(working).toHaveBeenCalledTimes(1)
    expect(firstRender(url)).toBe(`ready:${rows.length}`)
  })
})

describe('useTranscript’s effect', () => {
  it('always asks for the file, so one that finished loading after the first render is not stuck on loading', () => {
    // the effect does not skip files it thinks it has: the answer for one it had changes nothing
    expect(source).not.toMatch(/loaded\.has\(url\)\) return/)
    expect(source).toMatch(/setState\(\(s\) => \(s\.url === url && sameState\(s\.value, value\) \? s : \{ url, value \}\)\)/)
  })
})
