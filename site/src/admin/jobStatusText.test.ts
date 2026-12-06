/**
 * What the job page says about where a job stands (jobStatusText.ts, report.ts' renderWarning): an
 * approved job waits for the worker, a job past processing is promised no preview, results or
 * checks, a dry-run publish never reads as published, and a recording with no speech gets no word
 * about Whisper or sync. Made-up jobs and reports; the job page itself loads its job, so its use of
 * these is checked in its source.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AnswersForm } from './AnswersForm'
import { ExtrasEditor } from './ExtrasEditor'
import { makeJob, replacing } from './home/fixtures'
import jobDetailSource from './JobDetail.tsx?raw'
import jobsListSource from './JobsList.tsx?raw'
import { OUTPUTS_KEPT_MS, answersCheckText, isDryRun, jobStatusInfo, missingWhy, outputsPending, previewCaption, reviewClosedText } from './jobStatusText'
import { StatusBadge } from './parts'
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

describe('a dry-run publish', () => {
  // worker.py with WORKER_PUBLISH=dry-run (the default): published, step dry-run, and a result that
  // names the address the lesson would have (the simulation's job 1b27c079)
  const URL = 'https://stayonthetangent.ca/course/calculus-and-vectors/derivatives/sim-demo-lesson'
  const dry = makeJob('j-1', { status: 'published', step: 'dry-run', result: { stage: 'publishing', dryRun: true, url: URL, stagedMiB: 898.9 } })
  const live = makeJob('j-2', { status: 'published', step: 'published', result: { stage: 'publishing', dryRun: false, url: URL } })

  it('is told apart from a live publish by its step or its result, as the server and replace.ts do', () => {
    expect(isDryRun(dry)).toBe(true)
    expect(isDryRun({ ...dry, step: 'published' })).toBe(true)
    expect(isDryRun({ ...dry, result: null })).toBe(true)
    expect(isDryRun(live)).toBe(false)
  })

  it('reads as a dry run that published nothing in the Review panel and the preview caption', () => {
    expect(reviewClosedText(dry)).toBe('Dry run passed: nothing was published.')
    expect(previewCaption(dry, '1:30')).toBe('The 720p preview, 1:30 long. It was a dry run, so nothing was published.')
    for (const said of [reviewClosedText(dry), previewCaption(dry, '1:30')]) expect(said).not.toMatch(/^Published|was published,/)
    // a live publish reads as before
    expect(reviewClosedText(live)).toBe('Published.')
    expect(previewCaption(live, '1:30')).toBe('The 720p file that was published, 1:30 long.')
  })

  it('its status reads Dry run in the outline tone wherever the admin area names it, not Published in green', () => {
    expect(jobStatusInfo(dry)).toEqual({ label: 'Dry run', tone: 'outline', dryRun: true })
    expect(jobStatusInfo(live)).toEqual({ label: 'Published', tone: 'success', dryRun: false })
    // only a published job: a dry run that failed is still Failed
    expect(jobStatusInfo({ ...dry, status: 'failed' })).toEqual({ label: 'Failed', tone: 'danger', dryRun: false })
    const badge = (job: Job) => renderToStaticMarkup(createElement(StatusBadge, { job }))
    expect(text(badge(dry)).trim()).toBe('Dry run')
    expect(badge(dry)).toContain('border-field')
    expect(badge(dry)).not.toContain('bg-success-soft')
    expect(text(badge(live)).trim()).toBe('Published')
    expect(badge(live)).toContain('bg-success-soft')
    expect(text(badge({ ...dry, status: 'failed' })).trim()).toBe('Failed')
    // the job page's title and both Jobs list layouts pass the whole job, so none can leave the dry run out
    expect(jobDetailSource).toContain('<StatusBadge job={job} />')
    expect(jobsListSource.split('<StatusBadge job={job} />')).toHaveLength(3)
    for (const source of [jobDetailSource, jobsListSource]) expect(source).not.toMatch(/<StatusBadge status=/)
  })

  it('the Status panel links no lesson the dry run never made', () => {
    expect(jobDetailSource).toContain('const dryRun = isDryRun(job)')
    expect(jobDetailSource).toContain('<ResultView result={job.result} dryRun={dryRun} />')
    expect(jobDetailSource).toContain('const url = dryRun ? undefined :')
    expect(jobDetailSource).toContain('{dryRun ? <Notice tone="warning">Dry run: nothing was published.</Notice> : null}')
    expect(jobDetailSource).toContain('{previewCaption(job, ')
  })

  it('30 days on, the files are said to be deleted after the dry run, not after it was published', () => {
    const old = { ...dry, updatedAt: NOW - 31 * DAY }
    expect(missingWhy(old, NOW)).toBe("the server deleted this job's files 30 days after the dry run")
    expect(missingWhy({ ...live, updatedAt: NOW - 31 * DAY }, NOW)).toBe("the server deleted this job's files 30 days after it was published")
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
    expect(previewCaption(job('ready_for_review', 'ready'), '12:35')).toBe('The 720p file that will be published, 12:35 long.')
    expect(previewCaption(job('published', 'published'), null)).toBe('The 720p file that was published.')
    expect(previewCaption(job('rejected'), '12:35')).toBe('The 720p preview, 12:35 long. The job was rejected, so it was not published.')
    expect(previewCaption(job('failed', 'render'), '12:35')).toBe('The 720p preview, 12:35 long.')
    expect(jobDetailSource).not.toContain('The 720p file that will be published{')
  })

  it('the board examples say the worker checks them only while it still will', () => {
    expect(answersCheckText('queued')).toBe('The worker checks these while it processes the recording.')
    expect(answersCheckText('ready_for_review')).toBe('The worker checks these again as it publishes.')
    expect(answersCheckText('approved')).toBe('The worker checks these again as it publishes.')
    for (const ended of ['published', 'rejected', 'failed']) expect(answersCheckText(ended)).toBeNull()
    const intro = (status: string, why: string | null) =>
      text(
        renderToStaticMarkup(
          createElement(AnswersForm, {
            initial: [],
            editable: false,
            lockedWhy: 'This job was rejected',
            checks: null,
            missingWhy: why,
            checkText: answersCheckText(status),
            onSave: async () => {},
          }),
        ),
      )
    // rejected while queued, or its upload cancelled: no word of a check that never comes
    const rejected = intro('rejected', missingWhy(job('rejected'), NOW))
    expect(rejected).not.toContain('The worker checks these')
    expect(rejected).toContain('No SymPy results: this job was rejected before the worker got that far.')
    expect(intro('queued', null)).toContain('constants. The worker checks these while it processes the recording.')
    expect(jobDetailSource).toContain('checkText={answersCheckText(job.status)}')
  })

  it('the chapters and callouts offer Now and Play from only with a preview, and promise one only while it may come', () => {
    const html = (editable: boolean, hasPreview: boolean, why: string | null) =>
      renderToStaticMarkup(
        createElement(ExtrasEditor, {
          initial: { chapters: [{ t: 0, title: 'Start' }], callouts: [{ t: 83, until: 89, kind: 'correction', text: 'A slip' }] },
          editable,
          lockedWhy: 'This job was rejected',
          durationSec: undefined,
          hasPreview,
          missingWhy: why,
          getTime: () => null,
          seek: () => {},
          onSave: async () => {},
        }),
      )
    // the words, with no gap left where a code tag closed ("83 ,")
    const prose = (page: string) => text(page).replace(/ ([,.])/g, '$1')
    // the Now button beside a time (its tooltip)
    const NOW_BUTTON = 'title="Use the preview&#x27;s current time"'
    const ready = html(true, true, 'the worker made none for this job')
    expect(prose(ready)).toContain('Times are in the final video (the preview): type 1:23 or 83, or press Now while the preview is paused at the right moment.')
    expect(ready).toContain(NOW_BUTTON)
    // beside each chapter and callout: play the preview from its time
    for (const at of ['Play from 0:00', 'Play from 1:23']) expect(prose(ready)).toContain(at)
    // processing: the preview may still come, but a Now button now would copy nothing, and Play from would play nothing
    const queued = html(true, false, null)
    expect(prose(queued)).toContain('Times are in the final video: type 1:23 or 83. Once the worker has made the preview, Now copies where it is paused.')
    expect(queued).not.toContain(NOW_BUTTON)
    expect(queued).not.toContain('Play from')
    // rejected or cancelled before the worker got that far: no preview, and none coming
    const rejected = prose(html(false, false, missingWhy(job('rejected', 'upload_cancelled'), NOW)))
    expect(rejected).toContain('Times are in the final video.')
    for (const promise of ['press Now', 'paused', 'Once the worker', 'Play from']) expect(rejected).not.toContain(promise)
    expect(jobDetailSource).toContain("hasPreview={has('preview.mp4')}")
    expect(jobDetailSource).toContain('missingWhy={noOutput}\n            getTime={getTime}')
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

  it("a finished video's report from before the word counts, with no speech, is said to have none (the simulation's job b4e4a79d)", () => {
    // used as uploaded: no autocut word count, and a render check with neither words nor noSpeech
    const finished = {
      autocut: { summary: 'a finished video, used as uploaded (no cuts)', decisions: [] },
      rendered: { ratio: 0, nearCut: 0, cuts: 0, differences: [] },
    }
    expect(renderNoSpeech(finished)).toBe(true)
    expect(renderMatch(finished)).toBeNull()
    expect(renderWarning(finished)).toBe(NO_SPEECH)
    // with speech, the same video re-encoded shares words with the edit, so a low match still warns
    const some = { ...finished, rendered: { ...finished.rendered, ratio: 0.31 } }
    expect(renderNoSpeech(some)).toBe(false)
    expect(renderWarning(some)).toContain('Whisper may have misheard the recording')
    // a report that counts the edit's words and has some keeps the Whisper or sync warning at 0%
    for (const counted of [
      { ...finished, rendered: { ...finished.rendered, words: 640 } },
      { autocut: { words: 812, decisions: [] }, rendered: { ratio: 0, nearCut: 0, cuts: 3, differences: [] } },
    ]) {
      expect(renderNoSpeech(counted)).toBe(false)
      expect(renderWarning(counted)).toContain("The render's transcript matches the edit only 0%.")
    }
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
