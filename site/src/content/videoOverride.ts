import type { Lesson, LessonVideo, NotesBlock, Unit } from './types'

/**
 * A replacement video for a live lesson, re-uploaded from the admin dashboard.
 *
 * media/pipeline/make_video_override.py writes each one to lessons/video-overrides/<slug>.ts and
 * lists them in lessons/video-overrides/index.ts (`videoOverrides`); course.ts applies them with
 * applyVideoOverrides(). The hand-built lesson and skills files are never rewritten, so they keep
 * the times of the lesson file's own video (the "base" timeline): notes examples and Rewatch links
 * are mapped to the new video where they are shown, through mapVideoTime().
 */
export interface VideoOverride {
  lessonId: string
  /** the admin job that made it */
  jobId: string
  createdAt: number
  /** the new file is `${mediaId}-720p.mp4` on the media host */
  mediaId: string
  /** the lesson FILE's video, as it was when the replacement started */
  base: {
    /** the override this one replaced, or null for the first */
    overrideJobId: string | null
    durationSec: number
    srcSd: string
  }
  /** complete; src === srcSd, on MEDIA_VIDEOS_URL */
  video: LessonVideo
  /** base → new seconds: [0, 0] … [base.durationSec, video.durationSec]; strictly increasing in both */
  anchors: [number, number][]
  /** exact base → new seconds, sorted, unique keys; null = not in the new video */
  moments: [number, number | null][]
}

/** Where replaced videos are served from. */
export const MEDIA_VIDEOS_URL = 'https://media.stayonthetangent.ca/videos/'

/** A base time this close to a moment's key takes that moment's value. */
export const MOMENT_MATCH_SEC = 0.05

/** Durations closer than this are the same video (the progress store rescales beyond it). */
export const SAME_DURATION_SEC = 1.5

/** Slack for comparing seconds read back from files. */
const EPS = 1e-6

/** Round to 0.1 s and keep inside [0, durationSec - 0.5]. */
function onNewTimeline(o: VideoOverride, t: number): number {
  const hi = Math.max(0, Math.floor((o.video.durationSec - 0.5) * 10 + EPS) / 10)
  const r = Math.round(t * 10) / 10
  return Math.min(Math.max(r, 0), hi)
}

function interpolate(anchors: readonly (readonly [number, number])[], x: number): number {
  const first = anchors[0]
  const last = anchors[anchors.length - 1]
  if (!first || !last) return x
  if (x <= first[0]) return first[1]
  if (x >= last[0]) return last[1]
  for (let i = 1; i < anchors.length; i++) {
    const [x1, y1] = anchors[i]
    if (x > x1) continue
    const [x0, y0] = anchors[i - 1]
    return y0 + ((x - x0) * (y1 - y0)) / (x1 - x0)
  }
  return last[1]
}

/**
 * A second of the lesson file's video, on the new video's timeline:
 * 1. a moment within ±MOMENT_MATCH_SEC gives its value (the nearest one), which may be null
 *    (not in the new video);
 * 2. otherwise the time is interpolated piecewise-linearly through the anchors;
 * 3. the result is kept inside [0, durationSec - 0.5] and rounded to 0.1 s.
 * Without an override the time comes back unchanged. A time that is not a number gives null.
 */
