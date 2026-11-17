/**
 * Replacing a live lesson's video from the admin dashboard: the JSON shapes shared by the
 * dashboard (ReplaceVideo, RetimePanel), the server (POST /uploads `replaces`, PUT /jobs/:id/extras,
 * the approve gate) and the pipeline (worker.py, retime.py, make_video_override.py), which mirror
 * them. See src/content/videoOverride.ts for the override file these end up in.
 *
 * Times: `base` is the lesson file's own video, `live` is what plays on the site now (the file's
 * video, or the current override), `new` is the uploaded replacement.
 */
import type { VideoCallout } from '../content/types'

/** A callout as the lesson file writes it (correction, key step or title). */
export type LessonCallout = VideoCallout

export type ReplaceMomentKind = 'chapter' | 'notes' | 'rewatch' | 'callout'

/** A place in the video that something on the site points at. */
export interface ReplaceMoment {
  kind: ReplaceMomentKind
  /** unique within the job, e.g. `notes:<blockId>` or `rewatch:<base seconds>` */
  key: string
  label: string
  /** seconds in the lesson file's video */
  base: number
  /** seconds in the video that plays now */
  live: number
}

/** The lesson as it stands when the replacement starts (computed by the dashboard from its bundled course). */
export interface ReplaceBase {
  /** the job of the override that plays now, or null when the lesson file's own video plays */
  overrideJobId: string | null
  /** the lesson FILE's video */
  durationSec: number
  srcSd: string
  /** what plays on the site now */
  live: { src: string; poster: string; captions: string; durationSec: number; callouts: LessonCallout[] }
  chapters: { t: number; title: string }[]
  /** the notes follow the chapters, so their count and titles can't change */
  chaptersLocked: boolean
  /** at most 600 */
  moments: ReplaceMoment[]
}

/** The `replaces` block of POST /api/admin/uploads. */
export interface ReplaceStart {
  lessonId: string
  /** 'final': a finished video, used as is; 'raw': a raw recording, cut automatically */
  mode: 'final' | 'raw'
  captions: 'new' | 'keep'
  poster: 'new' | 'keep'
  base: ReplaceBase
}

/** A job's `replaces` in the job JSON (null for a new lesson). `mediaId` is set by the server. */
export interface JobReplace extends ReplaceStart {
  mediaId: string
}

/** A replacement job's extras (PUT /api/admin/jobs/:id/extras). Times are new-video seconds. */
export interface ReplaceExtras {
  chapters: { t: number; title: string }[]
  callouts: LessonCallout[]
  /** [base seconds, new seconds or null (not in the new video)], sorted by base */
  moments: [number, number | null][]
  /** a frame of the new video to use as the poster, or null */
  posterT: number | null
}

/** outputs/retime.json, written by media/pipeline/retime.py. */
export interface RetimeJson {
  version: 1
  liveDurationSec: number
  newDurationSec: number
  /** share of the live captions' words matched in the new ones, 0 to 1 */
  coverage: number
  /** every proposal is the live time itself */
  sameTiming: boolean
  moments: {
    key: string
    live: number
    proposed: number | null
    confidence: 'high' | 'low' | 'none'
    matched: number
    oldText: string
    newText: string
  }[]
}
