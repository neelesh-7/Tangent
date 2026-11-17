/**
 * JSON shapes of the admin API (Phase C shared contract). Everything the server sends is
 * validated by normalizeJob (jobs.ts) before the UI uses it; a replacement job's `replaces` and
 * its re-timing extras by replace.ts (adminApi adds them).
 */
import type { JobReplace, ReplaceExtras, ReplaceStart } from './replaceTypes'

export type JobStatus =
  | 'uploading'
  | 'queued'
  | 'processing'
  | 'ready_for_review'
  | 'approved'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'rejected'

export type PairKind = 'derivative' | 'equal' | 'value'

/** One board example for `check_answers.py --job` (SymPy syntax, like Problem.meta). */
export interface Pair {
  label: string
  kind: PairKind
  f: string
  answer: string
  var: string
  at?: string
  /** derivative order, 1 to 5 (sent only when above 1) */
  order?: number
  /** treat the variable as positive (helps SymPy with ln and roots) */
  positive?: boolean
}

export interface Chapter {
  /** final-video seconds */
  t: number
  title: string
}

export type CalloutKind = 'correction' | 'key-step'

export interface Callout {
  /** final-video seconds */
  t: number
  until: number
  kind: CalloutKind
  text: string
}

export interface Extras {
  chapters: Chapter[]
  callouts: Callout[]
}

export interface JobUpload {
  id: string
  filename: string
  ext: string
  size: number
  chunkSize: number
  chunks: number
  receivedCount: number
  sha256: string | null
}

export interface Job {
  id: string
  unitId: string
  slug: string
  title: string
  summary: string
  /** a JobStatus, or something newer this build doesn't know */
  status: string
  step: string
  /** ms since the epoch, or null */
  createdAt: number | null
  updatedAt: number | null
  heartbeatAt: number | null
  upload: JobUpload | null
  answers: Pair[]
  extras: Extras
  /** output files present: preview.mp4, poster.jpg, captions.vtt, report.json, render.json */
  outputs: string[]
  /** parsed outputs/report.json */
  report: Record<string, unknown> | null
  /** the worker's last result */
  result: Record<string, unknown> | null
  lessonId: string | null
  note: string | null
  /** detail only: the last 200 log lines */
  log: string[] | null
  /**
   * What a replacement job replaces (null for a new lesson). Filled by adminApi from the job JSON
   * (normalizeReplace); undefined only where a Job is built without it.
   */
  replaces?: JobReplace | null
  /** A replacement job's extras as the server keeps them (title callouts, moments, posterT); null for a new lesson. */
  replaceExtras?: ReplaceExtras | null
}

/** POST /api/admin/uploads */
export interface NewUploadInput {
  filename: string
  size: number
  unitId: string
  slug: string
  title: string
  summary: string
  /** replacing the video of a live lesson (the other fields are then that lesson's current values) */
  replaces?: ReplaceStart
}

export interface NewUpload {
  uploadId: string
  jobId: string
  chunkSize: number
  chunks: number
}

/** GET /api/admin/uploads/:id */
export interface UploadState {
  received: number[]
  chunks: number
  chunkSize: number
  size: number
  status: string
}
