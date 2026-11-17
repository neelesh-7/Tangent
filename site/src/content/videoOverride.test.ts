import { describe, expect, it } from 'vitest'
import type { Lesson, LessonVideo, NotesBlock, Unit } from './types'
import { mcv4u } from './mcv4u/course'
import { videoOverrides } from './mcv4u/lessons/video-overrides'
import { MEDIA_VIDEOS_URL, applyVideoOverrides, mapVideoTime, resumePoint, type VideoOverride } from './videoOverride'

const BASE_VIDEO: LessonVideo = {
  src: '/media/videos/demo.mp4',
  srcSd: '/media/videos/demo-720p.mp4',
  poster: '/media/posters/demo.jpg',
  captions: '/media/captions/demo.vtt',
  durationSec: 100,
  chapters: [
    { t: 0, title: 'The rule' },
    { t: 40, title: 'Example' },
  ],
  callouts: [{ t: 10, until: 14, kind: 'correction', text: 'It should be $4x$.' }],
}

const example = (id: string, t?: number): NotesBlock => ({
  id,
  kind: 'example',
  title: id,
  prompt: 'Differentiate $x^2$.',
  steps: [
    { math: 'f(x) = x^2', why: 'Start.' },
    { math: "\\therefore f'(x) = 2x", why: 'Done.' },
  ],
  answer: '2x',
  ...(t === undefined ? {} : { t }),
})

function lesson(slug: string, extra: Partial<Lesson> = {}): Lesson {
  return {
    id: `mcv4u.u1.${slug}`,
    slug,
    title: slug,
    summary: '',
    status: 'ready',
    video: BASE_VIDEO,
    skills: [],
    notesDoc: [
      { id: 'rule', kind: 'section', title: 'The rule', chapter: 0 },
      { id: 'text', kind: 'text', md: 'Bring the power down.' },
      { id: 'ex-section', kind: 'section', title: 'Example', chapter: 1 },
      example('ex-1', 45),
      example('ex-2', 70),
      example('ex-3'),
    ],
    ...extra,
  }
}

function fixture(): Unit[] {
  return [
    {
      id: 'mcv4u.u1',
      slug: 'derivatives',
      number: 1,
      title: 'Derivatives',
      summary: '',
      lessons: [
        lesson('demo'),
        { id: 'mcv4u.u1.soon', slug: 'soon', title: 'Soon', summary: '', status: 'coming-soon', skills: [] },
        lesson('no-video', { video: undefined, notesDoc: undefined }),
      ],
    },
    {
      id: 'mcv4u.u2',
      slug: 'applications',
      number: 2,
      title: 'Applications',
      summary: '',
      // like the power rule: a u1 id that sits in another unit
      lessons: [lesson('loose', { id: 'mcv4u.u1.loose', notesDoc: [example('loose-ex', 30)] })],
    },
  ]
}

const NEW_URL = `${MEDIA_VIDEOS_URL}demo-0b6f11aa-720p.mp4`

function override(extra: Partial<VideoOverride> = {}, video: Partial<LessonVideo> = {}): VideoOverride {
  return {
    lessonId: 'mcv4u.u1.demo',
    jobId: '0b6f11aa-1111-4222-8333-444455556666',
    createdAt: 1_790_000_000_000,
    mediaId: 'demo-0b6f11aa',
    base: { overrideJobId: null, durationSec: 100, srcSd: '/media/videos/demo-720p.mp4' },
    video: {
      src: NEW_URL,
      srcSd: NEW_URL,
      poster: '/media/posters/demo-0b6f11aa.jpg',
      captions: '/media/captions/demo-0b6f11aa.vtt',
      durationSec: 120,
      chapters: [
        { t: 0, title: 'The rule' },
        { t: 50, title: 'Example' },
      ],
      callouts: [],
      ...video,
    },
    // base chapter 1 starts at 40, new at 50
    anchors: [
      [0, 0],
      [40, 50],
      [100, 120],
    ],
    moments: [
      [30.9, 33.3],
      [45, 56.25],
      [70, null],
    ],
    ...extra,
  }
}

const demoOf = (units: Unit[]) => units[0].lessons[0]
const examples = (l: Lesson) => (l.notesDoc ?? []).filter((b): b is Extract<NotesBlock, { kind: 'example' }> => b.kind === 'example')

