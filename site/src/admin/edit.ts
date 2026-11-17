/**
 * Form drafts for a job's board examples (answers) and its chapters and callouts (extras), and
 * the checks that turn them into what the server takes. Pure, unit-tested.
 *
 * Times are final-video seconds, typed as "83", "83.5", "1:23" or "1:23.5" (or h:mm:ss).
 */
import { parseTimestamp } from '../components/lesson/vtt'
import type { Callout, CalloutKind, Chapter, Extras, Pair, PairKind } from './types'

/** PUT /api/admin/jobs/:id/answers: at most 50 pairs, every string at most 300 characters. */
export const MAX_PAIRS = 50
export const MAX_PAIR_STRING = 300
export const CHAPTER_TITLE_MAX = 120
export const CALLOUT_TEXT_MAX = 300

// ---------------------------------------------------------------------------------------------
// Times

/** "83.5", "1:23", "1:23.5", "1:02:03" → seconds (2 decimals); null when it isn't a time. */
export function parseTime(input: string): number | null {
  const s = input.trim()
  if (s === '') return null
  let v: number | null
  if (/^\d+(\.\d+)?$/.test(s)) v = Number(s)
  else if (/^(\d+:)?\d{1,2}:\d{2}(\.\d{1,3})?$/.test(s)) v = parseTimestamp(s)
  else v = null
  if (v === null || !Number.isFinite(v)) return null
  return Math.round(v * 100) / 100
}

/** 83.5 → "1:23.5", 3725 → "1:02:05", 7 → "0:07". */
export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return ''
  const total = Math.round(sec * 100) / 100
  const whole = Math.floor(total)
  const frac = Math.round((total - whole) * 100)
  const h = Math.floor(whole / 3600)
  const m = Math.floor((whole % 3600) / 60)
  const s = whole % 60
  const ss = String(s).padStart(2, '0')
  const tail = frac > 0 ? `.${String(frac).padStart(2, '0').replace(/0$/, '')}` : ''
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}${tail}` : `${m}:${ss}${tail}`
}

// ---------------------------------------------------------------------------------------------
// Chapters and callouts

export interface ChapterDraft {
  t: string
  title: string
}

export interface CalloutDraft {
  t: string
  until: string
  kind: CalloutKind
  text: string
}

export interface ExtrasDraft {
  chapters: ChapterDraft[]
  callouts: CalloutDraft[]
}

export function draftFromExtras(extras: Extras): ExtrasDraft {
  return {
    chapters: extras.chapters.map((c) => ({ t: formatTime(c.t), title: c.title })),
    callouts: extras.callouts.map((c) => ({ t: formatTime(c.t), until: formatTime(c.until), kind: c.kind, text: c.text })),
  }
}

const blank = (...values: string[]) => values.every((v) => v.trim() === '')

/**
 * The extras to save, sorted by time, or the problems (one line each). Fully empty rows are
 * dropped. `durationSec` (the preview's length, when known) catches times past the end.
 */
export function extrasFromDraft(draft: ExtrasDraft, durationSec?: number): { extras: Extras; errors: [] } | { extras: null; errors: string[] } {
  const errors: string[] = []
  const end = durationSec !== undefined && Number.isFinite(durationSec) && durationSec > 0 ? durationSec + 0.5 : Infinity
  const chapters: Chapter[] = []
  draft.chapters.forEach((c, i) => {
    if (blank(c.t, c.title)) return
    const where = `Chapter ${i + 1}`
    const t = parseTime(c.t)
    const title = c.title.trim()
    if (t === null) errors.push(`${where}: the time "${c.t}" isn't a time (use 1:23 or 83).`)
    else if (t > end) errors.push(`${where}: ${formatTime(t)} is past the end of the video.`)
    if (title === '') errors.push(`${where}: add a title.`)
    else if (title.length > CHAPTER_TITLE_MAX) errors.push(`${where}: the title is longer than ${CHAPTER_TITLE_MAX} characters.`)
    if (t !== null && title) chapters.push({ t, title })
  })
  chapters.sort((a, b) => a.t - b.t)
  for (let i = 1; i < chapters.length; i++) {
    if (chapters[i].t === chapters[i - 1].t) errors.push(`Two chapters start at ${formatTime(chapters[i].t)}.`)
  }
  const callouts: Callout[] = []
  draft.callouts.forEach((c, i) => {
    if (blank(c.t, c.until, c.text)) return
    const where = `Callout ${i + 1}`
    const t = parseTime(c.t)
    const until = parseTime(c.until)
    const text = c.text.trim()
    if (t === null) errors.push(`${where}: the start "${c.t}" isn't a time.`)
    if (until === null) errors.push(`${where}: the end "${c.until}" isn't a time.`)
    if (t !== null && until !== null && until <= t) errors.push(`${where}: it must end after it starts.`)
    if (until !== null && until > end) errors.push(`${where}: ${formatTime(until)} is past the end of the video.`)
    if (text === '') errors.push(`${where}: add the text.`)
    else if (text.length > CALLOUT_TEXT_MAX) errors.push(`${where}: the text is longer than ${CALLOUT_TEXT_MAX} characters.`)
    if (t !== null && until !== null && until > t && text) callouts.push({ t, until, kind: c.kind, text })
  })
  callouts.sort((a, b) => a.t - b.t)
  return errors.length > 0 ? { extras: null, errors } : { extras: { chapters, callouts }, errors: [] }
}

