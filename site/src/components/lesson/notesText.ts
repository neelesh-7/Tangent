/**
 * Pure helpers for the written lesson (`lesson.notesDoc`): fill-in blanks,
 * reading time, section grouping, and the blank / filled-in print model.
 *
 * Data format (from the content track): `md`, `prompt`, `why`, `label` and
 * `reveal` are markdown with $latex$; an example's `steps[].math` and `answer`
 * are plain LaTeX (no $). `[[word]]` marks a fill-in blank, only in text blocks
 * and never inside maths.
 */
import type { NotesBlock, VideoChapter } from '../../content/types'

export type NotesVariant = 'blank' | 'filled'

export type SectionBlock = Extract<NotesBlock, { kind: 'section' }>
export type ExampleBlock = Extract<NotesBlock, { kind: 'example' }>
export type CheckBlock = Extract<NotesBlock, { kind: 'check' }>

// ---------------------------------------------------------------------------
// Fill-in blanks
// ---------------------------------------------------------------------------

/** Private-use sentinels that stand in for a blank while the markdown is parsed. */
export const BLANK_OPEN = '\uE000'
export const BLANK_CLOSE = '\uE001'
export const BLANK_TOKEN = /\uE000(\d+)\uE001/g

export interface BlankMatch {
  start: number
  end: number
  word: string
}

/** Every `[[word]]` outside $…$ / $$…$$ maths, in order. `\$` is a literal dollar. */
export function findBlanks(md: string): BlankMatch[] {
  const out: BlankMatch[] = []
  let math: '' | '$' | '$$' = ''
  for (let i = 0; i < md.length; i++) {
    const ch = md[i]
    if (ch === '\\') {
      i++ // escaped character (\$, \\ …)
      continue
    }
    if (ch === '$') {
      // same rules as the markdown parser: inline maths closes at the next $, display maths at the next $$
      if (math === '$') math = ''
      else if (math === '$$') {
        if (md[i + 1] === '$') {
          math = ''
          i++
        }
      } else if (md[i + 1] === '$') {
        math = '$$'
        i++
      } else math = '$'
      continue
    }
    if (!math && ch === '[' && md[i + 1] === '[') {
      const close = md.indexOf(']]', i + 2)
      if (close < 0) break
      const word = md.slice(i + 2, close)
      // a blank is one short phrase on one line
      if (word.trim() && !word.includes('\n') && !word.includes('[')) {
        out.push({ start: i, end: close + 2, word: word.trim() })
        i = close + 1
      }
    }
  }
  return out
}

function replaceBlanks(md: string, fn: (word: string, index: number) => string): string {
  const blanks = findBlanks(md)
  if (blanks.length === 0) return md
  let out = ''
  let from = 0
  blanks.forEach((b, i) => {
    out += md.slice(from, b.start) + fn(b.word, i)
    from = b.end
  })
  return out + md.slice(from)
}

/** The blank words of a markdown string, in order. */
export function blankWords(md: string): string[] {
  return findBlanks(md).map((b) => b.word)
}

/** `[[word]]` → `word` (screen text, filled-in notes, plain text). */
export function fillIn(md: string): string {
  return replaceBlanks(md, (w) => w)
}

/** Underscores sized to the word, so there is room to write it: at least 8, at most 20. */
export function blankLine(word: string): string {
  return '_'.repeat(Math.min(20, Math.max(8, word.length + 4)))
}

/** `[[word]]` → `________` (blank notes, as plain text). */
export function blankOut(md: string): string {
  return replaceBlanks(md, (w) => blankLine(w))
}

/** Replaces each blank with a sentinel token (BLANK_OPEN index BLANK_CLOSE) so the markdown parser keeps it as text. */
export function markBlanks(md: string): { md: string; words: string[] } {
  const words: string[] = []
  const marked = replaceBlanks(md, (w, i) => {
    words.push(w)
    return `${BLANK_OPEN}${i}${BLANK_CLOSE}`
  })
  return { md: marked, words }
}

// ---------------------------------------------------------------------------
// Structure and stats
// ---------------------------------------------------------------------------

export interface NotesGroup {
  /** the section heading, or null for blocks before the first section */
  section: SectionBlock | null
  blocks: NotesBlock[]
}

/** Splits the document at each section heading. */
export function groupBySection(doc: readonly NotesBlock[]): NotesGroup[] {
  const groups: NotesGroup[] = []
  for (const b of doc) {
    if (b.kind === 'section') groups.push({ section: b, blocks: [] })
    else if (groups.length === 0) groups.push({ section: null, blocks: [b] })
    else groups[groups.length - 1].blocks.push(b)
  }
  return groups
}

/** Video time of a section's chapter, or null. */
export function sectionTime(section: SectionBlock, chapters: readonly VideoChapter[] | undefined): number | null {
  if (section.chapter === undefined || !chapters) return null
  const c = chapters[section.chapter]
  return c && Number.isFinite(c.t) ? c.t : null
}

/** An example's own title, or null when it only repeats its section heading. */
export function exampleTitle(example: ExampleBlock, section: SectionBlock | null): string | null {
  const t = example.title.trim()
  if (!t) return null
  return section && section.title.trim() === t ? null : t
}

/**
 * What follows the word "Example" in an example's label, so the label never says it twice: " 2: y = 5"
 * for "Example 2: y = 5", ": two cars" for "Example: two cars", ": Two cars" for a title without the
 * word, and nothing for no title. The printed notes show "Example" and this ("Example 2: y = 5"); the
 * lesson page reads "Worked example" and this to a screen reader ("Worked example 2: y = 5").
 */