describe('mapVideoTime', () => {
  const o = override()

  it('gives the time back unchanged without an override', () => {
    expect(mapVideoTime(undefined, 30.9)).toBe(30.9)
    expect(mapVideoTime(undefined, 123.456)).toBe(123.456)
  })

  it('interpolates through the anchors', () => {
    expect(mapVideoTime(o, 0)).toBe(0)
    expect(mapVideoTime(o, 20)).toBe(25)
    expect(mapVideoTime(o, 40)).toBe(50)
    expect(mapVideoTime(o, 55)).toBe(67.5) // 50 + 15 * 70/60
    expect(mapVideoTime(o, 85)).toBe(102.5)
  })

  it('rounds to 0.1 s', () => {
    expect(mapVideoTime(o, 13.37)).toBe(16.7) // 16.7125
    expect(mapVideoTime(o, 41)).toBe(51.2) // 51.1666…
  })

  it('takes an exact moment within 0.05 s, and the nearest of two', () => {
    expect(mapVideoTime(o, 30.9)).toBe(33.3)
    expect(mapVideoTime(o, 30.95)).toBe(33.3)
    expect(mapVideoTime(o, 30.85)).toBe(33.3)
    expect(mapVideoTime(o, 30.97)).toBe(38.7) // 30.97 * 1.25 = 38.71: no moment that close
    expect(mapVideoTime(o, 45)).toBe(56.3) // a moment's value is rounded too
    const close = override({
      moments: [
        [10, 11],
        [10.06, 99],
      ],
    })
    expect(mapVideoTime(close, 10.02)).toBe(11)
    expect(mapVideoTime(close, 10.05)).toBe(99)
  })

  it('gives null for a moment that is not in the new video', () => {
    expect(mapVideoTime(o, 70)).toBeNull()
    expect(mapVideoTime(o, 70.04)).toBeNull()
    expect(mapVideoTime(o, 70.1)).toBe(85.1)
  })

  it('keeps the result inside [0, length - 0.5]', () => {
    expect(mapVideoTime(o, 100)).toBe(119.5)
    expect(mapVideoTime(o, 99.9)).toBe(119.5)
    expect(mapVideoTime(o, 500)).toBe(119.5)
    expect(mapVideoTime(o, -3)).toBe(0)
    const odd = override({ anchors: [[0, 0], [100, 120.37]] }, { durationSec: 120.37 })
    expect(mapVideoTime(odd, 100)).toBe(119.8)
    const atEnd = override({ moments: [[99, 120]] })
    expect(mapVideoTime(atEnd, 99)).toBe(119.5)
  })

  it('gives null for a time that is not a number', () => {
    expect(mapVideoTime(o, Number.NaN)).toBeNull()
    expect(mapVideoTime(o, Infinity)).toBeNull()
  })
})