export function mapVideoTime(o: VideoOverride | undefined, baseSec: number): number | null {
  if (!o) return baseSec
  if (!Number.isFinite(baseSec)) return null
  let best: [number, number | null] | undefined
  for (const m of o.moments) {
    const d = Math.abs(m[0] - baseSec)
    if (d <= MOMENT_MATCH_SEC + EPS && (!best || d < Math.abs(best[0] - baseSec))) best = m
  }
  if (best) return best[1] === null ? null : onNewTimeline(o, best[1])
  return onNewTimeline(o, interpolate(o.anchors, baseSec))
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const same = (a: number, b: number) => Math.abs(a - b) <= EPS

/** The notes follow the video chapter by chapter (a section names its chapter). */
const notesTiedToChapters = (lesson: Lesson): boolean => (lesson.notesDoc ?? []).some((b) => b.kind === 'section' && b.chapter !== undefined)

function check(o: VideoOverride, lesson: Lesson, base: LessonVideo): void {
  const fail = (why: string): never => {
    throw new Error(`video override for ${o.lessonId} (job ${o.jobId}): ${why}`)
  }
  const v = o.video
  if (!v || typeof v !== 'object') fail('it has no video')

  const baseSrcSd = base.srcSd ?? base.src
  if (!o.base || !isNum(o.base.durationSec) || !same(o.base.durationSec, base.durationSec)) {
    fail(`base.durationSec ${o.base?.durationSec} is not the lesson file's ${base.durationSec}; the lesson changed after the replacement started`)
  }
  if (o.base.srcSd !== baseSrcSd) fail(`base.srcSd ${o.base.srcSd} is not the lesson file's ${baseSrcSd}`)

  const file = `${MEDIA_VIDEOS_URL}${o.mediaId}-720p.mp4`
  if (typeof v.src !== 'string' || !v.src.startsWith(MEDIA_VIDEOS_URL) || v.srcSd !== v.src || v.youtubeId !== undefined) {
    fail(`the video must play from the media host (${MEDIA_VIDEOS_URL}), with srcSd equal to src`)
  }
  if (v.src !== file) fail(`the video must be ${file}, not ${v.src}`)

  if (!isNum(v.durationSec) || v.durationSec <= 0) fail('the new video has no length')
  if (!Array.isArray(v.chapters)) fail('the new video has no chapter list')

  if (notesTiedToChapters(lesson)) {
    const want = base.chapters.map((c) => c.title)
    const got = v.chapters.map((c) => c.title)
    if (got.length !== want.length) fail(`the notes follow ${want.length} chapters, but the new video has ${got.length}`)
    want.forEach((title, i) => {
      if (got[i] !== title) fail(`chapter ${i + 1} must stay "${title}" (the notes follow the chapters), not "${got[i]}"`)
    })
  }

  const anchors: unknown = o.anchors
  if (!Array.isArray(anchors) || anchors.length < 2) fail('anchors need at least [0, 0] and [base length, new length]')
  const pairs = anchors as unknown[]
  for (const a of pairs) {
    if (!Array.isArray(a) || a.length !== 2 || !isNum(a[0]) || !isNum(a[1])) fail(`anchor ${JSON.stringify(a)} is not a pair of seconds`)
  }
  const ok = pairs as [number, number][]
  const first = ok[0]
  const last = ok[ok.length - 1]
  if (first[0] !== 0 || first[1] !== 0) fail('the first anchor must be [0, 0]')
  if (!same(last[0], o.base.durationSec) || !same(last[1], v.durationSec)) {
    fail(`the last anchor must be [${o.base.durationSec}, ${v.durationSec}], not [${last[0]}, ${last[1]}]`)
  }
  for (let i = 1; i < ok.length; i++) {
    if (!(ok[i][0] > ok[i - 1][0]) || !(ok[i][1] > ok[i - 1][1])) fail(`anchors must increase strictly in both times (at anchor ${i + 1})`)
  }

  const moments: unknown = o.moments
  if (!Array.isArray(moments)) fail('moments must be a list')
  let prev = -Infinity
  for (const m of moments as unknown[]) {
    if (!Array.isArray(m) || m.length !== 2 || !isNum(m[0]) || !(m[1] === null || isNum(m[1]))) {
      fail(`moment ${JSON.stringify(m)} is not [base seconds, new seconds or null]`)
    }
    const [k, val] = m as [number, number | null]
    if (k < 0 || k > o.base.durationSec + EPS) fail(`moment ${k} is outside the lesson file's video`)
    if (val !== null && (val < 0 || val > v.durationSec + EPS)) fail(`moment ${k} maps to ${val}, outside the new video`)
    if (!(k > prev)) fail(`moments must be sorted with unique times (at ${k})`)
    prev = k
  }
}

/** The lesson with the override's video, and each notes example's `t` mapped (or removed when gone). */
function overridden(lesson: Lesson, o: VideoOverride): Lesson {
  const out: Lesson = { ...lesson, video: o.video }
  if (lesson.notesDoc) {
    out.notesDoc = lesson.notesDoc.map((b): NotesBlock => {
      if (b.kind !== 'example' || b.t === undefined) return b
      const t = mapVideoTime(o, b.t)
      if (t !== null) return { ...b, t }
      const { t: _gone, ...rest } = b
      return rest
    })
  }
  return out
}

/**
 * Puts the replaced videos into the course plan: each override's lesson gets the new video, and
 * its notes examples' times are mapped to it (a moment that is gone loses its `t`, so "Watch it"
 * hides). Practice and skills files are not touched; their times are mapped where they are shown.
 *
 * It throws, so the content tests fail before anything is published, when a lesson is unknown,
 * not ready or has no video; when a lesson is listed twice; when `base` no longer matches the
 * lesson file (its length or 720p file changed); when the notes follow the chapters and the new
 * video's chapter count or titles differ; when the anchors or moments are malformed; or when the
 * video is not on the media host. With no overrides it returns `units` itself, unchanged. The input
 * is never mutated.
 */
export function applyVideoOverrides(units: Unit[], overrides: readonly VideoOverride[]): Unit[] {
  if (overrides.length === 0) return units
  const out = units.map((unit) => ({ ...unit, lessons: [...unit.lessons] }))
  const seen = new Set<string>()
  for (const o of overrides) {
    if (seen.has(o.lessonId)) throw new Error(`video override for ${o.lessonId} is listed twice`)
    seen.add(o.lessonId)
    let found: { unit: Unit; i: number } | undefined
    for (const unit of out) {
      const i = unit.lessons.findIndex((l) => l.id === o.lessonId)
      if (i !== -1) {
        found = { unit, i }
        break
      }
    }
    if (!found) throw new Error(`video override for ${o.lessonId}: no such lesson in the course`)
    const lesson = found.unit.lessons[found.i]
    if (lesson.status !== 'ready') throw new Error(`video override for ${o.lessonId}: the lesson is not ready`)
    if (!lesson.video) throw new Error(`video override for ${o.lessonId}: the lesson has no video`)
    check(o, lesson, lesson.video)
    found.unit.lessons[found.i] = overridden(lesson, o)
  }
  return out
}

/**
 * Where to resume a lesson video, in seconds of the video now shown (`current`), or null to start
 * from the beginning:
 * - without an override (the lesson file's video is shown), the stored position, unless it was
 *   saved on a video of another length: a replacement that was since removed, so its position is
 *   on that video's timeline. A position whose length wasn't known is used as it is, as before;
 * - with one, the stored position when it was saved on a video as long as `current`; mapped from
 *   the lesson file's video when it was saved on one as long as that; otherwise nothing (it was
 *   saved on another video, or its length wasn't known).
 * "As long as" means within SAME_DURATION_SEC. Every lesson file's durationSec is within 0.05 s of
 * its media files (checked when this was written), so a position saved on the lesson's own video
 * always resumes.
 */
export function resumePoint(
  stored: { lastPositionSec: number; durationSec: number } | undefined,
  current: LessonVideo,
  o: VideoOverride | undefined,
): number | null {
  if (!stored || !isNum(stored.lastPositionSec)) return null
  const pos = stored.lastPositionSec
  const d = stored.durationSec
  const known = isNum(d) && d > 0
  if (!o) return known && Math.abs(d - current.durationSec) > SAME_DURATION_SEC ? null : pos
  if (!known) return null
  if (Math.abs(d - current.durationSec) <= SAME_DURATION_SEC) return pos
  if (Math.abs(d - o.base.durationSec) <= SAME_DURATION_SEC) return mapVideoTime(o, pos)
  return null
}
