/**
 * Replacing a live lesson's video (ReplaceVideo.tsx, RetimePanel.tsx): the base the server and the
 * worker work from, the re-timing rows and the draft behind them, the readiness rule the server's
 * approve gate also applies, and the checks of the job JSON. Pure (no DOM), unit-tested.
 *
 * Three timelines (replaceTypes.ts): `base` is the lesson file's own video (the skills and notes
 * keep its seconds), `live` is what plays on the site now (the file's video or the current
 * override), `new` is the uploaded replacement. retime.json proposes live → new for each moment;
 * the extras saved for the job are new-video seconds, and their `moments` are keyed by base
 * seconds, so a second replacement composes without inverting the first one's map.
 */
import type { Lesson, LessonVideo, VideoChapter } from '../content/types'
import { MEDIA_VIDEOS_URL, MOMENT_MATCH_SEC, mapVideoTime, type VideoOverride } from '../content/videoOverride'
import type { VideoMoments } from '../content/videoMoments'
import { formatTime, parseTime } from './edit'
import { isRecord } from './jobs'
import { mathTextToPlain } from './mathPlain'
import type { JobReplace, LessonCallout, ReplaceBase, ReplaceExtras, ReplaceMoment, ReplaceMomentKind, RetimeJson } from './replaceTypes'

/** The server keeps at most this many moments per replacement. */
export const MAX_REPLACE_MOMENTS = 600
export const LABEL_MAX = 160
export const CHAPTER_TITLE_MAX = 120
/** A key step or title stays on screen at most this long (the content tests' rule). */
export const CALLOUT_MAX_SEC = 14
/**
 * A correction may stay longer, until the slip is fixed on the board (the power rule has one of
 * 26.5 s, the first-principles lesson one of 15 s), but never more than this.
 */
export const CORRECTION_MAX_SEC = 30
export const CALLOUT_TEXT_MAX = 300
/** one or two paragraphs (a blank line between them), like the server's cleanCalloutText */
export const CALLOUT_PARAGRAPHS_MAX = 2
/** "Keep the current captions" only when the new video is this close in length. */
export const KEEP_CAPTIONS_MAX_DIFF_SEC = 1.0
/** Where the live site serves /media/… (absolute, so the API host's own build and local dev show it too). */
export const SITE_ORIGIN = 'https://stayonthetangent.ca'
/** Marks a moment the current replacement left out (its "live" time is then only an estimate). */
export const GONE_NOW_SUFFIX = ' (not in the video now)'
/** Two base times this close are the same moment. */
const SAME_SEC = 0.005
/** Each chapter starts at least this long after the one before (videoOverrides.test.ts). */
export const CHAPTER_GAP_SEC = 0.1

const round1 = (t: number) => Math.round(t * 10) / 10
const round2 = (t: number) => Math.round(t * 100) / 100
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** "1:23.4" (tenths when there are any). */
export const clockText = (sec: number): string => formatTime(round1(sec))

