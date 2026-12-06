/**
 * Reading a job's report.json (written by the worker) for the review screen: the SymPy results of
 * the board examples (check_answers.py --job) and the autocut decisions. The report is the
 * pipeline's own file, so both readers are tolerant: they look in the likely places, accept a
 * few spellings of each field and return null when there is nothing to show. Pure, unit-tested.
 */
import { isRecord } from './jobs'

export interface PairCheck {
  index: number
  label: string
  ok: boolean
  /** SymPy's value of what the board should say */
  expected: string | null
  /** the board answer as SymPy read it */
  answer: string | null
  how: string | null
  message: string | null
}

export interface JobChecks {
  checks: PairCheck[]
  passed: number
  failed: number
  /** check_answers.py could not run the pairs (bad input or a crash) */
  error: string | null
}

const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : typeof v === 'number' ? String(v) : null)

/** The `job` block of a check_answers.py report, wherever the worker put it. */
function findJobBlock(report: Record<string, unknown>): Record<string, unknown> | null {
  const candidates = [report.answers, report.checkAnswers, report.check_answers, report.sympy, report.checks, report]
  for (const c of candidates) {
    if (!isRecord(c)) continue
    if (isRecord(c.job) && (Array.isArray(c.job.results) || typeof c.job.error === 'string')) return c.job
    if (c !== report && (Array.isArray(c.results) || typeof c.error === 'string')) return c
  }
  return null
}

/** SymPy results for the board examples, or null when the report has none. */
export function jobChecks(report: Record<string, unknown> | null): JobChecks | null {
  if (!report) return null
  const block = findJobBlock(report)
  if (!block) return null
  const checks: PairCheck[] = []
  if (Array.isArray(block.results)) {
    block.results.forEach((r, i) => {
      if (!isRecord(r)) return
      checks.push({
        index: typeof r.index === 'number' ? r.index : i,
        label: text(r.label) ?? `#${i + 1}`,
        ok: r.ok === true,
        expected: text(r.expected),
        answer: text(r.answer),
        how: text(r.how),
        message: text(r.message),
      })
    })
  }
  const passed = checks.filter((c) => c.ok).length
  return { checks, passed, failed: checks.length - passed, error: text(block.error) }
}

export interface CutDecision {
  /** "trim", "speed", "drop", "keep", … as the pipeline names it */
  action: string
  clip: string | null
  /** source seconds */
  start: number | null
  end: number | null
  speed: number | null
  /** final-video seconds, for a decision with no source span (the poster frame) */
  finalT: number | null
  reason: string
}

const firstNumber = (r: Record<string, unknown>, keys: readonly string[]): number | null => {
  for (const k of keys) {
    const v = r[k]
    if (typeof v === 'number' && Number.isFinite(v)) return v
  }
  return null
}

const firstText = (r: Record<string, unknown>, keys: readonly string[]): string | null => {
  for (const k of keys) {
    const v = text(r[k])
    if (v !== null) return v
  }
  return null
}

/** The autocut decisions (each with its reason), or null when the report has none. */
export function autocutDecisions(report: Record<string, unknown> | null): CutDecision[] | null {
  if (!report) return null
  const autocut = report.autocut
  const list = isRecord(autocut)
    ? (autocut.decisions ?? autocut.cuts ?? autocut.items)
    : Array.isArray(autocut)
      ? autocut
      : report.decisions
  if (!Array.isArray(list)) return null
  const out: CutDecision[] = []
  for (const d of list) {
    if (!isRecord(d)) continue
    out.push({
      action: firstText(d, ['action', 'kind', 'type', 'decision']) ?? 'cut',
      clip: firstText(d, ['clip', 'source']),
      start: firstNumber(d, ['in', 'start', 'from', 't']),
      end: firstNumber(d, ['out', 'end', 'to', 'until']),
      speed: firstNumber(d, ['speed']),
      finalT: firstNumber(d, ['finalT']),
      reason: firstText(d, ['reason', 'note', 'why']) ?? '',
    })
  }
  return out
}

/** Below this, the render's transcript differs enough from the edit's that the preview needs a full watch. */
export const LOW_RENDER_MATCH = 0.6

/**
 * The edit holds no words, so the render's transcript has nothing to match (no speech in the
 * recording: a microphone left off, or only music or a tone). verify_cuts.py says so in
 * rendered.noSpeech (with `words`, the edit's word count, 0); a report from before that has
 * autocut.words 0, and a ratio that only counts what Whisper made up on the render. A finished
 * video's report from before that (a replacement used as uploaded) has no word count at all: its
 * render is the upload re-encoded, so with speech the two transcripts always share words, and a
 * ratio of exactly 0 means one of them has none.
 */
export function renderNoSpeech(report: Record<string, unknown> | null): boolean {
  if (!report) return false
  const { rendered, autocut } = report
  if (!isRecord(rendered)) return isRecord(autocut) && autocut.words === 0
  if (rendered.noSpeech === true || rendered.words === 0) return true
  if (isRecord(autocut) && autocut.words === 0) return true
  const counted = 'words' in rendered || (isRecord(autocut) && 'words' in autocut)
  return !counted && rendered.ratio === 0
}

/** How closely the render's transcript matches the edit (report.rendered.ratio, 0 to 1), or null (also when the edit has no speech to match). */
export function renderMatch(report: Record<string, unknown> | null): number | null {
  const rendered = report?.rendered
  if (!isRecord(rendered) || renderNoSpeech(report)) return null
  const v = rendered.ratio
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null
}

/**
 * The Review panel's warning about the render check, or null: a recording with no speech (no
 * transcript to compare, so nothing about Whisper or sync), or a render whose transcript matches
 * the edit less than LOW_RENDER_MATCH.
 */
export function renderWarning(report: Record<string, unknown> | null): string | null {
  if (renderNoSpeech(report)) return 'No speech found in the recording: check that it has sound, and watch the whole preview before approving.'
  const match = renderMatch(report)
  if (match === null || match >= LOW_RENDER_MATCH) return null
  return (
    `The render's transcript matches the edit only ${Math.round(match * 100)}%. Whisper may have misheard the recording (look for repeated words in the ` +
    'transcript) or the render lost sync: watch the whole preview before approving.'
  )
}

/** Short facts worth a glance (top-level numbers, strings and booleans of the report, and of report.autocut). */
export function reportFacts(report: Record<string, unknown> | null): [string, string][] {
  if (!report) return []
  const out: [string, string][] = []
  const add = (prefix: string, obj: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 120)) out.push([prefix + k, String(v)])
    }
  }
  add('', report)
  for (const key of ['autocut', 'verify', 'render']) {
    const sub = report[key]
    if (isRecord(sub)) add(`${key}.`, sub)
  }
  return out.slice(0, 40)
}