export function exampleTitleTail(title: string | null): string {
  const t = title?.trim() ?? ''
  if (!t) return ''
  return /^example(?![\p{L}\p{N}])/iu.test(t) ? t.slice('example'.length) : `: ${t}`
}

/** Words a reader reads: maths counts as one word; a check's reasons only show after answering, so they don't count. */
function readableText(b: NotesBlock): string[] {
  switch (b.kind) {
    case 'section':
      return [b.title]
    case 'text':
    case 'remember':
      return [fillIn(b.md)]
    case 'rule':
      return [b.title, b.md]
    case 'example':
      return [b.title, b.prompt, ...b.steps.map((s) => s.why)]
    case 'check':
      return [b.prompt, ...b.choices.map((c) => c.label)]
    case 'ponder':
      return [b.prompt, b.reveal]
  }
}

export function countWords(md: string): number {
  return md
    .replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, ' x ')
    .split(/\s+/)
    .filter(Boolean).length
}

export interface NotesStats {
  words: number
  /** reading time: words ÷ 200, rounded, at least 1 */
  minutes: number
  sections: number
  examples: number
  checks: number
  blanks: number
}

export function notesStats(doc: readonly NotesBlock[]): NotesStats {
  let words = 0
  let sections = 0
  let examples = 0
  let checks = 0
  let blanks = 0
  for (const b of doc) {
    for (const s of readableText(b)) words += countWords(s)
    if (b.kind === 'section') sections++
    else if (b.kind === 'example') examples++
    else if (b.kind === 'check') checks++
    if (b.kind === 'text') blanks += findBlanks(b.md).length
  }
  return { words, minutes: Math.max(1, Math.round(words / 200)), sections, examples, checks, blanks }
}

/** "6 min read · 2 checks" */
export function notesMeta(stats: NotesStats): string {
  const bits = [`${stats.minutes} min read`]
  if (stats.examples > 0) bits.push(`${stats.examples} worked ${stats.examples === 1 ? 'example' : 'examples'}`)
  if (stats.checks > 0) bits.push(`${stats.checks} ${stats.checks === 1 ? 'check' : 'checks'}`)
  return bits.join(' · ')
}

// ---------------------------------------------------------------------------
// Print model: blank vs filled-in notes
// ---------------------------------------------------------------------------

export type PrintBlock =
  | { kind: 'section'; id: string; title: string; t: number | null }
  /** `md` keeps its [[blanks]]; the renderer draws them as lines (blank) or filled-in words */
  | { kind: 'text'; id: string; md: string }
  | { kind: 'rule'; id: string; title: string; md: string }
  | { kind: 'remember'; id: string; md: string }
  | {
      kind: 'example'
      id: string
      title: string | null
      prompt: string
      t: number | null
      /** null on the blank notes: the working space is left empty */
      steps: { math: string; why: string }[] | null
      /** ruled lines of working space on the blank notes (2 per step, 4–18) */
      workLines: number
      answer: string | null
    }
  | {
      kind: 'check'
      id: string
      /** 1, 2, 3 … across the whole document */
      number: number
      prompt: string
      choices: { id: string; letter: string; label: string; correct: boolean; why: string | null }[]
      /** the right letter, filled-in notes only */
      answer: string | null
    }
  | { kind: 'ponder'; id: string; prompt: string; reveal: string | null; lines: number }

export const PONDER_LINES = 3

export function workLinesFor(steps: number): number {
  return Math.min(18, Math.max(4, steps * 2))
}

/**
 * What a printed copy of the notes shows. Blank: prompts kept, fill-ins as
 * lines, example steps left as ruled working space, check answers and ponder
 * reveals hidden. Filled: everything.
 */
export function printBlocks(doc: readonly NotesBlock[], chapters: readonly VideoChapter[] | undefined, variant: NotesVariant): PrintBlock[] {
  const filled = variant === 'filled'
  const out: PrintBlock[] = []
  let section: SectionBlock | null = null
  let checkNo = 0
  for (const b of doc) {
    switch (b.kind) {
      case 'section':
        section = b
        out.push({ kind: 'section', id: b.id, title: b.title, t: sectionTime(b, chapters) })
        break
      case 'text':
        out.push({ kind: 'text', id: b.id, md: b.md })
        break
      case 'rule':
        out.push({ kind: 'rule', id: b.id, title: b.title, md: b.md })
        break
      case 'remember':
        out.push({ kind: 'remember', id: b.id, md: b.md })
        break
      case 'example':
        out.push({
          kind: 'example',
          id: b.id,
          title: exampleTitle(b, section),
          prompt: b.prompt,
          t: typeof b.t === 'number' && Number.isFinite(b.t) ? b.t : null,
          steps: filled ? b.steps.map((s) => ({ math: s.math, why: s.why })) : null,
          workLines: workLinesFor(b.steps.length),
          answer: filled ? b.answer : null,
        })
        break
      case 'check': {
        checkNo++
        const choices = b.choices.map((c, i) => ({
          id: c.id,
          letter: String.fromCharCode(65 + i),
          label: c.label,
          correct: filled && c.correct,
          why: filled && c.correct ? c.why : null,
        }))
        const right = b.choices.findIndex((c) => c.correct)
        out.push({ kind: 'check', id: b.id, number: checkNo, prompt: b.prompt, choices, answer: filled && right >= 0 ? String.fromCharCode(65 + right) : null })
        break
      }
      case 'ponder':
        out.push({ kind: 'ponder', id: b.id, prompt: b.prompt, reveal: filled ? b.reveal : null, lines: PONDER_LINES })
        break
    }
  }
  return out
}