/** Collapses whitespace and shortens to `max` characters with an ellipsis. */
export function shorten(text: string, max = LABEL_MAX): string {
  const s = text.replace(/\s+/g, ' ').trim()
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`
}

/**
 * A moment's label as the re-timing panel shows it: plain text with readable maths ("Find y′ for
 * y = e^(3x²+7x)"), never LaTeX. The notes' prompts and the callouts are content markdown, and
 * labels the server keeps from before this are too (some cut short inside their maths).
 */
export const momentLabel = (label: string): string => mathTextToPlain(label)

/** A site path (/media/…) as the live site's absolute URL; full URLs stay as they are. */
export function liveMediaUrl(path: string): string {
  if (/^https:\/\//.test(path)) return path
  return path.startsWith('/') ? `${SITE_ORIGIN}${path}` : path
}

/** Where a lesson's video plays from on the live site. */
export function playsFrom(video: LessonVideo): 'pages' | 'media' {
  return (video.srcSd ?? video.src).startsWith(MEDIA_VIDEOS_URL) ? 'media' : 'pages'
}

/** The words for a callout kind. */
export const CALLOUT_KIND_WORDS: Record<LessonCallout['kind'], string> = { correction: 'Correction', 'key-step': 'Key step', title: 'Title' }

// ---------------------------------------------------------------------------------------------
// The base, computed by the dashboard from its bundled course when the upload starts

export interface BaseInput {
  /** the lesson as its file writes it (videoMoments.lessonFileOf) */
  file: Lesson
  /** the lesson as the course shows it now (with the current override applied) */
  live: Lesson
  /** the override that plays now, if any */
  override?: VideoOverride
  /** collectVideoMoments(file) */
  moments: VideoMoments
  /** notesFollowChapters(file) */
  chaptersLocked: boolean
}

/**
 * The `base` block of POST /api/admin/uploads `replaces`. Throws (with a sentence to show) when
 * the lesson has no video or more moments than the server keeps.
 */
export function buildReplaceBase({ file, live, override, moments, chaptersLocked }: BaseInput): ReplaceBase {
  const fv = file.video
  const lv = live.video
  if (!fv || !lv) throw new Error('This lesson has no video to replace.')
  // the current override's map; a moment it left out gets an estimate through its anchors
  const withoutMoments = override ? { ...override, moments: [] } : undefined
  const liveOf = (t: number): { live: number; gone: boolean } => {
    const mapped = mapVideoTime(override, t)
    if (mapped !== null) return { live: mapped, gone: false }
    return { live: mapVideoTime(withoutMoments, t) ?? t, gone: true }
  }
  const out: ReplaceMoment[] = []
  const fileChapters = [...fv.chapters].sort((a, b) => a.t - b.t)
  const liveChapters = [...lv.chapters].sort((a, b) => a.t - b.t)
  liveChapters.forEach((c, i) => {
    const same = fileChapters[i]?.title === c.title
    out.push({ kind: 'chapter', key: `chapter:${i}`, label: shorten(c.title), base: same ? fileChapters[i].t : c.t, live: c.t })
  })
  // the notes' prompts and the callouts are content markdown: each label is plain text (momentLabel),
  // shortened after that, so it is never cut inside its maths
  for (const n of moments.notes) {
    const { live: t, gone } = liveOf(n.t)
    const label = shorten(momentLabel(`${n.title}: ${n.prompt}`), LABEL_MAX - (gone ? GONE_NOW_SUFFIX.length : 0)) + (gone ? GONE_NOW_SUFFIX : '')
    out.push({ kind: 'notes', key: `notes:${n.blockId}`, label, base: n.t, live: t })
  }
  for (const r of moments.rewatch) {
    const { live: t, gone } = liveOf(r.t)
    const words = r.labels.length > 0 ? r.labels.join(' / ') : 'Rewatch link'
    const label = shorten(momentLabel(words), LABEL_MAX - (gone ? GONE_NOW_SUFFIX.length : 0)) + (gone ? GONE_NOW_SUFFIX : '')
    out.push({ kind: 'rewatch', key: `rewatch:${round2(r.t)}`, label, base: r.t, live: t })
  }
  const liveCallouts = [...(lv.callouts ?? [])].sort((a, b) => a.t - b.t)
  liveCallouts.forEach((c, i) => {
    out.push({ kind: 'callout', key: `callout:${i}`, label: shorten(momentLabel(`${CALLOUT_KIND_WORDS[c.kind]}: ${c.text}`)), base: c.t, live: c.t })
  })
  if (out.length > MAX_REPLACE_MOMENTS) {
    throw new Error(`This lesson has ${out.length} moments to re-time, more than the ${MAX_REPLACE_MOMENTS} the server keeps.`)
  }
  return {
    overrideJobId: override?.jobId ?? null,
    durationSec: fv.durationSec,
    srcSd: fv.srcSd ?? fv.src,
    live: {
      src: lv.srcSd ?? lv.src,
      poster: lv.poster ?? '',
      captions: lv.captions ?? '',
      durationSec: lv.durationSec,
      callouts: liveCallouts.map((c) => ({ ...c })),
    },
    chapters: fileChapters.map((c) => ({ t: c.t, title: c.title })),
    chaptersLocked,
    moments: out,
  }
}

/** Why the current captions can't be kept, or null when they can (or the new length isn't known yet). */
export function keepCaptionsProblem(liveDurationSec: number, newDurationSec: number | null): string | null {
  if (newDurationSec === null || !isNum(newDurationSec)) return null
  const diff = newDurationSec - liveDurationSec
  if (Math.abs(diff) <= KEEP_CAPTIONS_MAX_DIFF_SEC) return null
  const by = Math.abs(diff) >= 10 ? Math.round(Math.abs(diff)) : round1(Math.abs(diff))
  return `The new video is ${by} s ${diff > 0 ? 'longer' : 'shorter'} than the one on the site, so the current captions would drift. Make new captions.`
}

// ---------------------------------------------------------------------------------------------
// Anchors: how a base second the moments don't list maps to the new video (R5)

/**
 * base → new pairs: [0, 0], then each chapter's start (paired by position when the notes keep the
 * chapters, or when the count and titles are unchanged), then [base length, new length]. Pairs that
 * wouldn't increase strictly in both times are left out.
 */
export function anchorsFromChapters(
  baseChapters: readonly VideoChapter[],
  newChapters: readonly VideoChapter[],
  baseDurationSec: number,
  newDurationSec: number,
  locked: boolean,
): [number, number][] {
  const out: [number, number][] = [[0, 0]]
  const same = baseChapters.length === newChapters.length && baseChapters.every((c, i) => c.title === newChapters[i].title)
  if (locked || same) {
    const n = Math.min(baseChapters.length, newChapters.length)
    for (let i = 0; i < n; i++) {
      const b = baseChapters[i].t
      const v = newChapters[i].t
      const last = out[out.length - 1]
      if (b > last[0] && v > last[1] && b < baseDurationSec && v < newDurationSec) out.push([b, v])
    }
  }
  const last = out[out.length - 1]
  if (baseDurationSec > last[0] && newDurationSec > last[1]) out.push([baseDurationSec, newDurationSec])
  return out
}

/** A base second through the anchors, on the new timeline (0.1 s, inside the video). */
export function throughAnchors(anchors: readonly (readonly [number, number])[], baseSec: number, newDurationSec: number): number {
  let y = baseSec
  const first = anchors[0]
  const last = anchors[anchors.length - 1]
  if (first && last) {
    if (baseSec <= first[0]) y = first[1]
    else if (baseSec >= last[0]) y = last[1]
    else {
      for (let i = 1; i < anchors.length; i++) {
        const [x1, y1] = anchors[i]
        if (baseSec > x1) continue
        const [x0, y0] = anchors[i - 1]
        y = y0 + ((baseSec - x0) * (y1 - y0)) / (x1 - x0)
        break
      }
    }
  }
  return Math.min(Math.max(round1(y), 0), Math.max(0, Math.floor((newDurationSec - 0.5) * 10) / 10))
}

// ---------------------------------------------------------------------------------------------
// Rows: what the re-timing panel lists

export type Confidence = RetimeJson['moments'][number]['confidence']

export interface Proposal {
  proposed: number | null
  confidence: Confidence
  matched: number
  oldText: string
  newText: string
}

export type RowKind = 'chapter' | 'moment' | 'callout'

export interface RetimeRow {
  /** 'chapter:<i>', 'callout:<i>', or 'm:<base>' for notes and Rewatch moments */
  id: string
  kind: RowKind
  /** the moments behind the row: notes and Rewatch moments at the same base second share one */
  moments: ReplaceMoment[]
  /** base seconds (the key in the saved `moments`) */
  base: number
  /** seconds in the video that plays now */
  live: number
  /** the current replacement left this moment out */
  goneNow: boolean
  /** retime.json's best proposal for the row, or null without one */
  proposal: Proposal | null
}

const CONFIDENCE_RANK: Record<Confidence, number> = { high: 2, low: 1, none: 0 }

/** The rows, in the order shown: chapters, then notes and Rewatch moments by base time, then callouts. */
export function retimeRows(base: ReplaceBase, retime: RetimeJson | null): RetimeRow[] {
  const byKey = new Map((retime?.moments ?? []).map((m) => [m.key, m]))
  const proposalOf = (moments: ReplaceMoment[]): Proposal | null => {
    let best: Proposal | null = null
    for (const m of moments) {
      const r = byKey.get(m.key)
      if (!r) continue
      if (!best || CONFIDENCE_RANK[r.confidence] > CONFIDENCE_RANK[best.confidence]) {
        best = { proposed: r.proposed, confidence: r.confidence, matched: r.matched, oldText: r.oldText, newText: r.newText }
      }
    }
    return best
  }
  const rows: RetimeRow[] = []
  const groups = new Map<number, ReplaceMoment[]>()
  for (const m of base.moments) {
    if (m.kind === 'chapter' || m.kind === 'callout') {
      rows.push({ id: m.key, kind: m.kind, moments: [m], base: m.base, live: m.live, goneNow: false, proposal: proposalOf([m]) })
    } else {
      const k = round2(m.base)
      groups.set(k, [...(groups.get(k) ?? []), m])
    }
  }
  const momentRows = [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, ms]): RetimeRow => {
      const gone = ms.every((m) => m.label.endsWith(GONE_NOW_SUFFIX))
      return { id: `m:${round2(ms[0].base)}`, kind: 'moment', moments: ms, base: ms[0].base, live: ms[0].live, goneNow: gone, proposal: proposalOf(ms) }
    })
  const order: Record<RowKind, number> = { chapter: 0, moment: 1, callout: 2 }
  return [...rows, ...momentRows].sort((a, b) => order[a.kind] - order[b.kind] || (a.kind === 'moment' ? a.base - b.base : 0))
}

// ---------------------------------------------------------------------------------------------
// The draft the panel edits

export interface ChapterDraft {
  title: string
  /** new-video time as typed; '' = not set yet */
  t: string
  /** removed (only when the notes don't keep the chapters) */
  gone: boolean
  /** the live chapter it came from, or null for an added one */
  liveIndex: number | null
}

export interface MomentDraft {
  /** new-video time as typed; '' = not set yet */
  value: string
  /** not in the new video */
  gone: boolean
}

export interface CalloutDraft {
  kind: LessonCallout['kind']
  text: string
  t: string
  until: string
  gone: boolean
  /** the live callout it came from, or null for an added one */
  liveIndex: number | null
}

export interface RetimeDraft {
  chapters: ChapterDraft[]
  /** by row id ('m:<base>') */
  moments: Record<string, MomentDraft>
  callouts: CalloutDraft[]
  /** the poster frame in the new video, '' for the automatic one */
  posterT: string
}

/** Saved extras that hold a re-timing (a fresh job's extras are empty). */
export function hasSavedRetime(extras: ReplaceExtras | null | undefined): extras is ReplaceExtras {
  return !!extras && (extras.chapters.length > 0 || extras.callouts.length > 0 || extras.moments.length > 0)
}

const liveCalloutsOf = (base: ReplaceBase) => base.live.callouts

/**
 * The draft to start from: the saved re-timing when there is one, otherwise nothing decided yet. A
 * moment the current replacement left out starts undecided too, so the admin is asked whether the
 * new video has it again.
 */
export function initialDraft(base: ReplaceBase, rows: readonly RetimeRow[], saved: ReplaceExtras | null | undefined): RetimeDraft {
  const chapterRows = rows.filter((r) => r.kind === 'chapter')
  const momentRows = rows.filter((r) => r.kind === 'moment')
  const live = liveCalloutsOf(base)
  const moments: Record<string, MomentDraft> = {}
  if (!hasSavedRetime(saved)) {
    for (const r of momentRows) moments[r.id] = { value: '', gone: false }
    // a locked chapter keeps its title exactly (the label is shortened for display)
    const title = (r: RetimeRow, i: number) => (base.chaptersLocked ? (base.chapters[i]?.title ?? r.moments[0].label) : r.moments[0].label)
    return {
      chapters: chapterRows.map((r, i) => ({ title: title(r, i), t: '', gone: false, liveIndex: i })),
      moments,
      callouts: live.map((c, i) => ({ kind: c.kind, text: c.text, t: '', until: '', gone: false, liveIndex: i })),
      posterT: '',
    }
  }
  for (const r of momentRows) {
    const hit = saved.moments.find(([k]) => Math.abs(k - r.base) < SAME_SEC)
    moments[r.id] = hit ? (hit[1] === null ? { value: '', gone: true } : { value: clockText(hit[1]), gone: false }) : { value: '', gone: false }
  }
  // chapters: by position when the notes keep them, otherwise by title
  const usedCh = new Set<number>()
  const chapters: ChapterDraft[] = saved.chapters.map((c, i) => {
    let liveIndex: number | null = null
    if (base.chaptersLocked && i < chapterRows.length) liveIndex = i
    else {
      const j = chapterRows.findIndex((r, k) => !usedCh.has(k) && r.moments[0].label === shorten(c.title))
      if (j !== -1) liveIndex = j
    }
    if (liveIndex !== null) usedCh.add(liveIndex)
    return { title: c.title, t: clockText(c.t), gone: false, liveIndex }
  })
  if (!base.chaptersLocked) {
    chapterRows.forEach((r, k) => {
      if (!usedCh.has(k)) chapters.push({ title: r.moments[0].label, t: '', gone: true, liveIndex: k })
    })
  }
  // callouts: the same kind and text, then the same kind near its proposed (or old) time
  const usedCo = new Set<number>()
  const match = (c: LessonCallout): number | null => {
    let j = live.findIndex((l, k) => !usedCo.has(k) && l.kind === c.kind && l.text === c.text)
    if (j === -1) {
      const near = (k: number) => {
        const row = rows.find((r) => r.id === `callout:${k}`)
        return row?.proposal?.proposed ?? live[k].t
      }
      j = live.findIndex((l, k) => !usedCo.has(k) && l.kind === c.kind && Math.abs(near(k) - c.t) <= 3)
    }
    if (j === -1) return null
    usedCo.add(j)
    return j
  }
  const callouts: CalloutDraft[] = saved.callouts.map((c) => ({ kind: c.kind, text: c.text, t: clockText(c.t), until: clockText(c.until), gone: false, liveIndex: match(c) }))
  live.forEach((c, k) => {
    if (!usedCo.has(k)) callouts.push({ kind: c.kind, text: c.text, t: '', until: '', gone: true, liveIndex: k })
  })
  return { chapters, moments, callouts, posterT: saved.posterT === null ? '' : clockText(saved.posterT) }
}

// ---- row state -------------------------------------------------------------------------------

export type RowState = 'done' | 'ready' | 'needs' | 'error'

const undecided = (value: string, gone: boolean) => !gone && value.trim() === ''

/**
 * A row's state: 'done' (a valid time, or marked not in the new video), 'ready' (not set yet, with a
 * high-confidence proposal "Accept all high" takes), 'needs' (not set, and no good proposal: the
 * admin has to look) or 'error' (a time that doesn't parse). A moment the current replacement left
 * out always needs the admin until decided: its old time is only an estimate, so a proposal from
 * the words there is about something else.
 */
export function rowState(row: RetimeRow, value: string, gone: boolean): RowState {
  if (gone) return 'done'
  if (undecided(value, gone)) return !row.goneNow && row.proposal?.confidence === 'high' && row.proposal.proposed !== null ? 'ready' : 'needs'
  return parseTime(value) === null ? 'error' : 'done'
}

/** The draft value and "gone" flag behind a row. */
export function rowDraft(row: RetimeRow, draft: RetimeDraft): { value: string; gone: boolean } {
  if (row.kind === 'moment') return draft.moments[row.id] ?? { value: '', gone: false }
  const index = Number(row.id.slice(row.id.indexOf(':') + 1))
  if (row.kind === 'chapter') {
    const c = draft.chapters.find((d) => d.liveIndex === index)
    return c ? { value: c.t, gone: c.gone } : { value: '', gone: true }
  }
  const c = draft.callouts.find((d) => d.liveIndex === index)
  return c ? { value: c.t, gone: c.gone } : { value: '', gone: true }
}

/** How many rows still need the admin (no time yet and no good proposal, or a time that doesn't parse). */
export function needsYouCount(rows: readonly RetimeRow[], draft: RetimeDraft): number {
  let n = 0
  for (const row of rows) {
    const { value, gone } = rowDraft(row, draft)
    const s = rowState(row, value, gone)
    if (s === 'needs' || s === 'error') n++
  }
  return n
}

// ---- bulk actions ----------------------------------------------------------------------------

const clampNew = (t: number, newDurationSec: number | null) => {
  const hi = newDurationSec !== null && newDurationSec > 0 ? Math.max(0, Math.floor((newDurationSec - 0.1) * 10) / 10) : Infinity
  return Math.min(Math.max(round1(t), 0), hi)
}

/**
 * Sets every row that has no time yet, from `pick` (null leaves it). Callouts keep their length on
 * screen. A moment the current replacement left out is left for the admin (`goneNow: 'skip'`) or
 * kept out of the new video too (`'gone'`).
 */
function fill(
  draft: RetimeDraft,
  rows: readonly RetimeRow[],
  base: ReplaceBase,
  newDurationSec: number | null,
  pick: (row: RetimeRow) => number | null,
  goneNow: 'skip' | 'gone',
): RetimeDraft {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const at = (id: string) => {
    const row = byId.get(id)
    const t = row ? pick(row) : null
    return t === null ? null : clampNew(t, newDurationSec)
  }
  const moments = { ...draft.moments }
  for (const [id, m] of Object.entries(moments)) {
    if (!undecided(m.value, m.gone)) continue
    if (byId.get(id)?.goneNow) {
      if (goneNow === 'gone') moments[id] = { value: '', gone: true }
      continue
    }
    const t = at(id)
    if (t !== null) moments[id] = { value: clockText(t), gone: false }
  }
  const chapters = draft.chapters.map((c) => {
    if (!undecided(c.t, c.gone) || c.liveIndex === null) return c
    const t = at(`chapter:${c.liveIndex}`)
    return t === null ? c : { ...c, t: clockText(t) }
  })
  const callouts = draft.callouts.map((c) => {
    if (!undecided(c.t, c.gone) || c.liveIndex === null) return c
    const t = at(`callout:${c.liveIndex}`)
    const old = base.live.callouts[c.liveIndex]
    if (t === null || !old) return c
    const until = clampNew(t + (old.until - old.t), newDurationSec)
    return { ...c, t: clockText(t), until: clockText(until > t ? until : t + 0.1) }
  })
  return { ...draft, moments, chapters, callouts }
}

/**
 * "Accept all high": every row not set yet takes its proposal when the proposal's confidence is
 * high. A moment the current replacement left out is not taken (rowState says why).
 */
export function acceptAllHigh(draft: RetimeDraft, rows: readonly RetimeRow[], base: ReplaceBase, newDurationSec: number | null): RetimeDraft {
  return fill(draft, rows, base, newDurationSec, (r) => (r.proposal?.confidence === 'high' ? r.proposal.proposed : null), 'skip')
}

/**
 * "Same timing" (retime.json found the new video timed like the old one): every row not set yet
 * takes its old time, and a moment the video on the site now leaves out stays out.
 */
export function applySameTiming(draft: RetimeDraft, rows: readonly RetimeRow[], base: ReplaceBase, newDurationSec: number | null): RetimeDraft {
  return fill(draft, rows, base, newDurationSec, (r) => r.live, 'gone')
}

// ---------------------------------------------------------------------------------------------
// Saving: the draft → PUT /api/admin/jobs/:id/extras

// What the server's cleanText (server/uploads.ts) removes from every text it keeps: C0 controls but
// tab and newline, DEL and C1 controls, then zero-width and bidi characters. The dashboard removes
// the same, so what it saves and what the server sends back compare equal (no lasting "Unsaved
// changes" from a pasted invisible character).
// oxlint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g
const INVISIBLE_RE = /[​-‏‪-‮⁠-⁤⁦-⁩﻿]/g

/** cleanText's first steps: line ends as \n, hidden characters removed, trimmed. */
const withoutHidden = (text: string): string => text.replace(/\r\n?/g, '\n').replace(CONTROL_RE, '').replace(INVISIBLE_RE, '').trim()

/** A chapter title as the server keeps it: no hidden characters, tabs and line breaks as one space, trimmed. */
export function tidyChapterTitle(title: string): string {
  return withoutHidden(title).replace(/[\n\t]+/g, ' ').trim()
}

/**
 * Callout text as the server keeps it (cleanCalloutText): no hidden characters, tabs as spaces, no
 * spaces at line ends, at most one blank line in a row.
 */
export function tidyCalloutText(text: string): string {
  return withoutHidden(text)
    .replace(/\t/g, ' ')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
}

/** The length the server checks callout text at: characters, before it tidies the lines. */
const calloutTextLength = (text: string): number => [...withoutHidden(text)].length

/** Paragraphs of a callout's text (blank lines between them). */
export const calloutParagraphs = (text: string): number =>
  text
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n[ \t]*\n\s*/)
    .filter((p) => p.trim() !== '').length

/** How long a callout of this kind may stay on screen. */
export const calloutMaxSec = (kind: LessonCallout['kind']): number => (kind === 'correction' ? CORRECTION_MAX_SEC : CALLOUT_MAX_SEC)

/** What is wrong with one callout (its times in new-video seconds), or null. */
export function calloutProblem(c: { t: number; until: number; text: string; kind: LessonCallout['kind'] }, newDurationSec: number | null): string | null {
  if (!(c.until > c.t)) return 'it must end after it starts'
  const max = calloutMaxSec(c.kind)
  if (c.until - c.t > max + 1e-9) return `it is on screen ${round1(c.until - c.t)} s, more than ${max} s`
  if (newDurationSec !== null && c.until > newDurationSec + 1e-9) return `it ends at ${clockText(c.until)}, after the new video ends (${clockText(newDurationSec)})`
  const text = c.text.trim()
  if (text === '') return 'it has no text'
  // the server counts characters; the override's own test counts UTF-16 units, which is never fewer
  if (text.length > CALLOUT_TEXT_MAX) return `its text is longer than ${CALLOUT_TEXT_MAX} characters`
  if (calloutParagraphs(text) > CALLOUT_PARAGRAPHS_MAX) return `its text has more than ${CALLOUT_PARAGRAPHS_MAX} paragraphs`
  return null
}

const inNew = (t: number, newDurationSec: number | null) => t >= 0 && (newDurationSec === null || t <= newDurationSec + 1e-9)

/** Chapters (sorted) that start less than CHAPTER_GAP_SEC after the one before, one line each. */
function chapterGapErrors(chapters: readonly { t: number }[]): string[] {
  const errors: string[] = []
  for (let i = 1; i < chapters.length; i++) {
    const a = chapters[i - 1].t
    const b = chapters[i].t
    // the same sum videoOverrides.test.ts checks
    if (b >= a + CHAPTER_GAP_SEC) continue
    errors.push(a === b ? `Two chapters start at ${clockText(b)}.` : `The chapters at ${clockText(a)} and ${clockText(b)} are less than ${CHAPTER_GAP_SEC} s apart.`)
  }
  return errors
}

/** A base second's value in `moments` the way mapVideoTime picks it: the nearest key within MOMENT_MATCH_SEC; undefined without one. */
function momentValue(moments: readonly (readonly [number, number | null])[], baseSec: number): number | null | undefined {
  let best: readonly [number, number | null] | undefined
  for (const m of moments) {
    const d = Math.abs(m[0] - baseSec)
    if (d <= MOMENT_MATCH_SEC + 1e-6 && (!best || d < Math.abs(best[0] - baseSec))) best = m
  }
  return best?.[1]
}

/** A new-video second as the site shows it (mapVideoTime): to 0.1 s, inside [0, length - 0.5]. */
function shownAt(t: number, newDurationSec: number | null): number {
  const r = Math.max(Math.round(t * 10) / 10, 0)
  if (newDurationSec === null) return r
  return Math.min(r, Math.max(0, Math.floor((newDurationSec - 0.5) * 10 + 1e-6) / 10))
}

/**
 * When the notes follow the chapters, each notes example must land inside its own chapter of the new
 * video, as videoOverrides.test.ts checks before every publish: an example in the lesson file's
 * chapter k (the last one starting at or before it, which the notes tests make its section's) maps
 * into [new chapter k, new chapter k + 1). `chapters` are the new ones, sorted, with the base's titles.
 */
function notesOutsideChapters(
  base: ReplaceBase,
  chapters: readonly { t: number; title: string }[],
  moments: readonly (readonly [number, number | null])[],
  newDurationSec: number | null,
): string[] {
  if (!base.chaptersLocked || chapters.length === 0 || chapters.length !== base.chapters.length) return []
  const errors: string[] = []
  for (const m of base.moments) {
    if (m.kind !== 'notes') continue
    const v = momentValue(moments, m.base)
    if (v === undefined || v === null) continue
    let k = -1
    base.chapters.forEach((c, i) => {
      if (c.t <= m.base) k = i
    })
    if (k < 0) continue
    const at = shownAt(v, newDurationSec)
    const start = chapters[k].t
    const end = chapters[k + 1]?.t ?? newDurationSec ?? Infinity
    if (at >= start && at < end) continue
    const span = Number.isFinite(end) ? `${clockText(start)} to ${clockText(end)}` : `from ${clockText(start)}`
    errors.push(
      `The notes example at ${clockText(m.live)} on the site now would play from ${clockText(at)} in the new video, outside its chapter "${shorten(chapters[k].title, 40)}" (${span}). Move the example's time or the chapter's start.`,
    )
  }
  return errors
}

/**
 * The extras to save, or the problems (one line each). Chapters and callouts must all have their
 * times (they are saved whole); notes and Rewatch moments not decided yet are left out, so the
 * re-timing can be saved part-way. `newDurationSec` (the preview's length, when known) catches
 * times past the end.
 */
export function extrasFromRetimeDraft(
  draft: RetimeDraft,
  rows: readonly RetimeRow[],
  base: ReplaceBase,
  newDurationSec: number | null,
): { extras: ReplaceExtras; errors: [] } | { extras: null; errors: string[] } {
  const errors: string[] = []
  const chapters: ReplaceExtras['chapters'] = []
  draft.chapters.forEach((c, i) => {
    if (c.gone) return
    const title = tidyChapterTitle(c.title)
    const where = `Chapter ${i + 1} (${title || 'untitled'})`
    if (title === '') errors.push(`Chapter ${i + 1}: add a title.`)
    else if (title.length > CHAPTER_TITLE_MAX) errors.push(`${where}: the title is longer than ${CHAPTER_TITLE_MAX} characters.`)
    if (c.t.trim() === '') {
      errors.push(`${where}: set where it starts in the new video${base.chaptersLocked ? '' : ', or remove it'}.`)
      return
    }
    const t = parseTime(c.t)
    if (t === null) errors.push(`${where}: "${c.t}" isn't a time (use 1:23.4 or 83.4).`)
    else if (!inNew(t, newDurationSec) || (newDurationSec !== null && t >= newDurationSec)) errors.push(`${where}: ${clockText(t)} is past the end of the new video.`)
    else if (title) chapters.push({ t, title })
  })
  chapters.sort((a, b) => a.t - b.t)
  errors.push(...chapterGapErrors(chapters))
  if (base.chaptersLocked && errors.length === 0) {
    const want = base.chapters.map((c) => c.title)
    if (chapters.length !== want.length || chapters.some((c, i) => c.title !== want[i])) {
      errors.push(`The notes follow the chapters, so the new video keeps all ${want.length} of them, in the same order.`)
    }
  }
  // the notes examples are checked against these chapters once the moments are read
  const chaptersOk = errors.length === 0

  const callouts: LessonCallout[] = []
  const named: { callout: LessonCallout; where: string }[] = []
  draft.callouts.forEach((c, i) => {
    if (c.gone) return
    const where = `Callout ${i + 1} (${CALLOUT_KIND_WORDS[c.kind].toLowerCase()})`
    if (c.t.trim() === '' && c.until.trim() === '') {
      errors.push(`${where}: set its times in the new video, or mark it not in the new video.`)
      return
    }
    const t = parseTime(c.t)
    const until = parseTime(c.until)
    if (t === null) errors.push(`${where}: the start "${c.t}" isn't a time.`)
    if (until === null) errors.push(`${where}: the end "${c.until}" isn't a time.`)
    if (t === null || until === null) return
    const text = tidyCalloutText(c.text)
    const problem =
      calloutProblem({ t, until, text, kind: c.kind }, newDurationSec) ??
      (calloutTextLength(c.text) > CALLOUT_TEXT_MAX ? `its text is longer than ${CALLOUT_TEXT_MAX} characters` : null)
    if (problem) errors.push(`${where}: ${problem}.`)
    else named.push({ callout: { t, until, kind: c.kind, text }, where })
  })
  named.sort((a, b) => a.callout.t - b.callout.t)
  named.forEach(({ callout, where }, i) => {
    // one callout at a time on screen (each lesson's own test checks this)
    if (i > 0 && callout.t < named[i - 1].callout.until - 1e-9) errors.push(`${where} starts before the one before it ends (${clockText(named[i - 1].callout.until)}).`)
    callouts.push(callout)
  })

  const moments: [number, number | null][] = []
  for (const row of rows) {
    if (row.kind !== 'moment') continue
    const m = draft.moments[row.id]
    if (!m) continue
    if (m.gone) {
      moments.push([row.base, null])
      continue
    }
    if (m.value.trim() === '') continue
    const t = parseTime(m.value)
    const where = shorten(row.moments.map((x) => momentLabel(x.label)).join(' / '), 60)
    if (t === null) errors.push(`${where}: "${m.value}" isn't a time.`)
    else if (!inNew(t, newDurationSec)) errors.push(`${where}: ${clockText(t)} is past the end of the new video.`)
    else moments.push([row.base, t])
  }
  moments.sort((a, b) => a[0] - b[0])
  if (chaptersOk) errors.push(...notesOutsideChapters(base, chapters, moments, newDurationSec))

  let posterT: number | null = null
  if (draft.posterT.trim() !== '') {
    const t = parseTime(draft.posterT)
    if (t === null || !inNew(t, newDurationSec)) errors.push(`The poster frame "${draft.posterT}" isn't a time in the new video.`)
    else posterT = t
  }
  return errors.length > 0 ? { extras: null, errors } : { extras: { chapters, callouts, moments, posterT }, errors: [] }
}