describe('applyVideoOverrides', () => {
  it('returns the units themselves when nothing was replaced', () => {
    const units = fixture()
    expect(applyVideoOverrides(units, [])).toBe(units)
    expect(applyVideoOverrides(mcv4u.units, [])).toBe(mcv4u.units)
  })

  it("puts in the new video and maps the notes examples' times", () => {
    const units = fixture()
    const o = override()
    const out = applyVideoOverrides(units, [o])
    const demo = demoOf(out)
    expect(demo.video).toBe(o.video)
    expect(examples(demo).map((b) => b.t)).toEqual([56.3, undefined, undefined])
    // a moment that is gone loses its time ("Watch it" hides); one that had none stays without
    const [, gone, none] = examples(demo)
    expect('t' in gone).toBe(false)
    expect('t' in none).toBe(false)
    // everything else is kept
    expect(demo.notesDoc?.map((b) => b.id)).toEqual(lesson('demo').notesDoc?.map((b) => b.id))
    expect(demo.notesDoc?.[1]).toBe(units[0].lessons[0].notesDoc?.[1])
    expect({ ...demo, video: undefined, notesDoc: undefined }).toEqual({ ...units[0].lessons[0], video: undefined, notesDoc: undefined })
  })

  it('leaves other lessons and units as they were', () => {
    const units = fixture()
    const out = applyVideoOverrides(units, [override()])
    expect(out[0].lessons[1]).toBe(units[0].lessons[1])
    expect(out[0].lessons[2]).toBe(units[0].lessons[2])
    expect(out[1].lessons[0]).toBe(units[1].lessons[0])
  })

  it('finds a lesson in a unit its id does not name', () => {
    const o = override(
      {
        lessonId: 'mcv4u.u1.loose',
        mediaId: 'loose-0b6f11aa',
        moments: [],
      },
      { src: `${MEDIA_VIDEOS_URL}loose-0b6f11aa-720p.mp4`, srcSd: `${MEDIA_VIDEOS_URL}loose-0b6f11aa-720p.mp4`, chapters: [] },
    )
    const out = applyVideoOverrides(fixture(), [o])
    expect(out[1].lessons[0].video).toBe(o.video)
    // not tied to chapters, so the chapters may change; 30 → 30 * 50/40
    expect(examples(out[1].lessons[0])[0].t).toBe(37.5)
  })

  it('applies several overrides', () => {
    const loose = override(
      { lessonId: 'mcv4u.u1.loose', mediaId: 'loose-1', moments: [] },
      { src: `${MEDIA_VIDEOS_URL}loose-1-720p.mp4`, srcSd: `${MEDIA_VIDEOS_URL}loose-1-720p.mp4` },
    )
    const out = applyVideoOverrides(fixture(), [override(), loose])
    expect(demoOf(out).video?.src).toBe(NEW_URL)
    expect(out[1].lessons[0].video?.src).toBe(`${MEDIA_VIDEOS_URL}loose-1-720p.mp4`)
  })

  it('never changes what it was given', () => {
    const units = fixture()
    const o = override()
    const before = JSON.stringify(units)
    const overrideBefore = JSON.stringify(o)
    const out = applyVideoOverrides(units, [o])
    expect(JSON.stringify(units)).toBe(before)
    expect(JSON.stringify(o)).toBe(overrideBefore)
    expect(out).not.toBe(units)
    expect(out[0]).not.toBe(units[0])
    expect(out[0].lessons).not.toBe(units[0].lessons)
    expect(demoOf(units).video).toBe(BASE_VIDEO)
    expect(examples(demoOf(units)).map((b) => b.t)).toEqual([45, 70, undefined])
  })

  it('refuses an unknown lesson, one that is not ready and one with no video', () => {
    expect(() => applyVideoOverrides(fixture(), [override({ lessonId: 'mcv4u.u1.nope' })])).toThrow(/no such lesson/)
    expect(() => applyVideoOverrides(fixture(), [override({ lessonId: 'mcv4u.u1.soon' })])).toThrow(/not ready/)
    expect(() => applyVideoOverrides(fixture(), [override({ lessonId: 'mcv4u.u1.no-video' })])).toThrow(/no video/)
  })

  it('refuses a lesson listed twice', () => {
    expect(() => applyVideoOverrides(fixture(), [override(), override({ jobId: 'another' })])).toThrow(/listed twice/)
  })

  it("refuses a base that is not the lesson file's video", () => {
    const base = override().base
    expect(() => applyVideoOverrides(fixture(), [override({ base: { ...base, durationSec: 101 } })])).toThrow(/base.durationSec/)
    expect(() => applyVideoOverrides(fixture(), [override({ base: { ...base, srcSd: '/media/videos/demo.mp4' } })])).toThrow(/base.srcSd/)
  })

  it('compares the base with src when the lesson file has no 720p file', () => {
    const units = fixture()
    units[0].lessons[0] = lesson('demo', { video: { ...BASE_VIDEO, srcSd: undefined } })
    const base = { overrideJobId: null, durationSec: 100, srcSd: '/media/videos/demo.mp4' }
    expect(demoOf(applyVideoOverrides(units, [override({ base })])).video?.src).toBe(NEW_URL)
  })

  it('refuses other chapters when the notes follow the chapters', () => {
    const fewer = override({}, { chapters: [{ t: 0, title: 'The rule' }] })
    expect(() => applyVideoOverrides(fixture(), [fewer])).toThrow(/2 chapters, but the new video has 1/)
    const renamed = override({}, { chapters: [{ t: 0, title: 'The rule' }, { t: 50, title: 'Worked example' }] })
    expect(() => applyVideoOverrides(fixture(), [renamed])).toThrow(/chapter 2 must stay "Example"/)
    // without chapter sections in the notes, the chapters may change
    const units = fixture()
    units[0].lessons[0] = lesson('demo', { notesDoc: [example('ex-1', 45)] })
    expect(() => applyVideoOverrides(units, [renamed])).not.toThrow()
    expect(() => applyVideoOverrides(units, [fewer])).not.toThrow()
  })

  it('refuses malformed anchors', () => {
    const bad: unknown[] = [
      [], // too few
      [[0, 0]],
      [[1, 0], [100, 120]], // first is not [0, 0]
      [[0, 0], [100, 119]], // last is not [base length, new length]
      [[0, 0], [99, 120]],
      [[0, 0], [40, 50], [40, 60], [100, 120]], // not strictly increasing
      [[0, 0], [40, 50], [50, 50], [100, 120]],
      [[0, 0], [60, 70], [40, 50], [100, 120]],
      [[0, 0], [40, Number.NaN], [100, 120]], // not numbers
      [[0, 0], [40], [100, 120]],
      [[0, 0], '40,50', [100, 120]],
      'nope',
    ]
    for (const anchors of bad) {
      expect(() => applyVideoOverrides(fixture(), [override({ anchors: anchors as [number, number][] })]), JSON.stringify(anchors)).toThrow(/anchor/)
    }
  })

  it('refuses malformed moments', () => {
    const bad: unknown[] = [
      [[45, 56], [30, 33]], // unsorted
      [[45, 56], [45, 57]], // duplicate time
      [[-1, 0]], // outside the base video
      [[100.5, 0]],
      [[45, 121]], // outside the new video
      [[45, -1]],
      [[45, Number.NaN]], // not numbers
      [[45]],
      [['45', 56]],
      [[45, undefined]],
      'nope',
    ]
    for (const moments of bad) {
      expect(() => applyVideoOverrides(fixture(), [override({ moments: moments as [number, number | null][] })]), JSON.stringify(moments)).toThrow(/moment/)
    }
  })

  it('refuses a video that is not on the media host', () => {
    const bad: Partial<LessonVideo>[] = [
      { src: '/media/videos/demo-0b6f11aa-720p.mp4', srcSd: '/media/videos/demo-0b6f11aa-720p.mp4' },
      { src: 'http://media.stayonthetangent.ca/videos/demo-0b6f11aa-720p.mp4', srcSd: 'http://media.stayonthetangent.ca/videos/demo-0b6f11aa-720p.mp4' },
      { src: 'https://example.com/videos/demo-0b6f11aa-720p.mp4', srcSd: 'https://example.com/videos/demo-0b6f11aa-720p.mp4' },
      { srcSd: undefined },
      { srcSd: '/media/videos/demo-720p.mp4' },
      { youtubeId: 'abc' },
    ]
    for (const video of bad) {
      expect(() => applyVideoOverrides(fixture(), [override({}, video)]), JSON.stringify(video)).toThrow(/media host/)
    }
    const other = `${MEDIA_VIDEOS_URL}demo-other-720p.mp4`
    expect(() => applyVideoOverrides(fixture(), [override({}, { src: other, srcSd: other })])).toThrow(/must be .*demo-0b6f11aa-720p\.mp4/)
  })

  it('refuses a new video with no length', () => {
    expect(() => applyVideoOverrides(fixture(), [override({ anchors: [[0, 0], [100, 0]] }, { durationSec: 0 })])).toThrow(/no length/)
  })
})

