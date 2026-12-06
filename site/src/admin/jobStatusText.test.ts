/**
 * What the job page says about where a job stands (jobStatusText.ts, report.ts' renderWarning): an
 * approved job waits for the worker, a job past processing is promised no preview or results, and a
 * recording with no speech gets no word about Whisper or sync. Made-up jobs and reports; the job
 * page itself loads its job, so its use of these is checked in its source.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AnswersForm } from './AnswersForm'
import { makeJob, replacing } from './home/fixtures'
import jobDetailSource from './JobDetail.tsx?raw'
import { OUTPUTS_KEPT_MS, missingWhy, outputsPending, previewCaption, reviewClosedText } from './jobStatusText'
import { renderMatch, renderNoSpeech, renderWarning } from './report'
import type { Job } from './types'

const DAY = 24 * 3_600_000
const NOW = Date.UTC(2026, 11, 6, 12)
const text = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')

describe('the Review panel while Approve and Reject are closed', () => {
  it('an approved job waits for the worker to pick it up; only a publishing one is being built', () => {
    expect(reviewClosedText(makeJob('j-1', { status: 'approved', step: 'approved' }))).toBe('Approved. Waiting for the worker to pick it up and publish it.')
    expect(reviewClosedText(makeJob('j-1', { status: 'approved', step: 'approved' }))).not.toMatch(/is building|is publishing/)
    expect(reviewClosedText(makeJob('j-1', { status: 'publishing', step: 'publish' }))).toBe('Approved. The worker is building and publishing the lesson.')
    // a replacement builds no lesson: the worker publishes its new video
    expect(reviewClosedText(makeJob('j-1', { status: 'publishing', replaces: replacing('mcv4u.u1.quotient-rule') }))).toBe(
      'Approved. The worker is publishing the new video.',
    )
    expect(reviewClosedText(makeJob('j-1', { status: 'approved', replaces: replacing('mcv4u.u1.quotient-rule') }))).toBe(
      'Approved. Waiting for the worker to pick it up and publish it.',
    )
  })

  it('the other closed states read as before', () => {
    expect(reviewClosedText(makeJob('j-1', { status: 'published' }))).toBe('Published.')
    expect(reviewClosedText(makeJob('j-1', { status: 'rejected', step: 'upload_cancelled' }))).toBe('Rejected.')
    expect(reviewClosedText(makeJob('j-1', { status: 'uploading' }))).toMatch(/^The recording is still uploading\./)
    expect(reviewClosedText(makeJob('j-1', { status: 'processing' }))).toBe('Approve and Reject open once the worker has finished processing (status Ready for review).')
  })

  it('the job page takes its sentence from reviewClosedText', () => {
    expect(jobDetailSource).toContain('{reviewClosedText(job)}')
    expect(jobDetailSource).not.toContain('is building and publishing')
  })
})

describe('a worker output the job does not have', () => {
  // result: the worker's result, which it posts only once it has processed the recording
  const job = (status: string, step = status, endedDaysAgo = 1, result: Job['result'] = null) =>
    makeJob('j-1', { status, step, updatedAt: NOW - endedDaysAgo * DAY, result })
  const PROCESSED = { stage: 'processing', durationSec: 754.2 }

  it('is promised only while the worker has not processed the job', () => {
    for (const status of ['uploading', 'queued', 'processing']) {
      expect(outputsPending(status)).toBe(true)
      expect(missingWhy(job(status), NOW)).toBeNull()
    }
    for (const status of ['ready_for_review', 'approved', 'publishing', 'published', 'failed', 'rejected']) expect(outputsPending(status)).toBe(false)
  })

  it('says why a rejected, cancelled or failed job has none', () => {
    expect(missingWhy(job('rejected'), NOW)).toBe('this job was rejected before the worker got that far')
    expect(missingWhy(job('rejected', 'upload_cancelled'), NOW)).toBe("this job's upload was cancelled before the worker got that far")
    expect(missingWhy(job('failed', 'upload_expired'), NOW)).toBe('the job failed before the worker got that far')
    // published first, so the worker did get that far
    expect(missingWhy(job('rejected', 'rolled-back', 1, { stage: 'publishing', pushed: true }), NOW)).toBe('the worker made none for this job')
    expect(missingWhy(job('ready_for_review', 'ready', 1, PROCESSED), NOW)).toBe('the worker made none for this job')
    // processed, then rejected or failed while publishing: the worker did make its outputs
    expect(missingWhy(job('rejected', 'rejected', 1, PROCESSED), NOW)).toBe('the worker made none for this job')
    expect(missingWhy(job('failed', 'push', 1, PROCESSED), NOW)).toBe('the worker made none for this job')
  })

  it('says the server deleted the files of a job that ended over 30 days ago', () => {
    expect(OUTPUTS_KEPT_MS).toBe(30 * DAY)
    expect(missingWhy(job('rejected', 'rejected', 31, PROCESSED), NOW)).toBe("the server deleted this job's files 30 days after it was rejected")
    expect(missingWhy(job('published', 'published', 31, { stage: 'publishing', pushed: true }), NOW)).toBe(
      "the server deleted this job's files 30 days after it was published",
    )
    // a failed job's files stay (the housekeeping deletes only published and rejected ones)
    expect(missingWhy(job('failed', 'render', 31), NOW)).toBe('the job failed before the worker got that far')
  })

  it('never says a job the worker did not process had files the server deleted', () => {
    // rejected while queued, or its upload cancelled: there never was a preview, captions or results
    expect(missingWhy(job('rejected', 'rejected', 31), NOW)).toBe('this job was rejected before the worker got that far')
    expect(missingWhy(job('rejected', 'upload_cancelled', 31), NOW)).toBe("this job's upload was cancelled before the worker got that far")
    for (const step of ['rejected', 'upload_cancelled']) expect(missingWhy(job('rejected', step, 31), NOW)).not.toContain('deleted')
  })

  it("the SymPy results' place says so on a rejected job, and waits on a queued one", () => {
    const answers = (missingWhy: string | null) =>
      text(
        renderToStaticMarkup(
          createElement(AnswersForm, { initial: [], editable: missingWhy === null, lockedWhy: 'This job was rejected', checks: null, missingWhy, onSave: async () => {} }),
        ),
      )
    const rejected = answers(missingWhy(job('rejected'), NOW))
    expect(rejected).toContain('No SymPy results: this job was rejected before the worker got that far.')
    expect(rejected).not.toContain('once the worker has processed')
    expect(answers(null)).toContain('No SymPy results yet: they appear once the worker has processed the recording.')
  })

  it('the job page words its preview, captions and autocut report by missingWhy', () => {
    expect(jobDetailSource).toContain('const noOutput = missingWhy(job, now)')
    for (const pending of ["'No preview yet. The worker uploads it when processing finishes.'", "'No captions yet.'", "'No autocut report yet.'"]) {
      expect(jobDetailSource).toContain(`noOutput === null ? ${pending}`)
    }
    expect(jobDetailSource).toContain('missingWhy={noOutput}')
  })

  it("the preview's caption promises publishing only while it may still happen", () => {
    expect(previewCaption('ready_for_review', '12:35')).toBe('The 720p file that will be published, 12:35 long.')
    expect(previewCaption('published', null)).toBe('The 720p file that was published.')
    expect(previewCaption('rejected', '12:35')).toBe('The 720p preview, 12:35 long. The job was rejected, so it was not published.')
    expect(previewCaption('failed', '12:35')).toBe('The 720p preview, 12:35 long.')
    expect(jobDetailSource).not.toContain('The 720p file that will be published{')
  })
})

describe("the render check's warning", () => {
  const LOW = "The render's transcript matches the edit only 15%."
  const NO_SPEECH = 'No speech found in the recording: check that it has sound, and watch the whole preview before approving.'

  it('a recording with no speech is said to have none, not that Whisper misheard it or the render lost sync', () => {
    // the simulation's report: a steady tone, so no words in the edit, and Whisper's guesses on the render
    const old = { autocut: { words: 0, decisions: [{ kind: 'keep-all' }] }, rendered: { ratio: 0, nearCut: 0, cuts: 0, differences: [] } }
    expect(renderNoSpeech(old)).toBe(true)
    expect(renderMatch(old)).toBeNull()
    expect(renderWarning(old)).toBe(NO_SPEECH)
    // verify_cuts.py now says so itself
    const now = { autocut: { words: 0 }, rendered: { ratio: null, noSpeech: true, words: 0, nearCut: 0, cuts: 0, differences: [] } }
    expect(renderWarning(now)).toBe(NO_SPEECH)
    for (const report of [old, now]) expect(renderWarning(report)).not.toMatch(/Whisper|sync/)
  })

  it('a low match with speech keeps its warning, and a good one has none', () => {
    const low = { autocut: { words: 812 }, rendered: { ratio: 0.1509, words: 640 } }
    expect(renderNoSpeech(low)).toBe(false)
    expect(renderWarning(low)).toContain(LOW)
    expect(renderWarning(low)).toContain('Whisper may have misheard the recording')
    expect(renderWarning({ autocut: { words: 812 }, rendered: { ratio: 0.97 } })).toBeNull()
    expect(renderWarning(null)).toBeNull()
    // a finished video's report has no autocut word count: only the render check speaks for it
    expect(renderWarning({ autocut: { summary: 'a finished video, used as uploaded (no cuts)', decisions: [] }, rendered: { ratio: 0.99 } })).toBeNull()
  })

  it('the job page shows it only while the job waits for review', () => {
    expect(jobDetailSource).toContain("job.status === 'ready_for_review' ? renderWarning(job.report) : null")
  })
})