/** Same re-timing? (to show "unsaved changes") */
export function sameReplaceExtras(a: ReplaceExtras | null | undefined, b: ReplaceExtras | null | undefined): boolean {
  const canon = (e: ReplaceExtras | null | undefined) =>
    e ? [e.chapters.map((c) => [c.t, c.title]), e.callouts.map((c) => [c.t, c.until, c.kind, c.text]), e.moments, e.posterT] : null
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b))
}

// ---------------------------------------------------------------------------------------------
// Readiness: the server's approve gate (409 retime_incomplete), checked on the SAVED extras

/** retimeErrors' answer while nothing is saved yet. */
export const SAVE_RETIME_FIRST = 'Save the re-timing first.'

/**
 * Why the job can't be approved yet, one line each; empty when it can. Every notes and Rewatch
 * moment needs a time in the new video or to be marked not in it; when the notes follow the
 * chapters, the new video keeps their count and titles and each notes example stays inside its own
 * chapter; chapters start at least 0.1 s apart and before the new video ends; each callout fits
 * the rules. These are the server's approve gate (retimeGaps) plus what videoOverrides.test.ts
 * checks before the publish, so a job that passes here isn't refused after its render.
 */
export function retimeErrors(base: ReplaceBase, saved: ReplaceExtras | null | undefined, newDurationSec: number | null = null): string[] {
  if (!hasSavedRetime(saved)) return [SAVE_RETIME_FIRST]
  const errors: string[] = []
  const keys = saved.moments.map(([k]) => k)
  const missing = new Map<number, ReplaceMoment>()
  for (const m of base.moments) {
    if (m.kind !== 'notes' && m.kind !== 'rewatch') continue
    if (!keys.some((k) => Math.abs(k - m.base) < SAME_SEC)) missing.set(round2(m.base), m)
  }
  if (missing.size > 0) {
    const n = missing.size
    errors.push(`${n} ${n === 1 ? 'moment still needs' : 'moments still need'} a time in the new video, or to be marked not in it.`)
  }
  const chapters = [...saved.chapters].sort((a, b) => a.t - b.t)
  let chaptersOk = true
  if (base.chaptersLocked) {
    const want = base.chapters.map((c) => c.title)
    if (chapters.length !== want.length || chapters.some((c, i) => c.title !== want[i])) {
      errors.push(`The notes follow the chapters, so the new video needs all ${want.length} of them, with the same titles.`)
      chaptersOk = false
    }
  }
  const gaps = chapterGapErrors(chapters)
  errors.push(...gaps)
  if (newDurationSec !== null) {
    for (const c of chapters) {
      if (c.t >= newDurationSec) errors.push(`The chapter "${shorten(c.title, 40)}" starts at ${clockText(c.t)}, past the end of the new video.`)
    }
  }
  if (chaptersOk && gaps.length === 0) errors.push(...notesOutsideChapters(base, chapters, saved.moments, newDurationSec))
  saved.callouts.forEach((c, i) => {
    const problem = calloutProblem(c, newDurationSec)
    if (problem) errors.push(`Callout ${i + 1}: ${problem}.`)
    const before = saved.callouts[i - 1]
    if (before && c.t < before.until - 1e-9) errors.push(`Callout ${i + 1} starts before the one before it ends.`)
  })
  for (const [k, v] of saved.moments) {
    if (v !== null && !inNew(v, newDurationSec)) errors.push(`The moment at ${clockText(k)} maps to ${clockText(v)}, past the end of the new video.`)
  }
  return errors
}

