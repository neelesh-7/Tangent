/**
 * The real lessons below are read as their files write them, never through the registry
 * (getLesson/allLessons): a video replaced from the admin dashboard changes what the registry gives
 * (lessons/video-overrides/), and the worker runs these tests after writing the override, so a
 * registry value here would refuse every replacement of those lessons.
 */
import { describe, expect, it } from 'vitest'
import { TEASER_END_MARGIN_SEC, TEASER_INTO_CHAPTER_SEC, lessonMedia, mediaStem, teaserStart } from './lessonMedia'
import { chainRule } from './mcv4u/lessons/chain-rule'
import { relatedRatesCartesian } from './mcv4u/lessons/related-rates-cartesian'
import { relatedRatesSpheres } from './mcv4u/lessons/related-rates-circles-spheres-squares'
import type { Lesson, LessonVideo } from './types'
import { MEDIA_VIDEOS_URL, type VideoOverride } from './videoOverride'

const sampleVideo = (over: Partial<LessonVideo> = {}): LessonVideo => ({
  src: '/media/videos/sample.mp4',
  srcSd: '/media/videos/sample-720p.mp4',
  poster: '/media/posters/sample-board.jpg',
  captions: '/media/captions/sample-board.vtt',
  durationSec: 300,
  chapters: [
    { t: 0, title: 'Intro' },
    { t: 20, title: 'What the rule says' },
    { t: 60, title: 'Example 1: y = x²' },
    { t: 120, title: 'Example 2: y = x³' },
  ],
  ...over,
})

const sampleLesson = (video: LessonVideo | undefined, over: Partial<Lesson> = {}): Lesson => ({
  id: 'test.u1.sample-lesson',
  slug: 'sample-lesson',
  title: 'A Sample Lesson',
  summary: 'For the tests.',
  status: 'ready',
  skills: [],
  ...(video ? { video } : {}),
  ...over,
})

/** A replacement 12 s longer than sampleVideo() (the chapters after the intro move by 12 s). */
function replacement(over: Partial<VideoOverride> = {}): VideoOverride {
  const mediaId = 'sample-lesson-3f2a9c1b'
  const file = `${MEDIA_VIDEOS_URL}${mediaId}-720p.mp4`
  return {
    lessonId: 'test.u1.sample-lesson',
    jobId: '3f2a9c1b-1111-4111-8111-111111111111',
    createdAt: 1_763_000_000_000,
    mediaId,
    base: { overrideJobId: null, durationSec: 300, srcSd: '/media/videos/sample-720p.mp4' },
    video: sampleVideo({
      src: file,
      srcSd: file,
      poster: `/media/posters/${mediaId}.jpg`,
      durationSec: 312,
      chapters: sampleVideo().chapters.map((c) => ({ ...c, t: c.t === 0 ? 0 : c.t + 12 })),
    }),
    anchors: [
      [0, 0],
      [20, 32],
      [300, 312],
    ],
    moments: [],
    ...over,
  }
}

describe('lessonMedia', () => {
  it('names a lesson video the site serves by its poster, with a WebP cover and an MP4 teaser', () => {
    expect(lessonMedia(sampleLesson(sampleVideo()))).toEqual({
      stem: 'sample-board',
      poster: '/media/posters/sample-board.jpg',
      cover: '/media/covers/sample-board.webp',
      teaser: '/media/teasers/sample-board.mp4',
    })
  })

  it('uses the poster file name, not the slug (some lessons were renamed)', () => {
    const spheres = relatedRatesSpheres
    expect(spheres.id).toBe('mcv4u.u2.related-rates-circles-spheres-squares')
    expect(spheres.slug).toBe('related-rates-circles-spheres-squares')
    expect(lessonMedia(spheres)).toEqual({
      stem: 'related-rates-spheres',
      poster: '/media/posters/related-rates-spheres.jpg',
      cover: '/media/covers/related-rates-spheres.webp',
      teaser: '/media/teasers/related-rates-spheres.mp4',
    })
  })

  it('gives the same files on the static site, where every lesson plays its 720p file', () => {
    const v = sampleVideo()
    const { srcSd: _sd, ...rest } = v
    expect(lessonMedia(sampleLesson({ ...rest, src: v.srcSd ?? v.src }))).toEqual(lessonMedia(sampleLesson(v)))
  })

  it('falls back to the video file name, then the slug, when there is no poster or no video', () => {
    const { poster: _poster, ...noPoster } = sampleVideo()
    expect(mediaStem(sampleLesson(noPoster))).toBe('sample')
    expect(lessonMedia(sampleLesson(noPoster)).poster).toBe('/media/posters/sample.jpg')
    expect(lessonMedia(sampleLesson(undefined))).toEqual({
      stem: 'sample-lesson',
      poster: '/media/posters/sample-lesson.jpg',
      cover: '/media/posters/sample-lesson.jpg',
      teaser: null,
    })
  })

  it('shows the poster and no teaser for a lesson published from the admin dashboard (media host)', () => {
    const url = 'https://media.stayonthetangent.ca/videos/velocity-and-acceleration-720p.mp4'
    const generated = sampleLesson(sampleVideo({ src: url, srcSd: url, poster: '/media/posters/velocity-and-acceleration.jpg' }), {
      id: 'mcv4u.u2.velocity-and-acceleration',
      slug: 'velocity-and-acceleration',
    })
    expect(lessonMedia(generated)).toEqual({
      stem: 'velocity-and-acceleration',
      poster: '/media/posters/velocity-and-acceleration.jpg',
      cover: '/media/posters/velocity-and-acceleration.jpg',
      teaser: null,
    })
  })

  it('names a replaced video by its media id, with a new poster or the one it kept', () => {
    const o = replacement()
    expect(lessonMedia(sampleLesson(o.video))).toEqual({
      stem: 'sample-lesson-3f2a9c1b',
      poster: '/media/posters/sample-lesson-3f2a9c1b.jpg',
      cover: '/media/posters/sample-lesson-3f2a9c1b.jpg',
      teaser: null,
    })
    const kept = sampleLesson({ ...o.video, poster: '/media/posters/sample-board.jpg' })
    expect(lessonMedia(kept)).toEqual({
      stem: 'sample-lesson-3f2a9c1b',
      poster: '/media/posters/sample-board.jpg',
      cover: '/media/posters/sample-board.jpg',
      teaser: null,
    })
  })

  it('has no teaser for a YouTube video', () => {
    const media = lessonMedia(sampleLesson(sampleVideo({ youtubeId: 'abcdefghijk' })))
    expect(media.teaser).toBeNull()
    expect(media.cover).toBe(media.poster)
  })
})

