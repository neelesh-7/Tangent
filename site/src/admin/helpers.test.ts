import { describe, expect, it } from 'vitest'
import type { Course, Lesson } from '../content/types'
import { draftFromExtras, draftFromPair, emptyPairDraft, extrasFromDraft, formatTime, pairsFromDrafts, parseTime, samePairs } from './edit'
import {
  absoluteTime,
  canApprove,
  canEditInputs,
  canReject,
  chunksReceived,
  countOf,
  formatBytes,
  isRouteHash,
  lockedReason,
  normalizeJob,
  parseRoute,
  relativeTime,
  relativeTimePieces,
  routeHash,
  toMs,
} from './jobs'
import { autocutDecisions, jobChecks, renderMatch } from './report'
import { END_OF_UNIT, checkSlug, slotOptions, slugify, unitNumberOf } from './slots'
import { transcriptFromVtt } from './transcript'

describe('transcript from the captions file', () => {
  const vtt = [
    'WEBVTT',
    '',
    '1',
    '00:00:00.000 --> 00:00:04.000',
    'Welcome back calculus students.',
    '',
    '00:00:04.000 --> 00:00:08.000',
    "Today we're taking derivatives",
    'using the quotient rule.',
    '',
    'NOTE a comment',
    '',
    '00:00:08.500 --> 00:00:10.000',
    '<v Speaker>Easy peasy.</v>',
  ].join('\r\n')

  it('turns cues into sentence rows with their start times', () => {
    const rows = transcriptFromVtt(vtt)
    // the second sentence spans two lines of one cue; tags and NOTE blocks are dropped
    expect(rows.map((r) => r.text)).toEqual(['Welcome back calculus students.', "Today we're taking derivatives using the quotient rule.", 'Easy peasy.'])
    expect(rows.map((r) => r.t)).toEqual([0, 4, 8.5])
    expect(rows.map((r) => r.end)).toEqual([4, 8.5, 10])
  })

  it('never throws on junk', () => {
    expect(transcriptFromVtt('')).toEqual([])
    expect(transcriptFromVtt('not a vtt file')).toEqual([])
  })
})

describe('times', () => {
  it('reads seconds, m:ss and h:mm:ss', () => {
    expect(parseTime('83')).toBe(83)
    expect(parseTime(' 83.456 ')).toBe(83.46)
    expect(parseTime('1:23')).toBe(83)
    expect(parseTime('1:23.5')).toBe(83.5)
    expect(parseTime('1:02:03')).toBe(3723)
    expect(parseTime('')).toBeNull()
    expect(parseTime('1:75')).toBeNull()
    expect(parseTime('-3')).toBeNull()
    expect(parseTime('abc')).toBeNull()
  })

  it('writes them back the same way', () => {
    expect(formatTime(7)).toBe('0:07')
    expect(formatTime(83.5)).toBe('1:23.5')
    expect(formatTime(83.25)).toBe('1:23.25')
    expect(formatTime(3725)).toBe('1:02:05')
    for (const t of [0, 7, 59.9, 83.5, 600, 3725.1]) expect(parseTime(formatTime(t))).toBe(t)
  })
})