// ---------------------------------------------------------------------------------------------
// Replace a video, list view: can this lesson be replaced now?

export interface JobLike {
  id: string
  slug: string
  status: string
  /** the worker's last step ('dry-run' after a dry-run publish, 'publish-site' when the site build gave up) */
  step: string
  lessonId: string | null
  createdAt: number | null
  updatedAt: number | null
  /** the worker's last result (`dryRun`, `commit`) */
  result: Record<string, unknown> | null
  replaces?: JobReplace | null
}

export type ReplaceAvailability =
  | { kind: 'ok' }
  /** a job still holds the lesson's slug (the server allows one open job per lesson) */
  | { kind: 'busy'; jobId: string }
  /**
   * the course bundled with this dashboard is stale: a replacement went live after it was built, or
   * (`rolledBack`) the replacement it plays was rolled back since
   */
  | { kind: 'stale'; jobId: string; rolledBack: boolean }

/**
 * Whether a replacement job's video is what the site plays (server/db.ts replacementWentLive):
 * published, but not by a dry run (WORKER_PUBLISH=dry-run ends as published too), or failed after
 * its commit was pushed. A rolled-back job is rejected, so it doesn't count.
 */
export function replacementWentLive(j: Pick<JobLike, 'status' | 'step' | 'result'>): boolean {
  if (j.status === 'published') return !(j.step === 'dry-run' || j.result?.dryRun === true)
  if (j.status !== 'failed') return false
  if (j.step === 'publish-site') return true
  return j.result?.dryRun === false && typeof j.result.commit === 'string' && j.result.commit !== ''
}