describe('the video overrides in the course', () => {
  it('each replaces a ready lesson of the course, once', () => {
    const ids = videoOverrides.map((o) => o.lessonId)
    expect(new Set(ids).size).toBe(ids.length)
    const lessons = mcv4u.units.flatMap((u) => u.lessons)
    for (const o of videoOverrides) {
      const l = lessons.find((x) => x.id === o.lessonId)
      expect(l?.status, o.lessonId).toBe('ready')
      expect(l?.video, o.lessonId).toBe(o.video)
    }
  })

  it('fit a real recorded lesson (quotient rule)', () => {
    const quotient = mcv4u.units.flatMap((u) => u.lessons).find((l) => l.id === 'mcv4u.u2.quotient-rule')
    const video = quotient?.video
    expect(video).toBeDefined()
    if (!quotient || !video || videoOverrides.some((o) => o.lessonId === quotient.id)) return
    const src = `${MEDIA_VIDEOS_URL}quotient-rule-0b6f11aa-720p.mp4`
    const o: VideoOverride = {
      lessonId: quotient.id,
      jobId: '0b6f11aa-1111-4222-8333-444455556666',
      createdAt: 1_790_000_000_000,
      mediaId: 'quotient-rule-0b6f11aa',
      base: { overrideJobId: null, durationSec: video.durationSec, srcSd: video.srcSd ?? video.src },
      // the same video after a 12 s longer opening: from the first second on, everything is 12 s later
      video: { ...video, src, srcSd: src, durationSec: video.durationSec + 12, chapters: video.chapters.map((c, i) => ({ ...c, t: i === 0 ? 0 : c.t + 12 })) },
      anchors: [
        [0, 0],
        [1, 13],
        ...video.chapters.filter((c) => c.t > 1).map((c): [number, number] => [c.t, c.t + 12]),
        [video.durationSec, video.durationSec + 12],
      ],
      moments: [],
    }
    const out = applyVideoOverrides(mcv4u.units, [o])
    const replaced = out.flatMap((u) => u.lessons).find((l) => l.id === quotient.id)
    expect(replaced?.video).toBe(o.video)
    const before = examples(quotient).map((b) => b.t)
    expect(before.length).toBeGreaterThan(0)
    expect(examples(replaced as Lesson).map((b) => b.t)).toEqual(before.map((t) => (t === undefined ? t : Math.round((t + 12) * 10) / 10)))
  })
})

