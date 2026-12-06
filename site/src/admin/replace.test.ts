import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { mcv4u } from '../content/mcv4u/course'
import { quotientRule } from '../content/mcv4u/lessons/quotient-rule'
import type { Lesson, Unit } from '../content/types'
import { MEDIA_VIDEOS_URL, applyVideoOverrides, mapVideoTime, type VideoOverride } from '../content/videoOverride'
import { collectVideoMoments, lessonFileOf, notesFollowChapters, type VideoMoments } from '../content/videoMoments'
import {
  CALLOUT_MAX_SEC,
  GONE_NOW_SUFFIX,
  MAX_REPLACE_MOMENTS,
  acceptAllHigh,
  anchorsFromChapters,
  applySameTiming,
  buildReplaceBase,
  extrasFromRetimeDraft,
  initialDraft,
  keepCaptionsProblem,
  liveMediaUrl,
  needsYouCount,
  normalizeReplace,
  normalizeReplaceExtras,
  normalizeRetime,
  playsFrom,
  replaceAvailability,
  replacementWentLive,
  retimeErrors,
  retimeRows,
  rowDraft,
  rowState,
  sameReplaceExtras,
  throughAnchors,
  tidyCalloutText,
  tidyChapterTitle,
  type JobLike,
  type RetimeDraft,
} from './replace'
import { ReplaceVideo, WhatChanges } from './ReplaceVideo'
import type { JobReplace, ReplaceBase, ReplaceExtras, RetimeJson } from './replaceTypes'
import { RetimePanel } from './RetimePanel'
import type { Job } from './types'
import { parsePending, serializePending, type PendingUpload } from './upload'
import { createUploadSession, holdsSlug, pendingFromJob, type UploadSessionDeps } from './uploadSession'

/**
 * The server's own checks (server/admin.ts), so the dashboard is tested against the rules the
 * server applies, not a copy of them: POST /uploads `replaces` (cleanReplace), PUT /extras
 * (cleanExtras, cleanCalloutText) and the approve gate (retimeGaps). Loaded at run time by a path
 * the app's TypeScript project doesn't follow, since the server's node code isn't typed there.
 */
interface ServerChecks {
  cleanReplace(raw: unknown): { base: unknown } | undefined
  cleanExtras(body: unknown, opts?: { replace?: boolean }): ReplaceExtras | undefined
  cleanCalloutText(raw: unknown): string | undefined
  retimeGaps(base: unknown, extras: unknown, opts?: { newDurationSec?: number | null; poster?: 'new' | 'keep' }): string[]
}
const SERVER_ADMIN_MODULE = '../../server/admin.ts'
let serverChecks: Promise<ServerChecks> | null = null
const server = (): Promise<ServerChecks> => (serverChecks ??= import(/* @vite-ignore */ SERVER_ADMIN_MODULE) as Promise<ServerChecks>)