/**
 * Whether the Replace button can be used for this lesson, from the jobs list: not while a job holds
 * its slug, and not when the newest replacement that went live isn't the one the bundled course
 * plays (the server would answer stale_base). Newest by when the job was made, then by id, like the
 * server's latestPublishedReplacement. `holdsSlug` is uploadSession's.
 */
export function replaceAvailability(
  lesson: { id: string; slug: string },
  bundledOverrideJobId: string | null,
  jobs: readonly JobLike[],
  holdsSlug: (status: string) => boolean,
): ReplaceAvailability {
  const busy = jobs.find((j) => j.slug === lesson.slug && holdsSlug(j.status))
  if (busy) return { kind: 'busy', jobId: busy.id }
  const replacesLesson = (j: JobLike) => !!j.replaces && (j.replaces.lessonId === lesson.id || j.lessonId === lesson.id)
  const live = jobs
    .filter((j) => replacesLesson(j) && replacementWentLive(j))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
  const newest = live[0]
  if (newest) return newest.id === bundledOverrideJobId ? { kind: 'ok' } : { kind: 'stale', jobId: newest.id, rolledBack: false }
  // nothing live: the bundled course's replacement, when the list still shows it, was rolled back
  // (the list holds the newest jobs only, so one not listed is left to the server)
  const bundled = bundledOverrideJobId === null ? undefined : jobs.find((j) => j.id === bundledOverrideJobId)
  if (bundled && !replacementWentLive(bundled)) return { kind: 'stale', jobId: bundled.id, rolledBack: true }
  return { kind: 'ok' }
}