// ---------------------------------------------------------------------------------------------
// Board examples (check_answers.py --job pairs)

export interface PairDraft {
  label: string
  kind: PairKind
  f: string
  answer: string
  var: string
  at: string
  /** derivative order; '' means 1 */
  order: string
  positive: boolean
}

export const emptyPairDraft = (): PairDraft => ({ label: '', kind: 'derivative', f: '', answer: '', var: 'x', at: '', order: '', positive: false })

export function draftFromPair(p: Pair): PairDraft {
  return {
    label: p.label,
    kind: p.kind,
    f: p.f,
    answer: p.answer,
    var: p.var || 'x',
    at: p.at ?? '',
    order: p.order && p.order > 1 ? String(p.order) : '',
    positive: p.positive === true,
  }
}

/** The pairs to save, or the problems. Fully empty rows are dropped. */
export function pairsFromDrafts(drafts: readonly PairDraft[]): { pairs: Pair[]; errors: [] } | { pairs: null; errors: string[] } {
  const errors: string[] = []
  const pairs: Pair[] = []
  drafts.forEach((d, i) => {
    if (blank(d.label, d.f, d.answer, d.at, d.order)) return
    const where = `Example ${i + 1}${d.label.trim() ? ` (${d.label.trim()})` : ''}`
    const label = d.label.trim()
    const f = d.f.trim()
    const answer = d.answer.trim()
    const v = d.var.trim() || 'x'
    const at = d.at.trim()
    if (!label) errors.push(`${where}: add a label, like "Example 1 h'(x)".`)
    if (!f) errors.push(`${where}: add the function f.`)
    if (!answer) errors.push(`${where}: add the answer from the board.`)
    if (!/^[A-Za-z]$/.test(v)) errors.push(`${where}: the variable must be one letter.`)
    for (const [name, value] of [['label', label], ['f', f], ['answer', answer], ['at', at]] as const) {
      if (value.length > MAX_PAIR_STRING) errors.push(`${where}: ${name} is longer than ${MAX_PAIR_STRING} characters.`)
    }
    if (d.kind === 'equal' && at) errors.push(`${where}: "same expression" doesn't use a point; clear "at".`)
    let order: number | undefined
    if (d.kind === 'derivative' && d.order.trim() !== '') {
      const o = Number(d.order.trim())
      if (!Number.isInteger(o) || o < 1 || o > 5) errors.push(`${where}: the order must be 1 to 5.`)
      else if (o > 1) order = o
    }
    const pair: Pair = { label, kind: d.kind, f, answer, var: v }
    if (at) pair.at = at
    if (order) pair.order = order
    if (d.positive) pair.positive = true
    pairs.push(pair)
  })
  if (pairs.length > MAX_PAIRS) errors.push(`At most ${MAX_PAIRS} examples (there are ${pairs.length}).`)
  return errors.length > 0 ? { pairs: null, errors } : { pairs, errors: [] }
}

/** Same pairs, same order? (to show "unsaved changes") */
export function samePairs(a: readonly Pair[], b: readonly Pair[]): boolean {
  return JSON.stringify(a.map(canonicalPair)) === JSON.stringify(b.map(canonicalPair))
}

const canonicalPair = (p: Pair) => [p.label, p.kind, p.f, p.answer, p.var, p.at ?? '', p.order ?? 1, p.positive === true]

export function sameExtras(a: Extras, b: Extras): boolean {
  const canon = (e: Extras) => [e.chapters.map((c) => [c.t, c.title]), e.callouts.map((c) => [c.t, c.until, c.kind, c.text])]
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b))
}
