/**
 * Every lesson video replaced from the admin dashboard (lessons/video-overrides/, written by
 * media/pipeline/make_video_override.py), checked the way the hand-built lessons are: the new
 * video's callouts, chapters and the notes and Rewatch times mapped onto it. None is committed at
 * first, so the same checks also run on a fixture replacement of the quotient rule.
 */
import { describe, expect, it } from 'vitest'
import type { Lesson, NotesBlock, Unit } from '../types'
import { MEDIA_VIDEOS_URL, applyVideoOverrides, mapVideoTime, type VideoOverride } from '../videoOverride'
import { lessonFileOf, notesFollowChapters, sampleRewatchMoments } from '../videoMoments'
import { mcv4u } from './course'
import { quotientRule } from './lessons/quotient-rule'
import { videoOverrides } from './lessons/video-overrides'

/** The files the site serves under /media (only their names are listed, nothing is loaded). */
const posters = new Set(Object.keys(import.meta.glob('../../../media/posters/*')).map((p) => p.replace('../../../media/', '/media/')))
const captions = new Set(Object.keys(import.meta.glob('../../../media/captions/*')).map((p) => p.replace('../../../media/', '/media/')))

/** The course plan with every lesson as its file writes it, before any override. */
function fileUnits(): Unit[] {
  return mcv4u.units.map((u) => ({ ...u, lessons: u.lessons.map((l) => lessonFileOf(l.id) ?? l) }))
}

/** A replacement of the quotient rule 12 s longer, one Rewatch moment left out, the poster and captions kept. */
function quotientFixture(): VideoOverride {
  const v = quotientRule.video
  if (!v) throw new Error('the quotient rule has a video')
  const shift = 12
  const jobId = '3f2a9c1b-1111-4111-8111-111111111111'
  const mediaId = `quotient-rule-${jobId.slice(0, 8)}`
  const chapters = v.chapters.map((c) => ({ t: c.t === 0 ? 0 : c.t + shift, title: c.title }))
  const notes = (quotientRule.notesDoc ?? []).flatMap((b) => (b.kind === 'example' && b.t !== undefined ? [b.t] : []))
  const rewatch = sampleRewatchMoments(quotientRule).map((m) => m.t)
  const moments = [...new Set([...notes, ...rewatch])]
    .sort((a, b) => a - b)
    .map((t): [number, number | null] => [t, t === 30.9 ? null : t + shift])
  return {
    lessonId: quotientRule.id,
    jobId,
    createdAt: 1_763_000_000_000,
    mediaId,
    base: { overrideJobId: null, durationSec: v.durationSec, srcSd: v.srcSd ?? v.src },
    video: {
      ...v,
      src: `${MEDIA_VIDEOS_URL}${mediaId}-720p.mp4`,
      srcSd: `${MEDIA_VIDEOS_URL}${mediaId}-720p.mp4`,
      durationSec: v.durationSec + shift,
      chapters,
      callouts: (v.callouts ?? []).map((c) => ({ ...c, t: c.t + shift, until: c.until + shift })),
    },
    anchors: [[0, 0], ...v.chapters.slice(1).map((c): [number, number] => [c.t, c.t + shift]), [v.durationSec, v.durationSec + shift]],
    moments,
  }
}

const cases: [string, VideoOverride][] = [
  ...videoOverrides.map((o): [string, VideoOverride] => [`${o.lessonId} (job ${o.jobId})`, o]),
  ['fixture: the quotient rule, 12 s longer', quotientFixture()],
]

const paragraphs = (text: string) => text.trim().split(/\n[ \t]*\n\s*/).length