describe('chapters and callouts', () => {
  it('sorts, drops empty rows and round-trips', () => {
    const result = extrasFromDraft({
      chapters: [
        { t: '1:10', title: ' Example ' },
        { t: '', title: '' },
        { t: '0', title: 'The rule' },
      ],
      callouts: [{ t: '1:20', until: '1:26.5', kind: 'correction', text: 'It should be $4x$.' }],
    })
    expect(result.errors).toEqual([])
    expect(result.extras).toEqual({
      chapters: [
        { t: 0, title: 'The rule' },
        { t: 70, title: 'Example' },
      ],
      callouts: [{ t: 80, until: 86.5, kind: 'correction', text: 'It should be $4x$.' }],
    })
    expect(extrasFromDraft(draftFromExtras(result.extras!)).extras).toEqual(result.extras)
  })

  it('reports every problem', () => {
    const result = extrasFromDraft(
      {
        chapters: [
          { t: 'soon', title: 'A' },
          { t: '0:10', title: '' },
          { t: '9:00', title: 'Too late' },
        ],
        callouts: [{ t: '0:20', until: '0:10', kind: 'key-step', text: 'x' }],
      },
      300,
    )
    expect(result.extras).toBeNull()
    expect(result.errors).toHaveLength(4)
    expect(result.errors.join('\n')).toMatch(/isn't a time[\s\S]*add a title[\s\S]*past the end[\s\S]*end after it starts/)
  })
})

describe('board examples', () => {
  it('builds --job pairs, dropping empty rows', () => {
    const result = pairsFromDrafts([
      { label: " h'(x) ", kind: 'derivative', f: '(2*x+1)/(x**2-3)', answer: '-(2*x**2+2*x+6)/(x**2-3)**2', var: 'x', at: '', order: '', positive: false },
      emptyPairDraft(),
      { label: 'f(2)', kind: 'value', f: 'x**3', answer: '8', var: '', at: '2', order: '', positive: false },
      { label: "y''", kind: 'derivative', f: 'ln(x)', answer: '-1/x**2', var: 'x', at: '', order: '2', positive: true },
    ])
    expect(result.errors).toEqual([])
    expect(result.pairs).toEqual([
      { label: "h'(x)", kind: 'derivative', f: '(2*x+1)/(x**2-3)', answer: '-(2*x**2+2*x+6)/(x**2-3)**2', var: 'x' },
      { label: 'f(2)', kind: 'value', f: 'x**3', answer: '8', var: 'x', at: '2' },
      { label: "y''", kind: 'derivative', f: 'ln(x)', answer: '-1/x**2', var: 'x', order: 2, positive: true },
    ])
    expect(result.pairs!.map(draftFromPair)[2]).toMatchObject({ order: '2', positive: true })
    expect(samePairs(result.pairs!, [...result.pairs!])).toBe(true)
  })

  it('reports missing parts and limits', () => {
    const result = pairsFromDrafts([
      { label: '', kind: 'derivative', f: 'x', answer: '', var: 'xy', at: '', order: '9', positive: false },
      { label: 'long', kind: 'equal', f: 'x'.repeat(301), answer: 'x', var: 'x', at: '1', order: '', positive: false },
    ])
    expect(result.pairs).toBeNull()
    expect(result.errors.join('\n')).toMatch(/add a label[\s\S]*the answer[\s\S]*one letter[\s\S]*1 to 5[\s\S]*longer than 300[\s\S]*clear "at"/)
    const many = Array.from({ length: 51 }, (_, i) => ({ ...emptyPairDraft(), label: `#${i}`, f: 'x', answer: 'x', kind: 'equal' as const }))
    expect(pairsFromDrafts(many).errors).toEqual(['At most 50 examples (there are 51).'])
  })
})

describe('report.json', () => {
  const checkReport = {
    version: 1,
    ok: false,
    job: {
      pairs: 2,
      passed: 1,
      failed: 1,
      results: [
        { index: 0, label: "h'(x)", ok: true, how: 'symbolic', expected: '2*x', answer: '2*x' },
        { index: 1, label: "P'(x)", ok: false, expected: '15*x**4 + 6*x**2 - 1', answer: '15*x**4 - 3*x**2', message: "P'(x): 15*x**4 - 3*x**2 is not 15*x**4 + 6*x**2 - 1" },
      ],
    },
  }

  it('finds the SymPy results under answers, or the job block itself', () => {
    for (const report of [{ answers: checkReport }, { checkAnswers: checkReport.job }, checkReport]) {
      const checks = jobChecks(report)
      expect(checks).toMatchObject({ passed: 1, failed: 1, error: null })
      expect(checks?.checks[1]).toMatchObject({ label: "P'(x)", ok: false, expected: '15*x**4 + 6*x**2 - 1' })
    }
    expect(jobChecks({ answers: { job: { file: 'a.json', error: 'bad input' } } })).toMatchObject({ checks: [], error: 'bad input' })
    expect(jobChecks({ autocut: {} })).toBeNull()
    expect(jobChecks(null)).toBeNull()
  })

  it('reads the autocut decisions with their reasons', () => {
    const report = {
      autocut: {
        decisions: [
          { action: 'trim', clip: 'IMG_1_20MB', in: 0, out: 3.1, reason: 'dead air before the first word' },
          { kind: 'speed', start: 40, end: 52.5, speed: 2, note: 'silence of 12.5 s while writing' },
          'junk',
        ],
      },
    }
    expect(autocutDecisions(report)).toEqual([
      { action: 'trim', clip: 'IMG_1_20MB', start: 0, end: 3.1, speed: null, finalT: null, reason: 'dead air before the first word' },
      { action: 'speed', clip: null, start: 40, end: 52.5, speed: 2, finalT: null, reason: 'silence of 12.5 s while writing' },
    ])
    expect(autocutDecisions({ autocut: { decisions: [{ kind: 'poster', from: null, to: null, finalT: 34.6, reason: 'poster' }] } })).toEqual([
      { action: 'poster', clip: null, start: null, end: null, speed: null, finalT: 34.6, reason: 'poster' },
    ])
    expect(autocutDecisions({ decisions: [] })).toEqual([])
    expect(autocutDecisions({})).toBeNull()
  })

  it("reads how closely the render's transcript matches the edit", () => {
    expect(renderMatch({ rendered: { ratio: 0.1509 } })).toBe(0.1509)
    expect(renderMatch({ rendered: { ratio: 1.5 } })).toBeNull()
    expect(renderMatch({ rendered: {} })).toBeNull()
    expect(renderMatch(null)).toBeNull()
  })
})

describe('jobs', () => {
  it('validates the server JSON and fills defaults', () => {
    expect(normalizeJob(null)).toBeNull()
    expect(normalizeJob({ title: 'no id' })).toBeNull()
    const job = normalizeJob({
      id: 'j1',
      unitId: 'mcv4u.u3',
      slug: 'recap',
      status: 'ready_for_review',
      updatedAt: 1_700_000_000_000,
      createdAt: '2026-11-16T12:00:00Z',
      heartbeatAt: 1_700_000_000,
      upload: { id: 'u1', filename: 'a.MOV', size: 5, chunkSize: 4, chunks: 2, receivedCount: 2, sha256: 'ab' },
      answers: [{ label: 'a', kind: 'value', f: 'x', answer: '2', var: 'x', at: 2 }, 'junk'],
      extras: { chapters: [{ t: 0, title: 'Intro' }, { title: 'no time' }], callouts: [{ t: 1, until: 2, kind: 'weird', text: 'x' }] },
      outputs: ['preview.mp4', 3],
      report: { ok: true },
      log: ['line 1'],
    })!
    expect(job.createdAt).toBe(Date.parse('2026-11-16T12:00:00Z'))
    expect(job.heartbeatAt).toBe(1_700_000_000_000)
    expect(job.answers).toEqual([{ label: 'a', kind: 'value', f: 'x', answer: '2', var: 'x', at: '2' }])
    expect(job.extras).toEqual({ chapters: [{ t: 0, title: 'Intro' }], callouts: [{ t: 1, until: 2, kind: 'correction', text: 'x' }] })
    expect(job.outputs).toEqual(['preview.mp4'])
    expect(job.result).toBeNull()
    expect(job.log).toEqual(['line 1'])
    expect(toMs(undefined)).toBeNull()
  })

  it('knows which actions each status allows', () => {
    expect(canApprove('ready_for_review')).toBe(true)
    expect(canApprove('failed')).toBe(false)
    expect(canReject('failed')).toBe(true)
    expect(canReject('queued')).toBe(true)
    expect(canReject('processing')).toBe(false)
    expect(canReject('published')).toBe(false)
    expect(['uploading', 'queued', 'processing', 'ready_for_review', 'failed'].every(canEditInputs)).toBe(true)
    expect(['approved', 'publishing', 'published', 'rejected'].some(canEditInputs)).toBe(false)
  })

  it('says truthfully why a job can no longer change: a cancelled upload was never reviewed', () => {
    // POST /uploads/:id/cancel leaves the job rejected at step upload_cancelled
    expect(lockedReason('rejected', 'upload_cancelled')).toBe("This job's upload was cancelled")
    expect(lockedReason('rejected', 'rejected')).toBe('This job was rejected')
    expect(lockedReason('rejected', 'rolled-back')).toBe('This job was rolled back')
    for (const status of ['approved', 'publishing', 'published']) expect(lockedReason(status, status)).toBe('This job is past review')
  })

  it('routes by hash', () => {
    expect(parseRoute('#/jobs')).toEqual({ view: 'jobs' })
    expect(parseRoute('#jobs')).toEqual({ view: 'jobs' })
    expect(parseRoute('#/new')).toEqual({ view: 'new' })
    expect(parseRoute('#/jobs/0b6f-11aa')).toEqual({ view: 'job', id: '0b6f-11aa' })
    expect(routeHash({ view: 'job', id: 'abc' })).toBe('#/jobs/abc')
    expect(routeHash({ view: 'jobs' })).toBe('#/jobs')
  })

  it('shows the home for no hash, an empty route and anything unknown', () => {
    for (const hash of ['', '#', '#/', '#/jobs/../x', '#/jobs/', '#/settings', '#/Jobs']) {
      expect(parseRoute(hash)).toEqual({ view: 'home' })
    }
    expect(routeHash({ view: 'home' })).toBe('#/')
    expect(routeHash(parseRoute(routeHash({ view: 'home' })))).toBe('#/')
  })

  it('tells the routes from places in the page', () => {
    for (const hash of ['', '#', '#/', '#/jobs', '#/analytics/lessons?from=2026-11-01']) expect(isRouteHash(hash)).toBe(true)
    for (const hash of ['#main', '#top']) expect(isRouteHash(hash)).toBe(false)
  })

  it('routes Replace a video by hash', () => {
    expect(parseRoute('#/replace')).toEqual({ view: 'replace', lessonId: null })
    expect(parseRoute('#/replace/mcv4u.u2.power-rule')).toEqual({ view: 'replace', lessonId: 'mcv4u.u2.power-rule' })
    expect(parseRoute('#/replace/mcv4u.u5-5.derivative-of-sine')).toEqual({ view: 'replace', lessonId: 'mcv4u.u5-5.derivative-of-sine' })
    expect(parseRoute('#/replace/')).toEqual({ view: 'home' })
    expect(parseRoute('#/replace/a/b')).toEqual({ view: 'home' })
    expect(parseRoute('#/replace/<script>')).toEqual({ view: 'home' })
    expect(parseRoute(`#/replace/${'a'.repeat(121)}`)).toEqual({ view: 'home' })
    expect(routeHash({ view: 'replace', lessonId: null })).toBe('#/replace')
    expect(routeHash({ view: 'replace', lessonId: 'mcv4u.u2.power-rule' })).toBe('#/replace/mcv4u.u2.power-rule')
  })

  it('routes Analytics by hash, with its tab, lesson and filters', () => {
    expect(parseRoute('#/analytics')).toEqual({ view: 'analytics', tab: 'overview', query: '' })
    expect(parseRoute('#/analytics/lessons')).toEqual({ view: 'analytics', tab: 'lessons', query: '' })
    expect(parseRoute('#/analytics/lesson/mcv4u.u2.power-rule?from=2026-11-01&to=2026-11-17')).toEqual({
      view: 'analytics',
      tab: 'lesson',
      id: 'mcv4u.u2.power-rule',
      query: 'from=2026-11-01&to=2026-11-17',
    })
    expect(parseRoute('#/analytics?from=2026-09-01')).toEqual({ view: 'analytics', tab: 'overview', query: 'from=2026-09-01' })
    expect(parseRoute('#/analytics/tests?unit=mcv4u.u1&source=accounts')).toEqual({ view: 'analytics', tab: 'tests', query: 'unit=mcv4u.u1&source=accounts' })
    // a query with anything unexpected is dropped, the route kept
    expect(parseRoute('#/analytics/site?x=<b>')).toEqual({ view: 'analytics', tab: 'site', query: '' })
    expect(parseRoute('#/analytics/Lessons')).toEqual({ view: 'home' })
    expect(parseRoute('#/analytics/lesson/a/b')).toEqual({ view: 'home' })
    expect(parseRoute('#/analyticsx')).toEqual({ view: 'home' })
    expect(parseRoute('#/new?x=1')).toEqual({ view: 'home' })
    expect(routeHash({ view: 'analytics', tab: 'overview', query: '' })).toBe('#/analytics/overview')
    expect(routeHash({ view: 'analytics', tab: 'lesson', id: 'mcv4u.u2.power-rule', query: 'from=2026-11-01' })).toBe(
      '#/analytics/lesson/mcv4u.u2.power-rule?from=2026-11-01',
    )
    for (const hash of ['#/analytics/accounts', '#/analytics/lesson/mcv4u.u1.chain-rule?from=2026-11-01&to=2026-11-17&source=everyone', '#/replace/mcv4u.u1.chain-rule']) {
      expect(routeHash(parseRoute(hash))).toBe(hash)
    }
  })

  it('counts chunks (and anything else) in the singular for one', () => {
    expect(countOf(1, 'chunk')).toBe('1 chunk')
    expect(countOf(0, 'chunk')).toBe('0 chunks')
    expect(countOf(3, 'chunk')).toBe('3 chunks')
    expect(countOf(1, 'try', 'tries')).toBe('1 try')
    expect(countOf(4, 'try', 'tries')).toBe('4 tries')
    expect(countOf(1200, 'chunk')).toBe('1,200 chunks')
    // any recording up to 32 MiB is one chunk
    expect(chunksReceived(1, 1)).toBe('1 of 1 chunk')
    expect(chunksReceived(0, 1)).toBe('0 of 1 chunk')
    expect(chunksReceived(2, 5)).toBe('2 of 5 chunks')
  })

  it('formats sizes and times', () => {
    expect(formatBytes(1_431_471_070)).toBe('1.33 GB')
    expect(formatBytes(512)).toBe('512 B')
    expect(relativeTime(1000, 1000 + 10_000)).toBe('just now')
    expect(relativeTime(0 + 1, 1 + 5 * 60_000)).toBe('5 min ago')
    expect(relativeTime(null, 0)).toBe('never')
  })

  it('cuts a date over a day old into its date and its time, so a narrow column shows it on two lines', () => {
    // local time, so the words are the same in any time zone
    const at = new Date(2026, 11, 4, 23, 1).getTime()
    const later = at + 2 * 24 * 3_600_000
    expect(relativeTime(at, later)).toBe('Dec 4, 2026, 11:01 p.m.')
    expect(relativeTimePieces(at, later)).toEqual(['Dec 4, 2026,', '11:01 p.m.'])
    expect(relativeTimePieces(at, later).join(' ')).toBe(absoluteTime(at))
    // anything newer, and no time at all, stay one piece
    expect(relativeTimePieces(at, at + 5 * 60_000)).toEqual(['5 min ago'])
    expect(relativeTimePieces(at, at + 3 * 3_600_000)).toEqual(['3 h ago'])
    expect(relativeTimePieces(null, later)).toEqual(['never'])
  })
})

describe('slots and slugs', () => {
  const lesson = (id: string, slug: string, status: Lesson['status']): Lesson => ({ id, slug, title: slug, summary: '', status, skills: [] })
  const course = {
    id: 'mcv4u',
    slug: 'calculus-and-vectors',
    units: [
      {
        id: 'mcv4u.u1',
        slug: 'derivatives',
        number: 1,
        title: 'Derivatives',
        summary: '',
        lessons: [lesson('mcv4u.u1.first-principles', 'first-principles', 'ready'), lesson('mcv4u.u1.limit-laws', 'limit-laws', 'coming-soon')],
      },
      {
        id: 'mcv4u.u5-5',
        slug: 'trig',
        number: 5.5,
        title: 'Trig',
        summary: '',
        lessons: [lesson('mcv4u.u2.power-rule', 'power-rule', 'ready'), lesson('mcv4u.u5-5.derivative-of-sine', 'derivative-of-sine', 'coming-soon')],
      },
    ],
  } as unknown as Course

  it('offers the coming-soon lessons and the end of the unit', () => {
    expect(slotOptions(course.units[0]).map((s) => [s.value, s.label])).toEqual([
      ['mcv4u.u1.limit-laws', '2. limit-laws (coming soon)'],
      [END_OF_UNIT, 'Add at the end of the unit'],
    ])
    expect(slotOptions(undefined).map((s) => s.value)).toEqual([END_OF_UNIT])
    expect(unitNumberOf('mcv4u.u5-5')).toBe('5-5')
  })

  it('slugifies titles', () => {
    expect(slugify('The Chain Rule Part II: Leibniz Notation')).toBe('the-chain-rule-part-ii-leibniz-notation')
    expect(slugify('Max Volume / Min Surface Area')).toBe('max-volume-min-surface-area')
    expect(slugify('Exponential & Logarithmic Derivatives: Recap')).toBe('exponential-and-logarithmic-derivatives-recap')
    expect(slugify('Dérivée')).toBe('derivee')
    const long = slugify('word '.repeat(30))
    expect(long.length).toBeLessThanOrEqual(60)
    expect(long).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it('checks a slug against the whole course', () => {
    expect(checkSlug(course, 'mcv4u.u1', 'mcv4u.u1.limit-laws', 'limit-laws')).toEqual({ error: null, warning: null })
    expect(checkSlug(course, 'mcv4u.u1', END_OF_UNIT, 'new-lesson')).toEqual({ error: null, warning: null })
    expect(checkSlug(course, 'mcv4u.u1', END_OF_UNIT, '').error).toMatch(/Enter/)
    expect(checkSlug(course, 'mcv4u.u1', END_OF_UNIT, 'Bad Slug').error).toMatch(/lower-case/)
    expect(checkSlug(course, 'mcv4u.u1', END_OF_UNIT, 'a--b').error).toMatch(/lower-case/)
    expect(checkSlug(course, 'mcv4u.u1', END_OF_UNIT, 'a'.repeat(61)).error).toMatch(/60/)
    // a published lesson, even in another unit and under an older id
    expect(checkSlug(course, 'mcv4u.u1', END_OF_UNIT, 'power-rule').error).toMatch(/published/)
    expect(checkSlug(course, 'mcv4u.u1', END_OF_UNIT, 'first-principles').error).toMatch(/published/)
    // a planned lesson of this unit: pick its slot instead
    expect(checkSlug(course, 'mcv4u.u1', END_OF_UNIT, 'limit-laws').error).toMatch(/Slot/)
    // a planned lesson of another unit
    expect(checkSlug(course, 'mcv4u.u1', END_OF_UNIT, 'derivative-of-sine').error).toMatch(/Unit 5.5/)
    // slot chosen, slug changed: allowed, with a warning
    expect(checkSlug(course, 'mcv4u.u1', 'mcv4u.u1.limit-laws', 'limit-laws-2')).toMatchObject({ error: null, warning: expect.stringMatching(/end of the unit/) })
  })
})
