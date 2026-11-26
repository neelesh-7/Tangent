/**
 * The image and clip files that show a lesson on the home page ring (src/components/stage/),
 * docs/REDESIGN.md section 5:
 * - poster: the lesson video's poster, a 1280x720 JPEG in /media/posters/;
 * - cover: a 640x360 WebP of that poster in /media/covers/ (lighter for the ring's textures);
 * - teaser: a 5 s muted 640x360 H.264 clip of the lesson video in /media/teasers/, played on the
 *   card in focus.
 *
 * All three are named by the lesson's media stem: the poster's file name ("related-rates-spheres"
 * for /media/posters/related-rates-spheres.jpg, which is not always the slug). A video that plays
 * from the media host (one replaced or published from the admin dashboard) is named by its media
 * id, the file name of its `${mediaId}-720p.mp4`, like every other file the worker makes for it.
 *
 * scripts/make-teasers.mjs makes the covers and teasers of every published lesson whose video is
 * the lesson file's own, served by the site (/media/videos/), and src/content/teasers.test.ts
 * checks they are all there. A video from the media host has neither yet (the worker does not
 * make them, a follow-up): its cover is its poster and it has no teaser.
 */
import type { Lesson, LessonVideo } from './types'
import { mapVideoTime, type VideoOverride } from './videoOverride'

export interface LessonMedia {
  /** the file name the poster, cover and teaser share, without extension */
  stem: string
  /** the poster JPEG (as the lesson names it) */
  poster: string
  /** the 640x360 WebP cover, or the poster when the lesson has no cover */
  cover: string
  /** the 5 s muted MP4 teaser, or null when the lesson has none */
  teaser: string | null
}

/** A teaser's length in seconds. */
export const TEASER_SEC = 5

/** A teaser starts at least this long before the end of the video (its 5 s, and a little to spare). */
export const TEASER_END_MARGIN_SEC = 5.5

/** Without `teaserT`, a teaser starts this long into its chapter (past the chapter's first words). */
export const TEASER_INTO_CHAPTER_SEC = 8

/** The file name at the end of a path or URL, without query, hash or extension. */
function fileStem(path: string): string {
  const name = path.split(/[?#]/, 1)[0].split('/').pop() ?? ''
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(0, dot) : name
}

/** The video plays from this site's own /media (the lesson file's video). */
function servedBySite(video: LessonVideo): boolean {
  return video.youtubeId === undefined && video.src.startsWith('/media/')
}

/** The video plays from another host by its full URL: the media host (replaced or published from the admin dashboard). */
function fromMediaHost(video: LessonVideo): boolean {
  return video.youtubeId === undefined && /^https?:\/\//.test(video.src)
}

/**
 * The name a lesson's poster, cover and teaser share: for a video from the media host, its media
 * id (the file name of `${mediaId}-720p.mp4`); otherwise the poster's file name, else the video's
 * without "-720p"; for a lesson with no video, its slug.
 */
export function mediaStem(lesson: Lesson): string {
  const v = lesson.video
  if (!v) return lesson.slug
  const fromVideo = fileStem(v.srcSd ?? v.src).replace(/-720p$/, '')
  if (fromMediaHost(v)) return fromVideo || lesson.slug
  return (v.poster ? fileStem(v.poster) : '') || fromVideo || lesson.slug
}

/** The poster, cover and teaser of a lesson (paths on this site); see the top of this file. */
export function lessonMedia(lesson: Lesson): LessonMedia {
  const stem = mediaStem(lesson)
  const poster = lesson.video?.poster ?? `/media/posters/${stem}.jpg`
  const own = lesson.video !== undefined && servedBySite(lesson.video)
  return {
    stem,
    poster,
    cover: own ? `/media/covers/${stem}.webp` : poster,
    teaser: own ? `/media/teasers/${stem}.mp4` : null,
  }
}

/**
 * Where a lesson's teaser starts, in seconds of `video` (the video that plays), rounded to 0.1 s:
 * 1. `video.teaserT` when it is set;
 * 2. for a replaced video (`replaced`: its override and the lesson file's own video), the lesson
 *    file's `teaserT` mapped onto it, unless that moment is not in the new video;
 * 3. otherwise 8 s into the first chapter after 0 s whose title starts with "Example", else into
 *    the second chapter (else the first). A chapter at 0 s is the intro even when it is called
 *    "Example: ..." (the related rates lessons): 8 s in, the teacher is still at the edge of the
 *    frame reading the question out.
 * The start is kept inside [0, durationSec - 5.5], so the 5 s clip ends inside the video.
 */
export function teaserStart(video: LessonVideo, replaced?: { override: VideoOverride; file: LessonVideo }): number {
  let t: number | null = null
  if (Number.isFinite(video.teaserT)) t = video.teaserT as number
  else if (replaced && Number.isFinite(replaced.file.teaserT)) t = mapVideoTime(replaced.override, replaced.file.teaserT as number)
  if (t === null) {
    const chapters = video.chapters
    const chapter = chapters.find((c) => c.t > 0 && /^\s*example/i.test(c.title)) ?? chapters[1] ?? chapters[0]
    t = (chapter?.t ?? 0) + TEASER_INTO_CHAPTER_SEC
  }
  const latest = Math.max(0, Math.floor((video.durationSec - TEASER_END_MARGIN_SEC) * 10 + 1e-6) / 10)
  return Math.min(Math.max(Math.round(t * 10) / 10, 0), latest)
}
