/**
 * Client-side search over the content registry: lessons (titles, summaries,
 * goals, notes), units, video chapters ("video moments") and skills.
 * Coming-soon lessons are included and flagged so the UI can label them.
 *
 * Scoring: every query token must prefix-match a word somewhere in the
 * document (stop words ignored). Each token scores its best field weight
 * (title 3, video chapter 2, everything else 1; an exact word beats a prefix),
 * plus a bonus when the whole query appears in the title. Video moments and
 * skills must match on their own title too. Lessons rank above
 * units, video moments and skills on ties; coming-soon items rank a little
 * lower than ready ones.
 */
import { lessonNumber, paths, unitHeading } from '../../components/course/courseHelpers'
import { formatClock } from '../../components/ui/format'
import type { Course, Lesson, NotesBlock, Unit } from '../../content/types'
import type { Skill } from '../../engine/types'
import { foldText, plainText, queryTokens, snippetAround, tokenize } from './normalize'

export { highlight, queryTokens, type TextSegment } from './normalize'

export type SearchKind = 'lesson' | 'unit' | 'moment' | 'skill'
export type SearchGroup = 'lessons' | 'moments' | 'skills'

export const SEARCH_GROUPS: { id: SearchGroup; label: string }[] = [
  { id: 'lessons', label: 'Lessons' },
  { id: 'moments', label: 'Video moments' },
  { id: 'skills', label: 'Skills' },
]

interface IndexedField {
  text: string
  tokens: string[]
  weight: number
  /** may be shown as the result's snippet when it holds the match */
  snippet: boolean
}

export interface SearchDoc {
  id: string
  kind: SearchKind
  group: SearchGroup
  title: string
  /** "Lesson 1.4 · Unit 1: Derivatives", "The Power Rule · 3:47" */
  context: string
  /** default line under the title */
  summary: string
  href: string
  comingSoon: boolean
  extension: boolean
  /** video moments: seconds from the start */
  t?: number
  /** course order, for stable ties */
  order: number
  fields: IndexedField[]
  foldedTitle: string
}

export interface SearchHit {
  doc: SearchDoc
  score: number
  /** the line to show under the title (summary, or text around the match) */
  snippet: string
}

const W_TITLE = 3
const W_CHAPTER = 2
const W_TEXT = 1
const KIND_WEIGHT: Record<SearchKind, number> = { lesson: 1, unit: 0.9, moment: 0.8, skill: 0.7 }
const COMING_SOON_WEIGHT = 0.85

const field = (text: string, weight: number, snippet = false): IndexedField => ({ text, tokens: tokenize(text), weight, snippet })

function notesDocText(blocks: readonly NotesBlock[]): IndexedField[] {
  const out: IndexedField[] = []
  for (const b of blocks) {
    switch (b.kind) {
      case 'section':
        out.push(field(b.title, 1.5))
        break
      case 'text':
      case 'remember':
        out.push(field(plainText(b.md), W_TEXT, true))
        break
      case 'rule':
        out.push(field(b.title, 1.5), field(plainText(b.md), W_TEXT, true))
        break
      case 'example':
        out.push(field(b.title, 1.5), field(plainText(b.prompt), W_TEXT, true))
        break
      case 'check':
      case 'ponder':
        out.push(field(plainText(b.prompt), W_TEXT, true))
        break
    }
  }
  return out
}

function make(doc: Omit<SearchDoc, 'foldedTitle'>): SearchDoc {
  return { ...doc, foldedTitle: tokenize(doc.title).join(' ') }
}

/** Build the index. Pure: pass the registry's courses and skills. */
export function buildSearchIndex(courses: readonly Course[], skills: Readonly<Record<string, Skill>>): SearchDoc[] {
  const docs: SearchDoc[] = []
  let order = 0
  for (const course of courses) {
    if (course.status !== 'ready') continue
    for (const unit of course.units) {
      const ready = unit.lessons.filter((l) => l.status === 'ready')
      docs.push(
        make({
          id: unit.id,
          kind: 'unit',
          group: 'lessons',
          title: unitHeading(unit),
          context: unit.lessons.length === 0 ? 'Coming later' : `${unit.lessons.length} lessons${ready.length ? ` · ${ready.length} recorded` : ' · videos coming soon'}`,
          summary: unit.lessons.length === 0 ? '' : unit.summary,
          href: paths.unit(course, unit),
          comingSoon: ready.length === 0,
          extension: false,
          order: order++,
          fields: [field(unit.title, W_TITLE), field(`unit ${unit.number}`, W_TEXT), ...(unit.lessons.length ? [field(unit.summary, W_TEXT, true)] : [])],
        }),
      )
      for (const lesson of unit.lessons) docs.push(...lessonDocs(course, unit, lesson, skills, () => order++))
    }
  }
  return docs
}

