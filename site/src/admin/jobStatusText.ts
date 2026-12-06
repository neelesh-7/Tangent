/**
 * What the job page says about where a job stands: the Review panel's sentence while Approve and
 * Reject are closed, the preview's caption, when the board examples are checked, and what stands in
 * for a worker output the job doesn't have (the preview, its captions, the autocut report, the SymPy
 * results, a replacement's proposed new times). Only a job the worker hasn't processed yet is
 * promised them; any other says why there are none. Also a job's status in a word, for every page
 * that names it. A dry-run publish ends as published, but each text says that nothing was. Pure,
 * unit-tested.
 */
import { lockedReason, statusInfo, type StatusTone } from './jobs'
import type { Job } from './types'

/**
 * How long the server keeps a published or rejected job's outputs once it ended (its updatedAt):
 * FINISHED_JOB_RETENTION_MS in server/uploads.ts, deleted by the hourly housekeeping.
 */
export const OUTPUTS_KEPT_MS = 30 * 24 * 60 * 60 * 1000

/** The worker hasn't processed the job yet, so its outputs may still come. */
export const outputsPending = (status: string): boolean => status === 'uploading' || status === 'queued' || status === 'processing'

/**
 * The publish was a dry run (worker.py with WORKER_PUBLISH=dry-run, the default): the job ends as
 * published, step dry-run, with result.dryRun, but nothing went live. The same test as
 * replacementWentLive in replace.ts and wasDryRun in server/db.ts.
 */
export function isDryRun(job: Pick<Job, 'step' | 'result'>): boolean {
  return job.step === 'dry-run' || job.result?.dryRun === true
}

/**
 * A job's status in a word and a tone, wherever the admin area names it (the badge on the job page
 * and in the Jobs list, the home page's Recent activity): a published dry run reads Dry run in the
 * outline tone, never Published in green.
 */
export function jobStatusInfo(job: Pick<Job, 'status' | 'step' | 'result'>): { label: string; tone: StatusTone; dryRun: boolean } {
  if (job.status === 'published' && isDryRun(job)) return { label: 'Dry run', tone: 'outline', dryRun: true }
  return { ...statusInfo(job.status), dryRun: false }
}

/**
 * Why a job has none of some worker output, as the end of a sentence after "No preview: ", or null
 * while the worker may still make it. A job past processing never gets one: it was rejected or
 * failed before the worker got that far, the server deleted its files 30 days after it ended, or the
 * worker made none.
 */
export function missingWhy(job: Pick<Job, 'status' | 'step' | 'updatedAt' | 'result'>, now: number): string | null {
  const { status, step, updatedAt } = job
  if (outputsPending(status)) return null
  // the worker posts its result only once it has processed the recording (worker.py), so a job
  // without one never had any outputs: not even 30 days later, when the server deleted its files
  const processed = job.result !== null
  if (!processed && status === 'failed') return 'the job failed before the worker got that far'
  // a rolled-back job was published first, so it went through the worker
  if (!processed && status === 'rejected' && step !== 'rolled-back') {
    const why = lockedReason(status, step)
    return `${why.charAt(0).toLowerCase()}${why.slice(1)} before the worker got that far`
  }
  if ((status === 'published' || status === 'rejected') && updatedAt !== null && now - updatedAt > OUTPUTS_KEPT_MS) {
    // a dry run ends as published, but nothing was
    const ended = status === 'published' && isDryRun(job) ? 'the dry run' : `it was ${status}`
    return `the server deleted this job's files 30 days after ${ended}`
  }
  return 'the worker made none for this job'
}

/**
 * The Review panel's sentence while Approve and Reject are both closed. Approved is a queue state:
 * only the worker's claim turns it into publishing (and the sweep puts a publish whose worker went
 * quiet back to approved), so it says the job waits for the worker, not that the worker is at it.
 * A dry-run publish says that nothing was published.
 */
export function reviewClosedText(job: Pick<Job, 'status' | 'step' | 'result' | 'replaces'>): string {
  switch (job.status) {
    case 'published':
      return isDryRun(job) ? 'Dry run passed: nothing was published.' : 'Published.'
    case 'rejected':
      return 'Rejected.'
    case 'approved':
      return 'Approved. Waiting for the worker to pick it up and publish it.'
    case 'publishing':
      return job.replaces ? 'Approved. The worker is publishing the new video.' : 'Approved. The worker is building and publishing the lesson.'
    case 'uploading':
      return 'The recording is still uploading. Approve and Reject open once the worker has processed it; to stop now, cancel the upload above.'
    default:
      return 'Approve and Reject open once the worker has finished processing (status Ready for review).'
  }
}

/** The preview's caption up to its clock, "The 720p file that will be published, 12:35 long.", true to the job's status. */
export function previewCaption(job: Pick<Job, 'status' | 'step' | 'result'>, length: string | null): string {
  const long = length ? `, ${length} long` : ''
  const { status } = job
  if (status === 'published') {
    return isDryRun(job) ? `The 720p preview${long}. It was a dry run, so nothing was published.` : `The 720p file that was published${long}.`
  }
  if (status === 'rejected') return `The 720p preview${long}. The job was rejected, so it was not published.`
  if (status === 'failed') return `The 720p preview${long}.`
  return `The 720p file that will be published${long}.`
}

/**
 * The Board examples intro's last sentence: when the worker checks them with SymPy, true to where
 * the job stands. It checks them while it processes the recording, and again as it publishes (they
 * may change at review); a job that ended or failed gets no more checks, so it says nothing.
 */
export function answersCheckText(status: string): string | null {
  if (outputsPending(status)) return 'The worker checks these while it processes the recording.'
  if (status === 'ready_for_review' || status === 'approved' || status === 'publishing') return 'The worker checks these again as it publishes.'
  return null
}
