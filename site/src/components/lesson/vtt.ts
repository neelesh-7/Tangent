/**
 * A small WebVTT reader for the lesson transcript (no dependency), plus the
 * step that turns caption cues into readable transcript rows.
 *
 * Captions break mid-sentence every ~5 s, so rows are rebuilt from the words:
 * each word gets a time interpolated inside its cue, and a row ends at a
 * sentence end (or, for long sentences, at a comma once it is long enough, or
 * at a hard length cap) so every row stays within about two lines.
 */

export interface Cue {
  /** seconds */
  start: number
  /** seconds */
  end: number
  /** cue text with tags removed and lines joined by spaces */
  text: string
}

export interface TranscriptRow {
  /** seconds: when the row's first word is spoken (estimated within its cue) */
  t: number
  /** seconds: when the next row starts (or the last cue ends) */
  end: number
  text: string
}

/** "01:02:03.500", "02:03.500", "2:03" or "02:03,500" → seconds; null when it isn't a timestamp. */
export function parseTimestamp(raw: string): number | null {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/.exec(raw.trim())
  if (!m) return null
  const h = m[1] ? Number(m[1]) : 0
  const min = Number(m[2])
  const sec = Number(m[3])
  if (min > 59 || sec > 59) return null
  const frac = m[4] ? Number(m[4].padEnd(3, '0')) / 1000 : 0
  return h * 3600 + min * 60 + sec + frac
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', lrm: '', rlm: '' }

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ''
    }
    const v = ENTITIES[name.toLowerCase()]
    return v === undefined ? whole : v
  })
}

/** Cue payload → plain text: tags (<v Name>, <c.x>, <i>, <00:01.000>) removed, entities decoded, whitespace collapsed. */
export function cueText(lines: readonly string[]): string {
  return decodeEntities(lines.join(' ').replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}

const TIMING = /^(\S+)\s+-->\s+(\S+)/

/**
 * Parses a WebVTT file into cues, in file order. Tolerant: skips the header,
 * NOTE / STYLE / REGION blocks, cue identifiers and cue settings, accepts
 * CRLF line endings and a BOM, and drops cues with bad timings or no text.
 * Never throws.
 */
export function parseVtt(source: string): Cue[] {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const blocks = text.split(/\n[ \t]*\n/)
  const cues: Cue[] = []
  for (const block of blocks) {
    const lines = block.split('\n').filter((l, i, all) => !(i === all.length - 1 && l.trim() === ''))
    // the timing line is the first or (after a cue identifier) the second line
    const timingIndex = lines.findIndex((l, i) => i < 2 && l.includes('-->'))
    if (timingIndex < 0) continue // header, NOTE, STYLE, REGION or junk
    const m = TIMING.exec(lines[timingIndex].trim())
    if (!m) continue
    const start = parseTimestamp(m[1])
    const end = parseTimestamp(m[2])
    if (start === null || end === null || end < start) continue
    const body = cueText(lines.slice(timingIndex + 1))
    if (!body) continue
    cues.push({ start, end, text: body })
  }
  return cues
}

export interface RowOptions {
  /** a sentence shorter than this joins the next one ("Okay. So first, …") */
  minChars?: number
  /** past this length a row may end at a comma, semicolon or colon */
  softChars?: number
  /** a row never grows past this length (about two lines) */
  maxChars?: number
}

const SENTENCE_END = /[.!?…]["'”’)\]]*$/
const CLAUSE_END = /[,;:]["'”’)\]]*$/

/** Words of every cue, each with the time it is (roughly) spoken. */
function timedWords(cues: readonly Cue[]): { w: string; t: number }[] {
  const out: { w: string; t: number }[] = []
  let prev = 0
  for (const cue of cues) {
    const len = cue.text.length
    const span = Math.max(0, cue.end - cue.start)
    const re = /\S+/g
    let m: RegExpExecArray | null
    while ((m = re.exec(cue.text))) {
      const est = len > 0 ? cue.start + (span * m.index) / len : cue.start
      // caption cues overlap a little; keep the word times in order
      prev = Math.max(prev, Math.round(est * 100) / 100)
      out.push({ w: m[0], t: prev })
    }
  }
  return out
}

/** Readable transcript rows (sentences of at most ~2 lines) from caption cues. */
export function transcriptRows(cues: readonly Cue[], opts: RowOptions = {}): TranscriptRow[] {
  const minChars = opts.minChars ?? 24
  const softChars = opts.softChars ?? 70
  const maxChars = opts.maxChars ?? 130
  const words = timedWords(cues)
  const rows: TranscriptRow[] = []
  let text = ''
  let t = 0
  const push = () => {
    if (text) rows.push({ t, end: t, text })
    text = ''
  }
  for (let i = 0; i < words.length; i++) {
    const { w, t: wt } = words[i]
    if (!text) t = wt
    else if (text.length + 1 + w.length > maxChars) {
      push()
      t = wt
    }
    text = text ? `${text} ${w}` : w
    const len = text.length
    if ((SENTENCE_END.test(w) && len >= minChars) || (CLAUSE_END.test(w) && len >= softChars) || len >= maxChars) push()
  }
  push()
  const last = cues.length > 0 ? Math.max(...cues.map((c) => c.end)) : 0
  for (let i = 0; i < rows.length; i++) rows[i].end = i + 1 < rows.length ? rows[i + 1].t : Math.max(rows[i].t, last)
  return rows
}

/** Index of the row being spoken at `time` (rows sorted by start), or -1 before the first row. */
export function rowIndexAt(rows: readonly { t: number }[], time: number): number {
  if (!Number.isFinite(time)) return -1
  let lo = 0
  let hi = rows.length - 1
  let found = -1
  // small tolerance so a seek to a row's own start highlights that row
  const at = time + 0.05
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (rows[mid].t <= at) {
      found = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return found
}

/** Lower-case, accent-free text for searching ("Déjà" → "deja"). */
export function foldForSearch(s: string): string {
  return s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase()
}

/**
 * Ranges [start, end) of every case- and accent-insensitive occurrence of
 * `query` in `text`, for highlighting. Empty for a blank query.
 */
export function matchRanges(text: string, query: string): [number, number][] {
  const q = foldForSearch(query.trim())
  if (!q) return []
  // fold character by character so the ranges map back onto the original text
  const map: number[] = []
  let folded = ''
  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i) ?? 0
    const ch = String.fromCodePoint(cp)
    const f = foldForSearch(ch)
    for (let k = 0; k < f.length; k++) map.push(i)
    folded += f
    i += ch.length
  }
  map.push(text.length)
  const out: [number, number][] = []
  let from = 0
  for (;;) {
    const at = folded.indexOf(q, from)
    if (at < 0) break
    // map has one extra entry (text.length), so the end index is always defined
    out.push([map[at], map[at + q.length]])
    from = at + q.length
  }
  return out
}