describe('teaserStart', () => {
  it('starts 8 s into the first chapter after 0 s whose title starts with "Example"', () => {
    expect(TEASER_INTO_CHAPTER_SEC).toBe(8)
    expect(teaserStart(sampleVideo())).toBe(68)
    const lower = sampleVideo({ chapters: [{ t: 0, title: 'Intro' }, { t: 30.25, title: 'example: a cone' }] })
    expect(teaserStart(lower)).toBe(38.3)
  })

  it('skips an "Example" chapter at 0 s (the intro), then takes the second chapter', () => {
    const v = sampleVideo({
      chapters: [
        { t: 0, title: 'Example: two cars leave an intersection' },
        { t: 17.7, title: 'The same systematic process' },
        { t: 44.5, title: 'Underline the givens and the unknown' },
      ],
    })
    expect(teaserStart(v)).toBe(25.7)
  })

  it('takes the second chapter without an "Example" one, else the first, else 8 s', () => {
    const chapters = [
      { t: 0, title: 'Intro' },
      { t: 20, title: 'What the rule says' },
      { t: 90, title: 'Why it works' },
    ]
    expect(teaserStart(sampleVideo({ chapters }))).toBe(28)
    expect(teaserStart(sampleVideo({ chapters: [{ t: 0, title: 'The whole lesson' }] }))).toBe(8)
    expect(teaserStart(sampleVideo({ chapters: [] }))).toBe(8)
  })

  it('uses teaserT when it is set, rounded to 0.1 s', () => {
    expect(teaserStart(sampleVideo({ teaserT: 205.04 }))).toBe(205)
    expect(teaserStart(sampleVideo({ teaserT: 0 }))).toBe(0)
  })

  it('keeps the 5 s clip inside the video', () => {
    expect(TEASER_END_MARGIN_SEC).toBe(5.5)
    expect(teaserStart(sampleVideo({ teaserT: 299 }))).toBe(294.5)
    expect(teaserStart(sampleVideo({ teaserT: -3 }))).toBe(0)
    expect(teaserStart(sampleVideo({ durationSec: 70.33 }))).toBe(64.8)
    expect(teaserStart(sampleVideo({ durationSec: 4 }))).toBe(0)
  })

  it('maps the lesson file teaserT onto a replaced video, or uses the new chapters when it is gone', () => {
    const file = sampleVideo({ teaserT: 100 })
    expect(teaserStart(replacement().video, { override: replacement(), file })).toBe(112)
    // the replacement sets its own: that one is on its own timeline already
    const own = replacement({ video: { ...replacement().video, teaserT: 40 } })
    expect(teaserStart(own.video, { override: own, file })).toBe(40)
    // that moment is not in the new video: 8 s into the new video's first example
    const gone = replacement({ moments: [[100, null]] })
    expect(teaserStart(gone.video, { override: gone, file })).toBe(80)
    // no teaserT anywhere: the new chapters
    expect(teaserStart(replacement().video, { override: replacement(), file: sampleVideo() })).toBe(80)
  })

  it('starts the videos of the lesson files where the script made their teasers from', () => {
    const at = (lesson: Lesson) => {
      if (!lesson.video) throw new Error(`${lesson.id} has a video`)
      return teaserStart(lesson.video)
    }
    // "Example 1: y = (2x² − 3x)⁵" starts at 100.0 s
    expect(chainRule.id).toBe('mcv4u.u1.chain-rule')
    expect(at(chainRule)).toBe(108)
    // the chapter at 0 s is "Example: two cars leave an intersection"; the second starts at 17.7 s
    expect(relatedRatesCartesian.id).toBe('mcv4u.u2.related-rates-cartesian')
    expect(at(relatedRatesCartesian)).toBe(25.7)
  })
})