describe.each(cases)('video override %s', (_name, o) => {
  const file = lessonFileOf(o.lessonId)
  const lesson: Lesson | undefined = applyVideoOverrides(fileUnits(), [o])
    .flatMap((u) => u.lessons)
    .find((l) => l.id === o.lessonId)
  const video = o.video

  it('replaces a lesson file that has a video, and plays from the media host', () => {
    expect(file?.video).toBeDefined()
    expect(lesson?.video).toBe(video)
    expect(video.src).toBe(`${MEDIA_VIDEOS_URL}${o.mediaId}-720p.mp4`)
    expect(video.srcSd).toBe(video.src)
    expect(o.mediaId.startsWith(`${file?.slug}-`)).toBe(true)
  })

  // 14 s at most, like every lesson's own test; a correction may stay while the slip is on the
  // board (the power rule's own video has one of 26.5 s), up to the dashboard's 30 s
  it('has its callouts inside the video, not overlapping, short and two paragraphs at most', () => {
    let last = 0
    for (const c of video.callouts ?? []) {
      expect(c.t, c.text).toBeGreaterThanOrEqual(last)
      expect(c.until, c.text).toBeGreaterThan(c.t)
      expect(c.until, c.text).toBeLessThanOrEqual(video.durationSec)
      expect(c.until - c.t, c.text).toBeLessThanOrEqual(c.kind === 'correction' ? 30 : 14)
      expect(paragraphs(c.text), c.text).toBeLessThanOrEqual(2)
      expect(c.text.length, c.text).toBeLessThanOrEqual(300)
      last = c.until
    }
  })

  it('keeps the chapters the notes follow, and every chapter starts inside the video', () => {
    const chapters = video.chapters
    for (const [i, c] of chapters.entries()) {
      expect(c.t).toBeGreaterThanOrEqual(i === 0 ? 0 : chapters[i - 1].t + 0.1)
      expect(c.t).toBeLessThan(video.durationSec)
    }
    if (!file || !notesFollowChapters(file)) return
    expect(chapters.map((c) => c.title)).toEqual(file.video?.chapters.map((c) => c.title))
    const sections = (lesson?.notesDoc ?? []).filter((b): b is Extract<NotesBlock, { kind: 'section' }> => b.kind === 'section')
    for (const s of sections) if (s.chapter !== undefined) expect(s.title).toBe(chapters[s.chapter]?.title)
  })

  it('maps each notes example into its own chapter of the new video, or hides its "Watch it"', () => {
    const fileDoc = file?.notesDoc ?? []
    const doc = lesson?.notesDoc ?? []
    let section: Extract<NotesBlock, { kind: 'section' }> | undefined
    for (const [i, b] of doc.entries()) {
      if (b.kind === 'section') section = b
      if (b.kind !== 'example') continue
      const before = fileDoc[i]
      expect(before?.id).toBe(b.id)
      if (before?.kind !== 'example' || before.t === undefined) continue
      const mapped = mapVideoTime(o, before.t)
      expect(b.t ?? null).toBe(mapped)
      if (b.t === undefined || section?.chapter === undefined) continue
      const start = video.chapters[section.chapter]?.t ?? 0
      const end = video.chapters[section.chapter + 1]?.t ?? video.durationSec
      expect(b.t, b.id).toBeGreaterThanOrEqual(start)
      expect(b.t, b.id).toBeLessThan(end)
    }
  })

  it('maps every Rewatch moment of its practice into the new video, or to null (the link hides)', () => {
    if (!file) return
    for (const m of sampleRewatchMoments(file)) {
      const t = mapVideoTime(o, m.t)
      if (t === null) continue
      expect(t, `Rewatch at ${m.t}`).toBeGreaterThanOrEqual(0)
      expect(t, `Rewatch at ${m.t}`).toBeLessThan(video.durationSec)
    }
  }, 120_000)

  it('has its poster and captions files on the site', () => {
    if (video.poster) expect(posters.has(video.poster), video.poster).toBe(true)
    if (video.captions) expect(captions.has(video.captions), video.captions).toBe(true)
  })
})

describe('the committed overrides', () => {
  it('replace each lesson at most once, and only lessons the course shows', () => {
    const ids = videoOverrides.map((o) => o.lessonId)
    expect(new Set(ids).size).toBe(ids.length)
    const ready = new Set(mcv4u.units.flatMap((u) => u.lessons.filter((l) => l.status === 'ready').map((l) => l.id)))
    for (const id of ids) expect(ready.has(id), id).toBe(true)
  })

  it('the fixture hides the Rewatch link it left out, and shifts the others', () => {
    const o = quotientFixture()
    expect(mapVideoTime(o, 30.9)).toBeNull()
    expect(mapVideoTime(o, 7.8)).toBe(19.8)
    // a moment the sampling never listed still follows the chapters
    expect(mapVideoTime(o, 100)).toBe(112)
  }, 120_000)
})