/** LaTeX shown as text: a dollar sign, a command, or a braced power or index. */
const LATEX = /[$\\]|\^\{|_\{/
/** A fraction run straight into a factor, so it reads as something else: "1/3h", "3/2√x", "1/2x³". */
const FRACTION_INTO_FACTOR = /\d\/\d+[\p{L}√(]/u

const JOB_1 = '3f2a9c1b-1111-4111-8111-111111111111'
const JOB_2 = '7c0de4aa-2222-4222-8222-222222222222'

let qrMoments: VideoMoments | null = null
/** collectVideoMoments(quotient rule), once (it samples the practice problems). */
function quotientMoments(): VideoMoments {
  qrMoments ??= collectVideoMoments(quotientRule)
  return qrMoments
}

function quotientBase(override?: VideoOverride, live: Lesson = quotientRule): ReplaceBase {
  return buildReplaceBase({ file: quotientRule, live, override, moments: quotientMoments(), chaptersLocked: notesFollowChapters(quotientRule) })
}

/** The course plan with every lesson as its file writes it (no override applied). */
function fileUnits(): Unit[] {
  return mcv4u.units.map((u) => ({ ...u, lessons: u.lessons.map((l) => lessonFileOf(l.id) ?? l) }))
}

/**
 * A replacement of the quotient rule 12 s longer: every chapter after the first 12 s later, and
 * `gone` (base seconds) left out of the new video.
 */
function shiftedOverride(jobId: string, moments: [number, number | null][], shift = 12): VideoOverride {
  const v = quotientRule.video
  if (!v) throw new Error('the quotient rule has a video')
  const mediaId = `quotient-rule-${jobId.slice(0, 8)}`
  const chapters = v.chapters.map((c) => ({ t: c.t === 0 ? 0 : c.t + shift, title: c.title }))
  return {
    lessonId: quotientRule.id,
    jobId,
    createdAt: 1_763_000_000_000,
    mediaId,
    base: { overrideJobId: null, durationSec: v.durationSec, srcSd: v.srcSd ?? v.src },
    video: {
      ...v,
      src: `${MEDIA_VIDEOS_URL}${mediaId}-720p.mp4`,
      srcSd: `${MEDIA_VIDEOS_URL}${mediaId}-720p.mp4`,
      durationSec: v.durationSec + shift,
      chapters,
      callouts: (v.callouts ?? []).map((c) => ({ ...c, t: c.t + shift, until: c.until + shift })),
    },
    anchors: anchorsFromChapters(v.chapters, chapters, v.durationSec, v.durationSec + shift, true),
    moments,
  }
}

describe('buildReplaceBase', () => {
  it('lists every chapter, notes example, Rewatch moment and callout of the quotient rule, keyed for the server', () => {
    const base = quotientBase()
    const v = quotientRule.video
    expect(base).toMatchObject({
      overrideJobId: null,
      durationSec: v?.durationSec,
      srcSd: '/media/videos/quotient-rule-720p.mp4',
      live: { src: '/media/videos/quotient-rule-720p.mp4', poster: '/media/posters/quotient-rule.jpg', captions: '/media/captions/quotient-rule.vtt' },
      chaptersLocked: true,
    })
    expect(base.chapters).toEqual(v?.chapters)
    expect(base.live.callouts).toEqual(v?.callouts)
    const kinds = (k: string) => base.moments.filter((m) => m.kind === k)
    expect(kinds('chapter').length).toBe(v?.chapters.length)
    expect(kinds('callout').length).toBe(v?.callouts?.length)
    expect(kinds('notes').map((m) => m.key)).toContain('notes:qr-ex-example')
    expect(kinds('rewatch').map((m) => m.key)).toContain('rewatch:30.9')
    // nothing is replaced yet: the video on the site is the lesson file's
    for (const m of base.moments) expect(m.live).toBe(m.base)
    expect(new Set(base.moments.map((m) => m.key)).size).toBe(base.moments.length)
  }, 120_000)

  it('builds a base the server accepts for every live lesson, and its unchanged re-timing passes both approve gates', async () => {
    const { cleanReplace, cleanExtras, retimeGaps } = await server()
    let checked = 0
    for (const unit of mcv4u.units) {
      for (const lesson of unit.lessons) {
        if (lesson.status !== 'ready' || !lesson.video) continue
        checked++
        const file = lessonFileOf(lesson.id)
        expect(file, lesson.id).toBeDefined()
        if (!file) continue
        const base = buildReplaceBase({ file, live: lesson, moments: collectVideoMoments(file), chaptersLocked: notesFollowChapters(file) })
        // POST /uploads takes it (lesson id, paths, keys, labels, callouts, at most 128 KB)
        const cleaned = cleanReplace({ lessonId: lesson.id, mode: 'final', captions: 'new', poster: 'new', base })
        expect(cleaned, lesson.id).toBeDefined()
        expect(base.moments.length, lesson.id).toBeLessThanOrEqual(MAX_REPLACE_MOMENTS)
        // every lesson has Rewatch moments to re-time
        expect(base.moments.some((m) => m.kind === 'rewatch'), lesson.id).toBe(true)
        // the labels the re-timing rows show are plain text: the notes' prompts lose their LaTeX
        // before they are shortened, so none is cut inside its maths
        for (const m of base.moments) expect(m.label, `${lesson.id} ${m.key}`).not.toMatch(LATEX)
        // and their fractions keep their meaning: none runs straight into a factor ("1/3h", "3/2√x")
        for (const m of base.moments) expect(m.label, `${lesson.id} ${m.key}`).not.toMatch(FRACTION_INTO_FACTOR)
        if (lesson.id === 'mcv4u.u2.power-rule') {
          // the callout at 8:19 tells 3/(2√x) from (3/2)√x
          expect(base.moments.find((m) => m.kind === 'callout' && m.label.startsWith('Correction: Read this as'))?.label).toBe(
            'Correction: Read this as 3/(2√x): all of 2√x is in the denominator (it is not (3/2)√x).',
          )
        }

        // the same video again ("Same timing"): the dashboard can save it, the server keeps exactly
        // that, and neither gate holds it back
        const duration = base.live.durationSec
        const rows = retimeRows(base, null)
        const out = extrasFromRetimeDraft(applySameTiming(initialDraft(base, rows, null), rows, base, duration), rows, base, duration)
        if (out.extras === null) throw new Error(`${lesson.id}: ${out.errors.join(' ')}`)
        const kept = cleanExtras(JSON.parse(JSON.stringify(out.extras)), { replace: true })
        expect(kept, lesson.id).toBeDefined()
        expect(sameReplaceExtras(kept, out.extras), lesson.id).toBe(true)
        expect(retimeGaps(cleaned?.base, kept, { newDurationSec: duration, poster: 'new' }), lesson.id).toEqual([])
        expect(retimeErrors(base, out.extras, duration), lesson.id).toEqual([])
      }
    }
    expect(checked).toBeGreaterThanOrEqual(14)
  }, 300_000)

  it('composes with the current replacement: base keys stay the lesson file seconds, live times are the replacement\'s', () => {
    const notesT = quotientMoments().notes[0].t
    const current = shiftedOverride(JOB_1, [
      [notesT, null], // the notes example's moment was left out of the current video
      [30.9, 44],
    ])
    const live = applyVideoOverrides(fileUnits(), [current])
      .flatMap((u) => u.lessons)
      .find((l) => l.id === quotientRule.id)
    if (!live) throw new Error('the quotient rule is in the course')
    const base = quotientBase(current, live)
    expect(base.overrideJobId).toBe(JOB_1)
    // still the lesson file's video
    expect(base.durationSec).toBe(quotientRule.video?.durationSec)
    expect(base.srcSd).toBe('/media/videos/quotient-rule-720p.mp4')
    expect(base.live.src).toBe(`${MEDIA_VIDEOS_URL}quotient-rule-3f2a9c1b-720p.mp4`)
    const rewatch = base.moments.find((m) => m.key === 'rewatch:30.9')
    expect(rewatch).toMatchObject({ base: 30.9, live: 44 })
    const notes = base.moments.find((m) => m.kind === 'notes')
    expect(notes?.base).toBe(notesT)
    expect(notes?.label.endsWith(GONE_NOW_SUFFIX)).toBe(true)
    // its live time is still an estimate through the chapters
    expect(notes?.live).toBe(mapVideoTime({ ...current, moments: [] }, notesT))
    const chapter2 = base.moments.find((m) => m.key === 'chapter:2')
    expect(chapter2).toMatchObject({ base: 30.9, live: 42.9 })

    // the second replacement: retime.json proposes live → new; the extras save base → new
    const retime: RetimeJson = {
      version: 1,
      liveDurationSec: live.video?.durationSec ?? 0,
      newDurationSec: 210,
      coverage: 0.9,
      sameTiming: false,
      moments: [{ key: 'rewatch:30.9', live: 44, proposed: 50, confidence: 'high', matched: 9, oldText: 'identify', newText: 'identify' }],
    }
    const rows = retimeRows(base, retime)
    const goneRow = rows.find((r) => r.kind === 'moment' && r.base === notesT)
    if (!goneRow) throw new Error('the left-out notes example has a row')
    expect(goneRow.goneNow).toBe(true)
    let draft = initialDraft(base, rows, null)
    // a moment the current video left out starts undecided, and needs the admin
    expect(rowDraft(goneRow, draft)).toEqual({ value: '', gone: false })
    expect(rowState(goneRow, '', false)).toBe('needs')
    draft = acceptAllHigh(draft, rows, base, 210)
    draft.moments[goneRow.id] = { value: '', gone: true }
    const out = extrasFromRetimeDraft({ ...draft, chapters: draft.chapters.map((c, i) => ({ ...c, t: String(i === 0 ? 0 : (base.chapters[i]?.t ?? 0) + 15) })), callouts: draft.callouts.map((c) => ({ ...c, gone: true })) }, rows, base, 210)
    if (out.extras === null) throw new Error(out.errors.join('\n'))
    expect(out.extras.moments).toContainEqual([30.9, 50])
    expect(out.extras.moments).toContainEqual([notesT, null])
    // the new override built from them maps the lesson file's 30.9 s straight to 50 s, not through the first replacement
    const next: VideoOverride = {
      ...shiftedOverride(JOB_2, out.extras.moments, 15),
      base: { overrideJobId: JOB_1, durationSec: base.durationSec, srcSd: base.srcSd },
    }
    expect(mapVideoTime(next, 30.9)).toBe(50)
    expect(mapVideoTime(next, notesT)).toBeNull()
    expect(() => applyVideoOverrides(fileUnits(), [next])).not.toThrow()
  }, 120_000)

  it('refuses a lesson without a video', () => {
    expect(() => buildReplaceBase({ file: { ...quotientRule, video: undefined }, live: quotientRule, moments: quotientMoments(), chaptersLocked: true })).toThrow(/no video/)
  })
})

describe('anchors', () => {
  const base = [
    { t: 0, title: 'Intro' },
    { t: 10, title: 'Example' },
    { t: 50, title: 'Wrap-up' },
  ]

  it('pairs the chapters when the notes keep them, then ends on the two lengths', () => {
    const next = [
      { t: 0, title: 'Intro' },
      { t: 12, title: 'Example' },
      { t: 61, title: 'Wrap-up' },
    ]
    expect(anchorsFromChapters(base, next, 80, 95, true)).toEqual([
      [0, 0],
      [10, 12],
      [50, 61],
      [80, 95],
    ])
  })

  it('pairs unchanged chapters even when not locked, and only the ends when they changed', () => {
    const same = base.map((c) => ({ ...c, t: c.t * 2 }))
    expect(anchorsFromChapters(base, same, 80, 160, false)).toHaveLength(4)
    const renamed = [{ t: 0, title: 'All of it' }]
    expect(anchorsFromChapters(base, renamed, 80, 90, false)).toEqual([
      [0, 0],
      [80, 90],
    ])
  })

  it('leaves out pairs that would not increase in both times', () => {
    const next = [
      { t: 0, title: 'Intro' },
      { t: 30, title: 'Example' },
      { t: 25, title: 'Wrap-up' }, // before the previous one
    ]
    expect(anchorsFromChapters(base, next, 80, 90, true)).toEqual([
      [0, 0],
      [10, 30],
      [80, 90],
    ])
  })

  it('interpolates through the anchors, inside the new video, to 0.1 s', () => {
    const anchors: [number, number][] = [
      [0, 0],
      [10, 12],
      [50, 61],
      [80, 95],
    ]
    expect(throughAnchors(anchors, 10, 95)).toBe(12)
    expect(throughAnchors(anchors, 30, 95)).toBe(36.5)
    expect(throughAnchors(anchors, 80, 95)).toBe(94.5)
    expect(throughAnchors(anchors, -3, 95)).toBe(0)
  })
})

describe('re-timing rows and the draft', () => {
  function setup() {
    const base = quotientBase()
    const notesT = quotientMoments().notes[0].t
    const retime: RetimeJson = {
      version: 1,
      liveDurationSec: 188.9,
      newDurationSec: 200.9,
      coverage: 0.87,
      sameTiming: false,
      moments: base.moments.map((m) => ({
        key: m.key,
        live: m.live,
        // the rewatch moment at 30.9 s has no match; the notes example only a weak one
        proposed: m.key === 'rewatch:30.9' ? null : m.live + 12,
        confidence: m.key === 'rewatch:30.9' ? 'none' : m.kind === 'notes' ? 'low' : 'high',
        matched: 6,
        oldText: 'old words',
        newText: 'new words',
      })),
    }
    return { base, notesT, retime, rows: retimeRows(base, retime) }
  }

  it('groups notes and Rewatch moments by base second and attaches the best proposal', () => {
    const { base, rows } = setup()
    expect(rows.filter((r) => r.kind === 'chapter').length).toBe(base.chapters.length)
    expect(rows.filter((r) => r.kind === 'callout').length).toBe(base.live.callouts.length)
    const ids = rows.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    const at309 = rows.find((r) => r.id === 'm:30.9')
    expect(at309?.proposal).toMatchObject({ proposed: null, confidence: 'none' })
    // chapters first, then moments by time, then callouts
    const order = rows.map((r) => r.kind)
    expect(order.indexOf('moment')).toBeGreaterThan(order.lastIndexOf('chapter'))
    expect(order.indexOf('callout')).toBeGreaterThan(order.lastIndexOf('moment'))
  }, 120_000)

  it('starts with nothing decided; Accept all high fills only the confident rows, and callouts keep their length', () => {
    const { base, rows, notesT } = setup()
    const draft = initialDraft(base, rows, null)
    const momentRows = rows.filter((r) => r.kind === 'moment')
    for (const r of momentRows) expect(draft.moments[r.id]).toEqual({ value: '', gone: false })
    expect(draft.chapters.every((c) => c.t === '' && !c.gone)).toBe(true)
    expect(draft.chapters.map((c) => c.title)).toEqual(base.chapters.map((c) => c.title))
    const needsBefore = needsYouCount(rows, draft)
    // 30.9 (no match) and the notes example (low): the rest are high and only "ready"
    expect(needsBefore).toBe(2)

    const after = acceptAllHigh(draft, rows, base, 200.9)
    expect(needsYouCount(rows, after)).toBe(2)
    const notesRow = rows.find((r) => r.kind === 'moment' && r.base === notesT)
    if (!notesRow) throw new Error('the notes example has a row')
    expect(rowState(notesRow, after.moments[notesRow.id].value, false)).toBe('needs')
    const chapter2 = after.chapters[2]
    expect(chapter2.t).toBe('0:42.9')
    const c0 = base.live.callouts[0]
    expect(after.callouts[0]).toMatchObject({ t: '0:12.3', until: '0:19.7' })
    expect(c0).toMatchObject({ t: 0.3, until: 7.7 })
  }, 120_000)

  it('Same timing takes the old times', () => {
    const { base, rows } = setup()
    const draft = applySameTiming(initialDraft(base, rows, null), rows, base, 188.9)
    expect(needsYouCount(rows, draft)).toBe(0)
    expect(draft.moments['m:30.9']).toEqual({ value: '0:30.9', gone: false })
  }, 120_000)

  it('asks about a moment the current replacement left out, even with a confident proposal', () => {
    const notesT = quotientMoments().notes[0].t
    const current = shiftedOverride(JOB_1, [[notesT, null]])
    const live = applyVideoOverrides(fileUnits(), [current])
      .flatMap((u) => u.lessons)
      .find((l) => l.id === quotientRule.id)
    if (!live) throw new Error('the quotient rule is in the course')
    const base = quotientBase(current, live)
    const confident: RetimeJson = {
      version: 1,
      liveDurationSec: 200.9,
      newDurationSec: 200.9,
      coverage: 1,
      sameTiming: true,
      moments: base.moments.map((m) => ({ key: m.key, live: m.live, proposed: m.live, confidence: 'high', matched: 9, oldText: 'a', newText: 'a' })),
    }
    const rows = retimeRows(base, confident)
    const gone = rows.filter((r) => r.goneNow)
    expect(gone.map((r) => r.base)).toEqual([notesT])
    const draft = initialDraft(base, rows, null)
    expect(draft.moments[gone[0].id]).toEqual({ value: '', gone: false })
    // everything else is only "ready"; this one needs a look
    expect(rowState(gone[0], '', false)).toBe('needs')
    expect(needsYouCount(rows, draft)).toBe(1)
    const accepted = acceptAllHigh(draft, rows, base, 200.9)
    expect(accepted.moments[gone[0].id]).toEqual({ value: '', gone: false })
    expect(needsYouCount(rows, accepted)).toBe(1)
    // the same timing as the video on the site now, which leaves it out: it stays out
    const same = applySameTiming(draft, rows, base, 200.9)
    expect(same.moments[gone[0].id]).toEqual({ value: '', gone: true })
    expect(needsYouCount(rows, same)).toBe(0)
    // a saved re-timing without it asks again
    const partial = extrasFromRetimeDraft({ ...accepted, moments: { ...accepted.moments } }, rows, base, 200.9)
    if (partial.extras === null) throw new Error(partial.errors.join('\n'))
    expect(initialDraft(base, rows, partial.extras).moments[gone[0].id]).toEqual({ value: '', gone: false })
  }, 120_000)

  it('reads m:ss.s, seconds and h:mm:ss, and saves notes and Rewatch moments part-way', () => {
    const { base, rows } = setup()
    const draft: RetimeDraft = applySameTiming(initialDraft(base, rows, null), rows, base, 200)
    draft.moments['m:30.9'] = { value: '0:42.9', gone: false }
    const someMoment = rows.find((r) => r.kind === 'moment' && r.id !== 'm:30.9')
    if (!someMoment) throw new Error('a second moment')
    draft.moments[someMoment.id] = { value: '', gone: false } // not decided: left out
    draft.chapters[1] = { ...draft.chapters[1], t: '19.8' }
    draft.chapters[6] = { ...draft.chapters[6], t: '0:02:52.4' }
    draft.posterT = '1:05.5'
    const out = extrasFromRetimeDraft(draft, rows, base, 200)
    if (out.extras === null) throw new Error(out.errors.join('\n'))
    expect(out.extras.moments).toContainEqual([30.9, 42.9])
    expect(out.extras.moments.map(([k]) => k)).not.toContain(someMoment.base)
    expect(out.extras.chapters[1].t).toBe(19.8)
    expect(out.extras.chapters[6].t).toBe(172.4)
    expect(out.extras.posterT).toBe(65.5)
    // sorted by base second
    const keys = out.extras.moments.map(([k]) => k)
    expect(keys).toEqual([...keys].sort((a, b) => a - b))
    // and the approve gate still waits for the undecided moment
    expect(retimeErrors(base, out.extras, 200)).toEqual(['1 moment still needs a time in the new video, or to be marked not in it.'])
  }, 120_000)

  it('refuses what the server or the site would', () => {
    const { base, rows } = setup()
    const ok = applySameTiming(initialDraft(base, rows, null), rows, base, 200)
    const bad = (draft: RetimeDraft) => {
      const out = extrasFromRetimeDraft(draft, rows, base, 200)
      return out.extras === null ? out.errors.join('\n') : ''
    }
    expect(bad(ok)).toBe('')
    expect(bad({ ...ok, moments: { ...ok.moments, 'm:30.9': { value: '1:2x', gone: false } } })).toMatch(/isn't a time/)
    expect(bad({ ...ok, moments: { ...ok.moments, 'm:30.9': { value: '3:30', gone: false } } })).toMatch(/past the end/)
    expect(bad({ ...ok, chapters: ok.chapters.map((c, i) => (i === 3 ? { ...c, t: '' } : c)) })).toMatch(/set where it starts/)
    // the notes follow the chapters: a renamed chapter is refused
    expect(bad({ ...ok, chapters: ok.chapters.map((c, i) => (i === 3 ? { ...c, title: 'Something else' } : c)) })).toMatch(/notes follow the chapters/)
    const long = ok.callouts.map((c, i) => (i === 0 ? { ...c, t: '0:10', until: `0:${10 + CALLOUT_MAX_SEC + 1}` } : c))
    expect(ok.callouts[0].kind).toBe('title')
    expect(bad({ ...ok, callouts: long })).toMatch(/more than 14 s/)
    // a correction may stay while the slip is on the board (the power rule has one of 26.5 s), up to 30 s
    const correction = (until: string) => ok.callouts.map((c, i) => (i === 0 ? { ...c, kind: 'correction' as const, t: '0:01', until } : c))
    expect(bad({ ...ok, callouts: correction('0:17') })).toBe('')
    expect(bad({ ...ok, callouts: correction('0:32') })).toMatch(/more than 30 s/)
    // two callouts on screen at once: the lessons' own tests refuse that
    expect(bad({ ...ok, callouts: correction('0:20') })).toMatch(/Callout 2 \(correction\) starts before the one before it ends/)
    const threeParagraphs = ok.callouts.map((c, i) => (i === 0 ? { ...c, text: 'One.\n\nTwo.\n\nThree.' } : c))
    expect(bad({ ...ok, callouts: threeParagraphs })).toMatch(/more than 2 paragraphs/)
    const undecided = ok.callouts.map((c, i) => (i === 0 ? { ...c, t: '', until: '' } : c))
    expect(bad({ ...ok, callouts: undecided })).toMatch(/set its times/)
    // a callout marked not in the new video is simply left out
    const out = extrasFromRetimeDraft({ ...ok, callouts: ok.callouts.map((c, i) => (i === 0 ? { ...c, gone: true } : c)) }, rows, base, 200)
    expect(out.extras?.callouts.length).toBe(base.live.callouts.length - 1)
  }, 120_000)

  it('starts from the saved re-timing: moments by base second, callouts by their text, left-out ones marked gone', () => {
    const { base, rows } = setup()
    const full = applySameTiming(initialDraft(base, rows, null), rows, base, 200)
    full.callouts[2] = { ...full.callouts[2], gone: true }
    full.moments['m:30.9'] = { value: '', gone: true }
    const out = extrasFromRetimeDraft(full, rows, base, 200)
    if (out.extras === null) throw new Error(out.errors.join('\n'))
    const again = initialDraft(base, rows, out.extras)
    expect(again.moments['m:30.9']).toEqual({ value: '', gone: true })
    const back = extrasFromRetimeDraft(again, rows, base, 200)
    expect(back.extras).toEqual(out.extras)
    const gone = again.callouts.filter((c) => c.gone)
    expect(gone).toHaveLength(1)
    expect(gone[0].liveIndex).toBe(2)
  }, 120_000)
})

describe('retimeErrors (the approve gate)', () => {
  it('asks for a save, then for every notes and Rewatch moment and the locked chapters', () => {
    const base = quotientBase()
    expect(retimeErrors(base, null)).toEqual(['Save the re-timing first.'])
    const empty: ReplaceExtras = { chapters: [], callouts: [], moments: [], posterT: null }
    expect(retimeErrors(base, empty)).toEqual(['Save the re-timing first.'])
    const moments: [number, number | null][] = [
      ...new Set(base.moments.filter((m) => m.kind === 'notes' || m.kind === 'rewatch').map((m) => m.base)),
    ]
      .sort((a, b) => a - b)
      .map((t) => [t, t + 1])
    const complete: ReplaceExtras = { chapters: base.chapters.map((c) => ({ ...c })), callouts: [], moments, posterT: null }
    expect(retimeErrors(base, complete, 200)).toEqual([])
    expect(retimeErrors(base, { ...complete, moments: moments.slice(1) }, 200)[0]).toMatch(/^1 moment still needs/)
    expect(retimeErrors(base, { ...complete, chapters: complete.chapters.slice(1) }, 200)[0]).toMatch(/notes follow the chapters/)
    expect(retimeErrors(base, { ...complete, callouts: [{ t: 1, until: 20, kind: 'title', text: 'Too long' }] }, 200)[0]).toMatch(/more than 14 s/)
    expect(retimeErrors(base, complete, 100).some((e) => /past the end/.test(e))).toBe(true)
  }, 120_000)

  /** The quotient rule re-timed unchanged (Same timing), as a draft and as saved extras. */
  function sameTiming() {
    const base = quotientBase()
    const rows = retimeRows(base, null)
    const draft = applySameTiming(initialDraft(base, rows, null), rows, base, 188.9)
    const out = extrasFromRetimeDraft(draft, rows, base, 188.9)
    if (out.extras === null) throw new Error(out.errors.join('\n'))
    return { base, rows, draft, extras: out.extras }
  }

  /** The override make_video_override.py would write from these extras (chapters, moments, anchors). */
  function overrideFrom(base: ReplaceBase, extras: ReplaceExtras, durationSec: number): VideoOverride {
    const v = quotientRule.video
    if (!v) throw new Error('video')
    const mediaId = `quotient-rule-${JOB_1.slice(0, 8)}`
    const chapters = [...extras.chapters].sort((a, b) => a.t - b.t)
    return {
      lessonId: quotientRule.id,
      jobId: JOB_1,
      createdAt: 1_763_000_000_000,
      mediaId,
      base: { overrideJobId: null, durationSec: base.durationSec, srcSd: base.srcSd },
      video: { ...v, src: `${MEDIA_VIDEOS_URL}${mediaId}-720p.mp4`, srcSd: `${MEDIA_VIDEOS_URL}${mediaId}-720p.mp4`, durationSec, chapters, callouts: extras.callouts },
      anchors: anchorsFromChapters(base.chapters, chapters, base.durationSec, durationSec, base.chaptersLocked),
      moments: extras.moments,
    }
  }

  it('keeps each notes example inside its own chapter, as the publish checks (the quotient rule example at 0:07.8)', () => {
    const { base, rows, draft, extras } = sameTiming()
    const example = base.moments.find((m) => m.key === 'notes:qr-ex-example')
    expect(example?.base).toBe(7.8)
    expect(base.chapters[1].t).toBe(7.8)
    expect(retimeErrors(base, extras, 188.9)).toEqual([])

    // "Use preview time" nudges chapter 1 to 0:07.9: the example (still 0:07.8) would fall in chapter 0
    const nudged: RetimeDraft = { ...draft, chapters: draft.chapters.map((c, i) => (i === 1 ? { ...c, t: '0:07.9' } : c)) }
    const out = extrasFromRetimeDraft(nudged, rows, base, 188.9)
    expect(out.extras).toBeNull()
    expect(out.errors).toContain(
      'The notes example at 0:07.8 on the site now would play from 0:07.8 in the new video, outside its chapter "Example: h(x) = (2x + 1)/(x² − 3)" (0:07.9 to 0:30.9). Move the example\'s time or the chapter\'s start.',
    )
    const saved: ReplaceExtras = { ...extras, chapters: extras.chapters.map((c, i) => (i === 1 ? { ...c, t: 7.9 } : c)) }
    expect(retimeErrors(base, saved, 188.9).join('\n')).toMatch(/notes example at 0:07\.8 on the site now would play from 0:07\.8 in the new video, outside its chapter/)
    // and the override built from it is exactly what videoOverrides.test.ts refuses
    const o = overrideFrom(base, saved, 188.9)
    expect(mapVideoTime(o, 7.8)).toBeLessThan(o.video.chapters[1].t)

    // moving the example with its chapter is fine
    const both: RetimeDraft = { ...nudged, moments: { ...nudged.moments, 'm:7.8': { value: '0:07.9', gone: false } } }
    const fixed = extrasFromRetimeDraft(both, rows, base, 188.9)
    if (fixed.extras === null) throw new Error(fixed.errors.join('\n'))
    expect(retimeErrors(base, fixed.extras, 188.9)).toEqual([])
    const ok = overrideFrom(base, fixed.extras, 188.9)
    expect(mapVideoTime(ok, 7.8)).toBe(ok.video.chapters[1].t)
    // rounding counts: the site shows 0:07.84 as 0:07.8, before a chapter that starts at 0:07.9
    const late: ReplaceExtras = { ...fixed.extras, moments: fixed.extras.moments.map(([k, v]) => [k, k === 7.8 ? 7.84 : v]) }
    expect(retimeErrors(base, late, 188.9).join('\n')).toMatch(/would play from 0:07\.8 in the new video, outside its chapter/)
  }, 120_000)

  it('wants chapters at least 0.1 s apart and inside the new video', () => {
    const { base, rows, draft, extras } = sameTiming()
    const close: RetimeDraft = { ...draft, chapters: draft.chapters.map((c, i) => (i === 2 ? { ...c, t: '0:07.85' } : c)) }
    expect(extrasFromRetimeDraft(close, rows, base, 188.9).errors.join('\n')).toMatch(/less than 0\.1 s apart/)
    const same: RetimeDraft = { ...draft, chapters: draft.chapters.map((c, i) => (i === 2 ? { ...c, t: '0:07.8' } : c)) }
    expect(extrasFromRetimeDraft(same, rows, base, 188.9).errors.join('\n')).toMatch(/Two chapters start at 0:07\.8/)
    // exactly 0.1 s apart is fine
    const tenth: RetimeDraft = { ...draft, chapters: draft.chapters.map((c, i) => (i === 2 ? { ...c, t: '0:07.9' } : c)) }
    expect(extrasFromRetimeDraft(tenth, rows, base, 188.9).errors.join('\n')).not.toMatch(/apart/)
    const savedClose: ReplaceExtras = { ...extras, chapters: extras.chapters.map((c, i) => (i === 2 ? { ...c, t: 7.85 } : c)) }
    expect(retimeErrors(base, savedClose, 188.9).join('\n')).toMatch(/less than 0\.1 s apart/)
    expect(retimeErrors(base, extras, 160).join('\n')).toMatch(/starts at 2:48\.4, past the end/)
  }, 120_000)
})

describe('the dashboard and the server agree', () => {
  it('on the approve gate: whatever the server holds back, the dashboard holds back too', async () => {
    const { cleanReplace, cleanExtras, retimeGaps } = await server()
    const base = quotientBase()
    const serverBase = cleanReplace({ lessonId: quotientRule.id, mode: 'final', captions: 'new', poster: 'new', base })?.base
    expect(serverBase).toBeDefined()
    const rows = retimeRows(base, null)
    const out = extrasFromRetimeDraft(applySameTiming(initialDraft(base, rows, null), rows, base, 200), rows, base, 200)
    if (out.extras === null) throw new Error(out.errors.join('\n'))
    const complete = out.extras
    const variants: [string, ReplaceExtras][] = [
      ['complete', complete],
      ['a Rewatch moment left out', { ...complete, moments: complete.moments.filter(([k]) => k !== 30.9) }],
      ['the notes example left out', { ...complete, moments: complete.moments.filter(([k]) => k !== 7.8) }],
      ['a locked chapter dropped', { ...complete, chapters: complete.chapters.slice(0, -1) }],
      ['a locked chapter renamed', { ...complete, chapters: complete.chapters.map((c, i) => (i === 3 ? { ...c, title: 'Something else' } : c)) }],
      ['a moment past the end', { ...complete, moments: complete.moments.map(([k, v]): [number, number | null] => [k, k === 30.9 ? 205 : v]) }],
      ['a chapter past the end', { ...complete, chapters: complete.chapters.map((c, i) => (i === 6 ? { ...c, t: 202 } : c)) }],
      ['a callout past the end', { ...complete, callouts: [...complete.callouts.slice(0, -1), { t: 201.5, until: 203, kind: 'key-step', text: 'Late' }] }],
    ]
    for (const [name, extras] of variants) {
      const kept = cleanExtras(JSON.parse(JSON.stringify(extras)), { replace: true })
      expect(kept, name).toBeDefined()
      const gaps = retimeGaps(serverBase, kept, { newDurationSec: 200, poster: 'new' })
      const errors = retimeErrors(base, extras, 200)
      if (name === 'complete') {
        expect(gaps, name).toEqual([])
        expect(errors, name).toEqual([])
      } else {
        expect(gaps.length > 0 ? errors.length > 0 : true, `${name}: the server says ${gaps.join('; ')}`).toBe(true)
        expect(errors.length, name).toBeGreaterThan(0)
      }
    }
  }, 120_000)

  it('on text: a pasted hidden character leaves no lasting "unsaved changes"', async () => {
    const { cleanCalloutText, cleanExtras } = await server()
    const texts = [
      'Plain text.',
      'Zero​width and word⁠joiner, bidi ‮mark‬ and BOM﻿.',
      ' \tLeading and trailing\t \n',
      'One.\r\n\r\n\r\n\r\nTwo.',
      'Bell\u0007 and escape\u001B and C1\u0085 gone.',
      'Tabs\tin\tthe middle,  and  spaces at line ends   \nnext line',
      '​\nOnly a hidden line first\n​\n​\nThen this.',
    ]
    for (const t of texts) expect(tidyCalloutText(t), JSON.stringify(t)).toBe(cleanCalloutText(t))
    const titles = ['Intro​', ' Two\twords\nhere ', 'Bidi‪title‬', 'Bell\u0007title']
    for (const t of titles) expect(tidyChapterTitle(t), JSON.stringify(t)).toBe(cleanExtras({ chapters: [{ t: 0, title: t }] }, { replace: true })?.chapters[0]?.title)

    // the draft with the pasted character, saved, then compared with the copy the server sends back
    const { base, rows, draft } = (() => {
      const b = quotientBase()
      const r = retimeRows(b, null)
      return { base: b, rows: r, draft: applySameTiming(initialDraft(b, r, null), r, b, 200) }
    })()
    const pasted: RetimeDraft = { ...draft, callouts: draft.callouts.map((c, i) => (i === 1 ? { ...c, text: `${c.text}​` } : c)) }
    const out = extrasFromRetimeDraft(pasted, rows, base, 200)
    if (out.extras === null) throw new Error(out.errors.join('\n'))
    const back = normalizeReplaceExtras(cleanExtras(JSON.parse(JSON.stringify(out.extras)), { replace: true }))
    expect(sameReplaceExtras(out.extras, back)).toBe(true)
  }, 120_000)
})

describe('the list and the form', () => {
  const lesson = { id: 'mcv4u.u2.quotient-rule', slug: 'quotient-rule' }
  const job = (over: Partial<JobLike>): JobLike => ({
    id: 'j',
    slug: 'quotient-rule',
    status: 'published',
    step: 'published',
    lessonId: lesson.id,
    createdAt: 1,
    updatedAt: 1,
    result: { dryRun: false, commit: 'abc1234' },
    replaces: null,
    ...over,
  })
  // the jobs list sends `replaces` without its base
  const replaces = normalizeReplace({ lessonId: lesson.id, mode: 'final', captions: 'new', poster: 'new', mediaId: 'quotient-rule-3f2a9c1b' })

  it('can replace unless a job holds the slug or a newer replacement than the bundle went live', () => {
    expect(replaceAvailability(lesson, null, [], holdsSlug)).toEqual({ kind: 'ok' })
    // the lesson's own original job, published long ago, is not a replacement
    expect(replaceAvailability(lesson, null, [job({ id: 'old' })], holdsSlug)).toEqual({ kind: 'ok' })
    expect(replaceAvailability(lesson, null, [job({ id: 'open', status: 'ready_for_review', replaces })], holdsSlug)).toEqual({ kind: 'busy', jobId: 'open' })
    expect(replaceAvailability(lesson, null, [job({ id: JOB_1, replaces, createdAt: 5 })], holdsSlug)).toEqual({ kind: 'stale', jobId: JOB_1, rolledBack: false })
    const two = [job({ id: JOB_1, replaces, createdAt: 5 }), job({ id: JOB_2, replaces, createdAt: 9 })]
    expect(replaceAvailability(lesson, JOB_2, two, holdsSlug)).toEqual({ kind: 'ok' })
    expect(replaceAvailability(lesson, JOB_1, two, holdsSlug)).toEqual({ kind: 'stale', jobId: JOB_2, rolledBack: false })
    // a failed (before its push) or rejected replacement frees the slug and never went live
    expect(replaceAvailability(lesson, JOB_2, [...two, job({ id: 'x', status: 'failed', step: 'render', result: null, replaces, createdAt: 12 })], holdsSlug)).toEqual({ kind: 'ok' })
  })

  it('counts what the server counts as live: not a dry run, but a job that failed after its push', () => {
    // worker.py with WORKER_PUBLISH=dry-run ends the job as published, step dry-run, result.dryRun
    const dryRun = job({ id: JOB_1, replaces, step: 'dry-run', result: { dryRun: true }, createdAt: 5 })
    expect(replacementWentLive(dryRun)).toBe(false)
    expect(replacementWentLive({ ...dryRun, step: 'published' })).toBe(false)
    expect(replaceAvailability(lesson, null, [dryRun], holdsSlug)).toEqual({ kind: 'ok' })
    // then the first live replacement can start from the lesson file's video, and is the one after it
    const first = job({ id: JOB_2, replaces, createdAt: 9 })
    expect(replaceAvailability(lesson, null, [dryRun, first], holdsSlug)).toEqual({ kind: 'stale', jobId: JOB_2, rolledBack: false })
    expect(replaceAvailability(lesson, JOB_2, [dryRun, first], holdsSlug)).toEqual({ kind: 'ok' })
    // failed after the push (the commit is on main) or at publish-site: live
    const pushed = job({ id: 'p', status: 'failed', step: 'pushed', result: { dryRun: false, commit: 'abc1234' }, replaces, createdAt: 12 })
    expect(replacementWentLive(pushed)).toBe(true)
    expect(replacementWentLive({ ...pushed, step: 'publish-site', result: null })).toBe(true)
    expect(replaceAvailability(lesson, JOB_2, [dryRun, first, pushed], holdsSlug)).toEqual({ kind: 'stale', jobId: 'p', rolledBack: false })
    // same creation time: the larger id is newer, like ORDER BY created_at DESC, id DESC
    const a = job({ id: 'aaaaaaaa-0000-4000-8000-000000000000', replaces, createdAt: 20 })
    const b = job({ id: 'bbbbbbbb-0000-4000-8000-000000000000', replaces, createdAt: 20 })
    expect(replaceAvailability(lesson, b.id, [a, b], holdsSlug)).toEqual({ kind: 'ok' })
    expect(replaceAvailability(lesson, b.id, [b, a], holdsSlug)).toEqual({ kind: 'ok' })
  })

  it('knows when the replacement the bundle plays was rolled back', () => {
    const rolledBack = job({ id: JOB_1, status: 'rejected', step: 'rolled-back', replaces, createdAt: 5 })
    expect(replaceAvailability(lesson, JOB_1, [rolledBack], holdsSlug)).toEqual({ kind: 'stale', jobId: JOB_1, rolledBack: true })
    // a job no longer in the list (the list holds the newest 100) is left to the server
    expect(replaceAvailability(lesson, JOB_1, [], holdsSlug)).toEqual({ kind: 'ok' })
  })

  it('keeps the current captions only within 1 s of the current length', () => {
    expect(keepCaptionsProblem(188.9, null)).toBeNull()
    expect(keepCaptionsProblem(188.9, 189.8)).toBeNull()
    expect(keepCaptionsProblem(188.9, 190.2)).toMatch(/1\.3 s longer/)
    expect(keepCaptionsProblem(188.9, 150)).toMatch(/39 s shorter/)
  })

  it('knows where a video plays from and its address on the live site', () => {
    const v = quotientRule.video
    if (!v) throw new Error('video')
    expect(playsFrom(v)).toBe('pages')
    expect(playsFrom({ ...v, srcSd: `${MEDIA_VIDEOS_URL}quotient-rule-3f2a9c1b-720p.mp4` })).toBe('media')
    expect(liveMediaUrl('/media/videos/quotient-rule-720p.mp4')).toBe('https://stayonthetangent.ca/media/videos/quotient-rule-720p.mp4')
    expect(liveMediaUrl(`${MEDIA_VIDEOS_URL}x-720p.mp4`)).toBe(`${MEDIA_VIDEOS_URL}x-720p.mp4`)
  })
})

describe('checking the job JSON', () => {
  it('keeps a replacement job\'s replaces, title callouts, moments and poster frame', () => {
    const base = { ...quotientBase(), moments: [{ kind: 'rewatch', key: 'rewatch:30.9', label: 'L', base: 30.9, live: 30.9 }, { kind: 'odd', key: 'x', label: '', base: 1, live: 1 }] }
    const r = normalizeReplace({ lessonId: quotientRule.id, mode: 'raw', captions: 'keep', poster: 'keep', mediaId: 'quotient-rule-3f2a9c1b', base })
    expect(r).toMatchObject({ lessonId: quotientRule.id, mode: 'raw', captions: 'keep', poster: 'keep', mediaId: 'quotient-rule-3f2a9c1b' })
    expect(r?.base.moments).toEqual([{ kind: 'rewatch', key: 'rewatch:30.9', label: 'L', base: 30.9, live: 30.9 }])
    expect(r?.base.live.callouts.some((c) => c.kind === 'title')).toBe(true)
    expect(normalizeReplace(null)).toBeNull()
    expect(normalizeReplace({ lessonId: '' })).toBeNull()
    // a jobs list may leave the base out: the job still names its lesson
    expect(normalizeReplace({ lessonId: quotientRule.id, mode: 'final', mediaId: 'm' })).toMatchObject({
      lessonId: quotientRule.id,
      base: { overrideJobId: null, moments: [], chapters: [] },
    })

    const extras = normalizeReplaceExtras({
      chapters: [{ t: 0, title: 'Intro' }],
      callouts: [{ t: 0.3, until: 7.7, kind: 'title', text: 'T' }],
      moments: [[7.8, 9.1], [30.9, null], ['bad', 1]],
      posterT: 12.5,
    })
    expect(extras).toEqual({
      chapters: [{ t: 0, title: 'Intro' }],
      callouts: [{ t: 0.3, until: 7.7, kind: 'title', text: 'T' }],
      moments: [
        [7.8, 9.1],
        [30.9, null],
      ],
      posterT: 12.5,
    })
    expect(normalizeReplaceExtras({ chapters: [] })).toEqual({ chapters: [], callouts: [], moments: [], posterT: null })
  }, 120_000)

  it('reads retime.json', () => {
    const r = normalizeRetime({
      version: 1,
      liveDurationSec: 188.9,
      newDurationSec: 200.9,
      coverage: 1.4,
      sameTiming: true,
      moments: [
        { key: 'chapter:1', live: 7.8, proposed: 19.8, confidence: 'high', matched: 8, oldText: 'a', newText: 'a' },
        { key: 'rewatch:30.9', live: 30.9, proposed: null, confidence: 'high', matched: 0 },
        { live: 1 },
      ],
    })
    expect(r?.coverage).toBe(1)
    expect(r?.sameTiming).toBe(true)
    expect(r?.moments).toHaveLength(2)
    // no proposal means no confidence, whatever the file says
    expect(r?.moments[1]).toMatchObject({ proposed: null, confidence: 'none', oldText: '', newText: '' })
    expect(normalizeRetime({})).toBeNull()
  })
})

describe('a replacement upload in this tab', () => {
  const pending: PendingUpload = {
    uploadId: 'u-1',
    jobId: 'j-1',
    filename: 'quotient-rule-final.mp4',
    size: 10,
    lastModified: 1,
    chunkSize: 4,
    chunks: 3,
    title: 'The Quotient Rule',
    startedAt: 2,
    replaceLessonId: quotientRule.id,
  }

  it('remembers which lesson it replaces across a reload, and drops a malformed lesson id', () => {
    expect(parsePending(serializePending(pending))).toEqual(pending)
    const { replaceLessonId: _id, ...plain } = pending
    expect(parsePending(serializePending(plain))).toEqual(plain)
    expect(parsePending(JSON.stringify({ v: 1, ...pending, replaceLessonId: 'not a lesson/../x' }))).toEqual(plain)
  })

  it('a job page continuing it knows the lesson too', () => {
    const file = { name: 'quotient-rule-final.mp4', size: 10, lastModified: 1, slice: (a: number, b: number) => new Blob([new Uint8Array(b - a)]) }
    const upload = { id: 'u-1', filename: 'x', ext: '.mp4', size: 10, chunkSize: 4, chunks: 3, receivedCount: 0, sha256: null }
    expect(pendingFromJob({ id: 'j-1', title: 'T', createdAt: 2, replaces: { lessonId: quotientRule.id } }, upload, file)?.replaceLessonId).toBe(quotientRule.id)
    expect(pendingFromJob({ id: 'j-1', title: 'T', createdAt: 2, replaces: null }, upload, file)).not.toHaveProperty('replaceLessonId')
  })

  it('names the lesson in the pending upload and in the finished state', async () => {
    let saved: PendingUpload | null = null
    const deps: UploadSessionDeps = {
      createUpload: async () => ({ uploadId: 'u-1', jobId: 'j-1', chunkSize: 4, chunks: 3 }),
      uploadState: async () => ({ received: [], chunks: 3, chunkSize: 4, size: 10, status: 'uploading' }),
      completeUpload: async () => ({}),
      cancelUpload: async () => {},
      putChunk: async () => {},
      sleep: async () => {},
      loadPending: () => null,
      savePending: (p) => {
        saved = p
      },
      now: () => 0,
    }
    const session = createUploadSession(deps)
    const file = { name: 'quotient-rule-final.mp4', size: 10, lastModified: 1, slice: (a: number, b: number) => new Blob([new Uint8Array(b - a)]) }
    const seen: (string | undefined)[] = []
    session.subscribe(() => seen.push(session.getSnapshot().pending?.replaceLessonId))
    const replaces = { lessonId: quotientRule.id, mode: 'final' as const, captions: 'new' as const, poster: 'keep' as const, base: quotientBase() }
    await session.start({ filename: file.name, size: 10, unitId: 'mcv4u.u1', slug: 'quotient-rule', title: 'The Quotient Rule', summary: 'S.', replaces }, file)
    expect(seen).toContain(quotientRule.id)
    expect(session.getSnapshot().phase).toEqual({ kind: 'done', jobId: 'j-1', title: 'The Quotient Rule', replaceLessonId: quotientRule.id })
    expect(saved).toBeNull()
  }, 120_000)
})

// A server render of each page, so a page that throws while rendering, or loses what it must show,
// fails here. Effects don't run on the server: no jobs list, no proposals and no preview are loaded.
describe('the pages render', () => {
  const noop = () => {}
  const text = (html: string) =>
    html
      .replace(/<[^>]+>/g, ' ')
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')

  it('Replace a video lists every live lesson by unit, with its length and where it plays from', () => {
    const page = text(renderToStaticMarkup(createElement(ReplaceVideo, { lessonId: null, onAuthLost: noop })))
    const ready = mcv4u.units.flatMap((u) => u.lessons.filter((l) => l.status === 'ready' && l.video))
    expect(ready.length).toBeGreaterThanOrEqual(14)
    for (const l of ready) expect(page, l.id).toContain(l.title)
    expect(page).toContain('Unit 1:')
    expect(page).toContain('GitHub Pages')
    expect(page).toMatch(/Course as of (commit|this dashboard build)/)
    expect(page.match(/\bReplace\b/g)?.length ?? 0).toBeGreaterThanOrEqual(ready.length)
    expect(page).not.toMatch(/—/)
  })

  it('a lesson\'s form asks the three required choices, with what stays and what changes', () => {
    const page = text(renderToStaticMarkup(createElement(ReplaceVideo, { lessonId: quotientRule.id, onAuthLost: noop })))
    expect(page).toContain(`Replace the video of ${quotientRule.title}`)
    for (const words of ['What kind of file is it?', 'Finished video, used as is', 'Raw recording, cut automatically', 'Make new captions', 'Keep the current captions', 'A frame of the new video', 'Keep the current poster', 'Upload and queue']) {
      expect(page, words).toContain(words)
    }
    // the moments are collected after the first paint
    expect(page).toContain('Finding everything that points into the video')
    const missing = text(renderToStaticMarkup(createElement(ReplaceVideo, { lessonId: 'mcv4u.u9.not-a-lesson', onAuthLost: noop })))
    expect(missing).toContain('Lesson not found')

    const withClock: VideoMoments = { ...quotientMoments(), clockTimes: [{ where: 'Callout at 10:23', text: 'The slip at 10:49 is fixed here.', times: ['10:49'] }] }
    const changes = text(renderToStaticMarkup(createElement(WhatChanges, { moments: withClock, base: quotientBase(), captions: null, poster: 'keep' })))
    expect(changes).toContain('These stay')
    expect(changes).toContain('These change')
    expect(changes).toContain(`${quotientRule.video?.chapters.length} chapters: new start times (their titles stay: the notes follow them)`)
    expect(changes).toContain('Poster: kept as it is')
    expect(changes).toContain('Captions: your choice below')
    expect(changes).toMatch(/Callout at 10:23 \(10:49\)/)

    // a text with maths in it reads as plain maths, not LaTeX without its dollar signs
    const withMaths: VideoMoments = {
      ...quotientMoments(),
      clockTimes: [{ where: 'Callout at 2:10', text: 'At 2:40 the board has $\\frac{dy}{dx} = e^{3x^{2}}$.', times: ['2:40'] }],
    }
    const mathsChanges = text(renderToStaticMarkup(createElement(WhatChanges, { moments: withMaths, base: quotientBase(), captions: null, poster: 'keep' })))
    expect(mathsChanges).toContain('At 2:40 the board has dy/dx = e^(3x²).')
    expect(mathsChanges).not.toMatch(LATEX)
  }, 120_000)

  /** A replacement job of the quotient rule, waiting for review, as the job page passes it. */
  function replacementJob(base: ReplaceBase, saved: ReplaceExtras | null): { job: Job; replaces: JobReplace } {
    const replaces: JobReplace = { lessonId: quotientRule.id, mode: 'final', captions: 'new', poster: 'new', base, mediaId: `quotient-rule-${JOB_2.slice(0, 8)}` }
    const job: Job = {
      id: JOB_2,
      unitId: 'mcv4u.u1',
      slug: quotientRule.slug,
      title: quotientRule.title,
      summary: quotientRule.summary,
      status: 'ready_for_review',
      step: 'retime',
      createdAt: 1_763_000_000_000,
      updatedAt: 1_763_000_000_000,
      heartbeatAt: null,
      upload: null,
      answers: [],
      extras: { chapters: [], callouts: [] },
      outputs: ['preview.mp4', 'poster.jpg', 'captions.vtt', 'retime.json'],
      report: null,
      result: { durationSec: 188.9 },
      lessonId: quotientRule.id,
      note: null,
      log: null,
      replaces,
      replaceExtras: saved,
    }
    return { job, replaces }
  }

  it('the re-timing panel lists every chapter, moment and callout, and what still needs the admin', () => {
    const base = quotientBase()
    const { job, replaces } = replacementJob(base, null)
    const props = { job, replaces, editable: true, onSave: async () => {}, onAuthLost: noop, onState: noop }
    const html = renderToStaticMarkup(createElement(RetimePanel, props))
    const page = text(html)
    const rows = retimeRows(base, null)
    // nothing decided and no proposals loaded: every row needs the admin
    expect(page).toContain(`${rows.length} rows need you.`)
    for (const c of base.chapters) expect(page).toContain(c.title)
    expect(page).toContain('Examples in the notes and Rewatch links')
    expect(page).toContain('Callout 1')
    expect(page).toContain('Needs a look')
    expect(page).toContain('Not saved yet')
    // the live video by its full address on the site (any host's dashboard can show it), and the preview
    expect(html).toContain('src="https://stayonthetangent.ca/media/videos/quotient-rule-720p.mp4"')
    expect(html).toContain(`/api/admin/jobs/${JOB_2}/`)
    expect(page).toContain('Frame of the new video')
    expect(page).not.toMatch(/—/)

    // a complete saved re-timing: nothing needs the admin, nothing unsaved
    const draft = applySameTiming(initialDraft(base, rows, null), rows, base, 188.9)
    const out = extrasFromRetimeDraft(draft, rows, base, 188.9)
    if (out.extras === null) throw new Error(out.errors.join('\n'))
    const done = replacementJob(base, out.extras)
    const savedPage = text(renderToStaticMarkup(createElement(RetimePanel, { ...props, job: done.job, replaces: done.replaces })))
    expect(savedPage).toContain('Nothing needs you.')
    expect(savedPage).not.toContain('Unsaved changes')
    expect(savedPage).not.toContain('Not saved yet')
  }, 120_000)

  it('the re-timing panel says truthfully why its times are locked: a cancelled upload, not past review', () => {
    const { job, replaces } = replacementJob(quotientBase(), null)
    // without React's <!-- --> between the reason and the rest of the sentence
    const page = (patch: Partial<Job>) =>
      text(
        renderToStaticMarkup(
          createElement(RetimePanel, { job: { ...job, ...patch }, replaces, editable: false, onSave: async () => {}, onAuthLost: noop, onState: noop }),
        ).replace(/<!-- -->/g, ''),
      )
    const cancelled = page({ status: 'rejected', step: 'upload_cancelled' })
    expect(cancelled).toContain("This job's upload was cancelled, so its times can't change.")
    expect(cancelled).not.toContain('past review')
    expect(page({ status: 'published', step: 'published' })).toContain("This job is past review, so its times can't change.")
  }, 120_000)

  it("the re-timing panel counts its rows, not the worker's moments: a notes example and a Rewatch link at one time share a row", () => {
    // as on the number e's lesson: 46 moments, 5 of its times holding a notes example and a Rewatch link, so 41 rows
    const quotient = quotientBase()
    const t = 50
    const base: ReplaceBase = {
      ...quotient,
      moments: [
        ...quotient.moments,
        { kind: 'notes', key: 'notes:shared', label: 'An example', base: t, live: t },
        { kind: 'rewatch', key: `rewatch:${t}`, label: 'A Rewatch link', base: t, live: t },
      ],
    }
    const rows = retimeRows(base, null)
    expect(rows.length).toBe(base.moments.length - 1)
    const { job, replaces } = replacementJob(base, null)
    const page = text(
      renderToStaticMarkup(createElement(RetimePanel, { job, replaces, editable: true, onSave: async () => {}, onAuthLost: noop, onState: noop })).replace(
        /<!-- -->/g,
        '',
      ),
    )
    expect(page).toContain(`${rows.length} rows need you.`)
    expect(page).not.toContain('moments need you')
  }, 120_000)

  it('the re-timing panel offers the new video only once there is one, and promises a rejected job nothing', () => {
    const { job, replaces } = replacementJob(quotientBase(), null)
    const page = (patch: Partial<Job>, editable: boolean) =>
      text(
        renderToStaticMarkup(
          createElement(RetimePanel, { job: { ...job, ...patch }, replaces, editable, onSave: async () => {}, onAuthLost: noop, onState: noop }),
        ).replace(/<!-- -->/g, ''),
      )
    // queued: no preview and no proposals yet, so one player and nothing that reads the new video;
    // the rows wait for it with the admin, rather than ask for them now
    const queued = page({ status: 'queued', step: 'queued', outputs: [], result: null }, true)
    expect(queued).toContain('No proposals yet: the worker writes them, with the new video, once it has processed the upload. Set the new times then.')
    expect(queued).toContain('No preview yet. The worker uploads it when processing finishes.')
    expect(queued).not.toContain('two players')
    expect(queued).not.toContain('Use preview time')
    expect(queued).not.toContain('Play the new video from')
    expect(queued).toMatch(/\d+ rows to set once the new video arrives\./)
    for (const ask of ['need you', 'Needs you', 'Needs a look']) expect(queued).not.toContain(ask)
    expect(queued).toContain('Not set')
    // ready for review: the preview's controls are there, and the rows ask for the admin
    const ready = page({}, true)
    expect(ready).toContain('Use preview time')
    expect(ready).toContain('"Use preview time" copies where this video is paused.')
    expect(ready).toMatch(/\d+ rows need you\./)
    expect(ready).toContain('Needs you')
    expect(ready).not.toContain('Not set')

    // rejected while queued: says why there is nothing, and nothing is left for the admin
    const nothingAsked = ['No proposals yet', 'No preview yet', 'need you', 'Needs you', 'Check the time', 'Needs a look', 'Use preview time']
    const rejected = page({ status: 'rejected', step: 'rejected', outputs: [], result: null, updatedAt: Date.now() }, false)
    expect(rejected).toContain('No proposals: this job was rejected before the worker got that far.')
    expect(rejected).toContain('No preview: this job was rejected before the worker got that far.')
    for (const promise of nothingAsked) expect(rejected).not.toContain(promise)
    expect(rejected).toContain('Not set')
    // over 30 days later it still never had any files: no word of the server deleting them
    const neverOld = page({ status: 'rejected', step: 'rejected', outputs: [], result: null, updatedAt: Date.now() - 31 * 24 * 3_600_000 }, false)
    expect(neverOld).toContain('No preview: this job was rejected before the worker got that far.')
    expect(neverOld).not.toContain('deleted')
    // processed, then rejected over 30 days ago: the server has deleted its files
    const old = page({ status: 'rejected', step: 'rejected', outputs: [], updatedAt: Date.now() - 31 * 24 * 3_600_000 }, false)
    expect(old).toContain("No preview: the server deleted this job's files 30 days after it was rejected.")
    // rejected at review, with its preview: each row with no time is only "Not set", not a promise to the admin
    const reviewed = page({ status: 'rejected', step: 'rejected', outputs: ['preview.mp4', 'poster.jpg', 'captions.vtt'], updatedAt: Date.now() }, false)
    expect(reviewed).toContain("This job was rejected, so its times can't change.")
    expect(reviewed).toContain('No proposals: the worker made none for this job.')
    for (const promise of nothingAsked) expect(reviewed).not.toContain(promise)
    expect(reviewed).toContain('Not set')
  }, 120_000)

  it('the re-timing panel warns a job the admin must still finish that it has no proposals, and only tells a locked one', () => {
    const { job, replaces } = replacementJob(quotientBase(), null)
    const html = (patch: Partial<Job>, editable: boolean) =>
      renderToStaticMarkup(createElement(RetimePanel, { job: { ...job, ...patch }, replaces, editable, onSave: async () => {}, onAuthLost: noop, onState: noop }))
    // the class list of the notice that says there are no proposals
    const noticeClass = (page: string) => {
      const open = page.lastIndexOf('role="status"', page.indexOf('No proposals:'))
      return page.slice(open, page.indexOf('>', open))
    }
    const outputs = ['preview.mp4', 'poster.jpg', 'captions.vtt']
    const ready = html({ outputs }, true)
    expect(text(ready.replace(/<!-- -->/g, ''))).toContain('No proposals: the worker made none for this job. You can still set every time by hand with the two players.')
    expect(noticeClass(ready)).toContain('bg-warning-soft')
    const rejected = html({ status: 'rejected', step: 'rejected', outputs }, false)
    expect(noticeClass(rejected)).not.toContain('bg-warning-soft')
    expect(noticeClass(rejected)).toContain('bg-surface-2')
  }, 120_000)

  it("the re-timing panel shows a notes example's maths as plain text, also in a label the server kept from before (job b4e4a79d)", () => {
    const quotient = quotientBase()
    // labels as an older dashboard sent them: the prompt's LaTeX kept, and one cut short inside its maths
    const kept = [
      "Example 3: y = e^(3x² + 7x): Find $y'$ for $y = e^{3x^{2}+7x}$ using Leibniz notation.",
      'Find $\\frac{dy}{dx}$ for $y = \\log_{3}\\left(5x^{2} - 2x\\right)$ using Leibniz notation.',
      'Find $y = \\log_{7} e^{x^{5}…',
    ]
    const base: ReplaceBase = {
      ...quotient,
      moments: [
        ...quotient.moments,
        ...kept.map((label, i) => ({ kind: 'notes' as const, key: `notes:old-${i}`, label, base: 60 + i, live: 60 + i })),
      ],
    }
    const { job, replaces } = replacementJob(base, null)
    const page = text(
      renderToStaticMarkup(createElement(RetimePanel, { job, replaces, editable: true, onSave: async () => {}, onAuthLost: noop, onState: noop })).replace(
        /<!-- -->/g,
        '',
      ),
    )
    expect(page).toContain("Example 3: y = e^(3x² + 7x): Find y′ for y = e^(3x²+7x) using Leibniz notation.")
    expect(page).toContain('Find dy/dx for y = log₃(5x² - 2x) using Leibniz notation.')
    expect(page).toContain('Find y = log₇ e^(x⁵)…')
    const at = page.indexOf('Examples in the notes and Rewatch links')
    expect(page.slice(at, page.indexOf('Callouts', at))).not.toMatch(LATEX)
  }, 120_000)

  it('the re-timing panel explains a moment the video on the site now leaves out', () => {
    const notesT = quotientMoments().notes[0].t
    const current = shiftedOverride(JOB_1, [[notesT, null]])
    const live = applyVideoOverrides(fileUnits(), [current])
      .flatMap((u) => u.lessons)
      .find((l) => l.id === quotientRule.id)
    if (!live) throw new Error('the quotient rule is in the course')
    const base = quotientBase(current, live)
    const { job, replaces } = replacementJob(base, null)
    const html = renderToStaticMarkup(createElement(RetimePanel, { job, replaces, editable: true, onSave: async () => {}, onAuthLost: noop, onState: noop }))
    expect(text(html)).toContain('The video on the site now leaves this out')
    // the video on the site now is the current replacement's, on the media host
    expect(html).toContain(`src="${MEDIA_VIDEOS_URL}quotient-rule-3f2a9c1b-720p.mp4"`)
  }, 120_000)
})
