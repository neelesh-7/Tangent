/**
 * Text folding for search: lower case, no accents, superscripts as digits
 * ("x²" → "x2"), LaTeX commands and markdown markers dropped. `fold` keeps a
 * map back to the original string so matches can be highlighted in place.
 */

const SUPER: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  'ⁿ': 'n', 'ᵦ': 'b', 'ˣ': 'x', 'ᵃ': 'a', 'ᵇ': 'b',
}

const COMBINING = /[̀-ͯ]/g

/** One original character → its folded form (may be empty). */
export function foldChar(c: string): string {
  const sup = SUPER[c]
  if (sup !== undefined) return sup
  return c.normalize('NFD').replace(COMBINING, '').toLowerCase()
}

export interface Folded {
  text: string
  /** map[i] = index in the original string of folded character i */
  map: number[]
}

export function fold(input: string): Folded {
  let text = ''
  const map: number[] = []
  for (let i = 0; i < input.length; i++) {
    const f = foldChar(input[i])
    for (let k = 0; k < f.length; k++) {
      text += f[k]
      map.push(i)
    }
  }
  return { text, map }
}

export const foldText = (input: string): string => fold(input).text

const isWordChar = (c: string | undefined): boolean => c !== undefined && /[a-z0-9]/.test(c)

/** Folded alphanumeric tokens: "The Chain Rule (Part I)" → ["the", "chain", "rule", "part", "i"]. */
export function tokenize(input: string): string[] {
  return foldText(input)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

/**
 * Markdown with $latex$ → plain prose for indexing and snippets. Maths is
 * dropped (it only adds noise like "frac" or "3x 3-1"); "**" etc. removed.
 */
export function plainText(md: string): string {
  return md
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$]*\$/g, ' ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[$*_`#>{}^\\[\]]/g, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s+([,.;:)])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

const STOP_WORDS = new Set(['the', 'a', 'an', 'of', 'and', 'to', 'in', 'for', 'on', 'with', 'by', 'is', 'how', 'do', 'i', 'what'])

/** Query tokens, without stop words unless the query is only stop words. */
export function queryTokens(query: string): string[] {
  const all = tokenize(query)
  const kept = all.filter((t) => !STOP_WORDS.has(t))
  const tokens = kept.length > 0 ? kept : all
  return [...new Set(tokens)]
}

/**
 * Ranges [start, end) in `text` where a query token matches the start of a
 * word (prefix match, the same rule search uses), merged and sorted.
 */
export function matchRanges(text: string, tokens: readonly string[]): [number, number][] {
  if (tokens.length === 0 || !text) return []
  const { text: f, map } = fold(text)
  const ranges: [number, number][] = []
  for (let i = 0; i < f.length; i++) {
    if (!isWordChar(f[i]) || isWordChar(f[i - 1])) continue
    let best = 0
    for (const t of tokens) if (t.length > best && f.startsWith(t, i)) best = t.length
    if (best > 0) ranges.push([map[i], map[i + best - 1] + 1])
  }
  ranges.sort((a, b) => a[0] - b[0])
  const merged: [number, number][] = []
  for (const r of ranges) {
    const last = merged[merged.length - 1]
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1])
    else merged.push([r[0], r[1]])
  }
  return merged
}

export interface TextSegment {
  text: string
  hit: boolean
}

/** Split `text` into plain and highlighted segments for the query. */
export function highlight(text: string, query: string): TextSegment[] {
  const ranges = matchRanges(text, queryTokens(query))
  if (ranges.length === 0) return [{ text, hit: false }]
  const out: TextSegment[] = []
  let at = 0
  for (const [s, e] of ranges) {
    if (s > at) out.push({ text: text.slice(at, s), hit: false })
    out.push({ text: text.slice(s, e), hit: true })
    at = e
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false })
  return out
}

/** About `radius` characters either side of the first match, with ellipses. Null when nothing matches. */
export function snippetAround(text: string, tokens: readonly string[], radius = 70): string | null {
  const ranges = matchRanges(text, tokens)
  if (ranges.length === 0) return null
  const [s] = ranges[0]
  if (text.length <= radius * 2) return text
  let from = Math.max(0, s - radius)
  let to = Math.min(text.length, s + radius)
  // snap to word boundaries
  if (from > 0) {
    const sp = text.indexOf(' ', from)
    if (sp !== -1 && sp < s) from = sp + 1
  }
  if (to < text.length) {
    const sp = text.lastIndexOf(' ', to)
    if (sp > s) to = sp
  }
  return `${from > 0 ? '… ' : ''}${text.slice(from, to).trim()}${to < text.length ? ' …' : ''}`
}