// ---------------------------------------------------------------------------------------------
// Checking what the server sends

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const MOMENT_KINDS: readonly ReplaceMomentKind[] = ['chapter', 'notes', 'rewatch', 'callout']
const CALLOUT_KINDS: readonly LessonCallout['kind'][] = ['correction', 'key-step', 'title']

function normalizeCallouts(v: unknown): LessonCallout[] {
  if (!Array.isArray(v)) return []
  const out: LessonCallout[] = []
  for (const c of v) {
    if (!isRecord(c) || !isNum(c.t) || !isNum(c.until) || typeof c.text !== 'string') continue
    const kind = CALLOUT_KINDS.includes(c.kind as LessonCallout['kind']) ? (c.kind as LessonCallout['kind']) : 'correction'
    out.push({ t: c.t, until: c.until, kind, text: c.text })
  }
  return out
}

function normalizeChapters(v: unknown): { t: number; title: string }[] {
  if (!Array.isArray(v)) return []
  return v.filter((c): c is Record<string, unknown> => isRecord(c) && isNum(c.t)).map((c) => ({ t: c.t as number, title: str(c.title) }))
}

/**
 * A job's `replaces` from the job JSON; null for a new lesson's job or anything malformed. A
 * `replaces` without its `base` (a jobs list that leaves it out to stay small) still names the
 * lesson, with an empty base.
 */