function lessonDocs(course: Course, unit: Unit, lesson: Lesson, skills: Readonly<Record<string, Skill>>, nextOrder: () => number): SearchDoc[] {
  const ready = lesson.status === 'ready'
  const href = paths.lesson(course, unit, lesson)
  const num = lessonNumber(unit, lesson)
  const out: SearchDoc[] = []
  const fields: IndexedField[] = [field(lesson.title, W_TITLE), field(lesson.summary, W_TEXT, true)]
  if (ready) {
    for (const g of lesson.goals ?? []) fields.push(field(g, W_TEXT, true))
    if (lesson.notes) for (const para of lesson.notes.split(/\n{2,}/)) fields.push(field(plainText(para), W_TEXT, true))
    if (lesson.notesDoc) fields.push(...notesDocText(lesson.notesDoc))
    for (const id of lesson.skills) {
      const sk = skills[id]
      if (sk) fields.push(field(sk.title, W_TEXT))
    }
  }
  out.push(
    make({
      id: lesson.id,
      kind: 'lesson',
      group: 'lessons',
      title: lesson.title,
      context: `Lesson ${num} · ${unitHeading(unit)}`,
      summary: lesson.summary,
      href,
      comingSoon: !ready,
      extension: lesson.extension === true,
      order: nextOrder(),
      fields,
    }),
  )
  if (!ready) return out

  for (const [i, ch] of (lesson.video?.chapters ?? []).entries()) {
    out.push(
      make({
        id: `${lesson.id}#t${i}`,
        kind: 'moment',
        group: 'moments',
        title: ch.title,
        context: `${lesson.title} · ${formatClock(ch.t)}`,
        summary: '',
        href: `${href}?t=${Math.floor(ch.t)}`,
        comingSoon: false,
        extension: false,
        t: ch.t,
        order: nextOrder(),
        fields: [field(ch.title, W_CHAPTER), field(lesson.title, 0.5)],
      }),
    )
  }
  for (const id of lesson.skills) {
    const sk = skills[id]
    if (!sk) continue
    out.push(
      make({
        id: `${lesson.id}~${id}`,
        kind: 'skill',
        group: 'skills',
        title: sk.title,
        context: `Lesson ${num} · ${lesson.title}`,
        summary: sk.description,
        href: paths.skillPractice(lesson.id, id),
        comingSoon: false,
        extension: false,
        order: nextOrder(),
        fields: [field(sk.title, W_TITLE), field(sk.description, W_TEXT, true), field(lesson.title, 0.5)],
      }),
    )
  }
  return out
}

/** Video moments and skills must match on their own title, not only on their lesson's name. */
const NEEDS_TITLE_MATCH: ReadonlySet<SearchKind> = new Set(['moment', 'skill'])

function matchesTitle(doc: SearchDoc, tokens: readonly string[]): boolean {
  const title = doc.fields[0]
  return tokens.some((t) => title.tokens.some((w) => w.startsWith(t)))
}

function tokenScore(doc: SearchDoc, token: string): number {
  let best = 0
  for (const f of doc.fields) {
    for (const t of f.tokens) {
      if (t.length < token.length) continue
      const m = t === token ? 1 : t.startsWith(token) ? (token.length >= 3 ? 0.75 : 0.4) : 0
      if (m * f.weight > best) best = m * f.weight
    }
  }
  return best
}

function bestSnippet(doc: SearchDoc, tokens: readonly string[]): string {
  const titleHit = tokens.every((t) => doc.fields[0]?.tokens.some((w) => w.startsWith(t)))
  if (!titleHit) {
    for (const f of doc.fields) {
      if (!f.snippet) continue
      const s = snippetAround(f.text, tokens)
      if (s) return s
    }
  }
  return doc.summary
}

/** Ranked hits for a query (empty for a blank query). */
export function searchDocs(docs: readonly SearchDoc[], query: string, opts: { limit?: number } = {}): SearchHit[] {
  const tokens = queryTokens(query)
  if (tokens.length === 0) return []
  const phrase = tokens.join(' ')
  const hits: SearchHit[] = []
  for (const doc of docs) {
    let score = 0
    for (const t of tokens) {
      const s = tokenScore(doc, t)
      if (s === 0) {
        score = 0
        break
      }
      score += s
    }
    if (score === 0) continue
    if (NEEDS_TITLE_MATCH.has(doc.kind) && !matchesTitle(doc, tokens)) continue
    if (doc.foldedTitle.includes(phrase)) score += 1.5
    if (doc.foldedTitle.startsWith(phrase) || doc.foldedTitle.startsWith(`the ${phrase}`)) score += 0.5
    score *= KIND_WEIGHT[doc.kind] * (doc.comingSoon ? COMING_SOON_WEIGHT : 1)
    hits.push({ doc, score, snippet: '' })
  }
  hits.sort((a, b) => b.score - a.score || a.doc.order - b.doc.order)
  const limited = opts.limit !== undefined ? hits.slice(0, opts.limit) : hits
  for (const h of limited) h.snippet = bestSnippet(h.doc, tokens)
  return limited
}

/** Hits split into Lessons · Video moments · Skills, each keeping rank order. */
export function groupHits(hits: readonly SearchHit[]): Record<SearchGroup, SearchHit[]> {
  const out: Record<SearchGroup, SearchHit[]> = { lessons: [], moments: [], skills: [] }
  for (const h of hits) out[h.doc.group].push(h)
  return out
}

/** Folded form of a query, for comparing "did the query change". */
export const normalizeQuery = (q: string): string => foldText(q).replace(/\s+/g, ' ').trim()