describe('resumePoint', () => {
  const o = override()
  const current = o.video

  it('resumes nothing when nothing was stored', () => {
    expect(resumePoint(undefined, BASE_VIDEO, undefined)).toBeNull()
    expect(resumePoint(undefined, current, o)).toBeNull()
  })

  it('uses the stored position as it is without an override (as before)', () => {
    expect(resumePoint({ lastPositionSec: 42, durationSec: 100 }, BASE_VIDEO, undefined)).toBe(42)
    expect(resumePoint({ lastPositionSec: 42, durationSec: 101.4 }, BASE_VIDEO, undefined)).toBe(42)
    expect(resumePoint({ lastPositionSec: 42, durationSec: 98.6 }, BASE_VIDEO, undefined)).toBe(42)
    expect(resumePoint({ lastPositionSec: Number.NaN, durationSec: 100 }, BASE_VIDEO, undefined)).toBeNull()
  })

  it('still resumes without an override when the stored length is unknown', () => {
    expect(resumePoint({ lastPositionSec: 42, durationSec: 0 }, BASE_VIDEO, undefined)).toBe(42)
    expect(resumePoint({ lastPositionSec: 42, durationSec: Number.NaN }, BASE_VIDEO, undefined)).toBe(42)
  })

  it('resumes nothing without an override from a video of another length (a removed replacement)', () => {
    expect(resumePoint({ lastPositionSec: 110, durationSec: 120 }, BASE_VIDEO, undefined)).toBeNull()
    expect(resumePoint({ lastPositionSec: 42, durationSec: 101.6 }, BASE_VIDEO, undefined)).toBeNull()
    expect(resumePoint({ lastPositionSec: 42, durationSec: 80 }, BASE_VIDEO, undefined)).toBeNull()
  })

  it('uses the stored position when it was saved on a video as long as the one shown', () => {
    expect(resumePoint({ lastPositionSec: 80, durationSec: 120 }, current, o)).toBe(80)
    expect(resumePoint({ lastPositionSec: 80, durationSec: 120.9 }, current, o)).toBe(80)
  })

  it("maps a position saved on the lesson file's video", () => {
    expect(resumePoint({ lastPositionSec: 20, durationSec: 100 }, current, o)).toBe(25)
    expect(resumePoint({ lastPositionSec: 55, durationSec: 99.2 }, current, o)).toBe(67.5)
    expect(resumePoint({ lastPositionSec: 70, durationSec: 100 }, current, o)).toBeNull() // a moment that is gone
  })

  it('resumes nothing from another video, or when the stored length is unknown', () => {
    expect(resumePoint({ lastPositionSec: 20, durationSec: 150 }, current, o)).toBeNull()
    expect(resumePoint({ lastPositionSec: 20, durationSec: 0 }, current, o)).toBeNull()
    expect(resumePoint({ lastPositionSec: 20, durationSec: Number.NaN }, current, o)).toBeNull()
  })
})