export function normalizeReplace(v: unknown): JobReplace | null {
  if (!isRecord(v) || typeof v.lessonId !== 'string' || v.lessonId === '') return null
  const b = isRecord(v.base) ? v.base : {}
  const live = isRecord(b.live) ? b.live : {}
  const moments: ReplaceMoment[] = []
  if (Array.isArray(b.moments)) {
    for (const m of b.moments) {
      if (!isRecord(m) || typeof m.key !== 'string' || !isNum(m.base) || !isNum(m.live)) continue
      if (!MOMENT_KINDS.includes(m.kind as ReplaceMomentKind)) continue
      moments.push({ kind: m.kind as ReplaceMomentKind, key: m.key, label: str(m.label), base: m.base, live: m.live })
    }
  }
  return {
    lessonId: v.lessonId,
    mode: v.mode === 'raw' ? 'raw' : 'final',
    captions: v.captions === 'keep' ? 'keep' : 'new',
    poster: v.poster === 'keep' ? 'keep' : 'new',
    mediaId: str(v.mediaId),
    base: {
      overrideJobId: typeof b.overrideJobId === 'string' && b.overrideJobId !== '' ? b.overrideJobId : null,
      durationSec: isNum(b.durationSec) ? b.durationSec : 0,
      srcSd: str(b.srcSd),
      live: {
        src: str(live.src),
        poster: str(live.poster),
        captions: str(live.captions),
        durationSec: isNum(live.durationSec) ? live.durationSec : 0,
        callouts: normalizeCallouts(live.callouts),
      },
      chapters: normalizeChapters(b.chapters),
      chaptersLocked: b.chaptersLocked === true,
      moments,
    },
  }
}

/** A replacement job's extras from the job JSON (normalizeJob keeps only what a new lesson uses). */
export function normalizeReplaceExtras(v: unknown): ReplaceExtras {
  const out: ReplaceExtras = { chapters: [], callouts: [], moments: [], posterT: null }
  if (!isRecord(v)) return out
  out.chapters = normalizeChapters(v.chapters)
  out.callouts = normalizeCallouts(v.callouts)
  if (Array.isArray(v.moments)) {
    for (const m of v.moments) {
      if (Array.isArray(m) && m.length === 2 && isNum(m[0]) && (m[1] === null || isNum(m[1]))) out.moments.push([m[0], m[1] as number | null])
    }
  }
  out.posterT = isNum(v.posterT) ? v.posterT : null
  return out
}

/** outputs/retime.json; null when it isn't one. */
export function normalizeRetime(v: unknown): RetimeJson | null {
  if (!isRecord(v) || !Array.isArray(v.moments)) return null
  const moments: RetimeJson['moments'] = []
  for (const m of v.moments) {
    if (!isRecord(m) || typeof m.key !== 'string') continue
    const confidence = m.confidence === 'high' || m.confidence === 'low' ? m.confidence : 'none'
    moments.push({
      key: m.key,
      live: isNum(m.live) ? m.live : 0,
      proposed: isNum(m.proposed) ? m.proposed : null,
      confidence: isNum(m.proposed) ? confidence : 'none',
      matched: isNum(m.matched) ? m.matched : 0,
      oldText: str(m.oldText),
      newText: str(m.newText),
    })
  }
  return {
    version: 1,
    liveDurationSec: isNum(v.liveDurationSec) ? v.liveDurationSec : 0,
    newDurationSec: isNum(v.newDurationSec) ? v.newDurationSec : 0,
    coverage: isNum(v.coverage) ? Math.min(1, Math.max(0, v.coverage)) : 0,
    sameTiming: v.sameTiming === true,
    moments,
  }
}
