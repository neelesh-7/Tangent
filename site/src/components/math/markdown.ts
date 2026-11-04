/**
 * Parser for the content markdown subset used by problems, notes and
 * solutions: $inline latex$, $$display latex$$, **bold**, *italic*,
 * blank-line paragraphs and single-newline line breaks.
 *
 * The output is a plain tree (no HTML strings) so the renderer can build React
 * elements: every piece of non-math text is escaped by React. Only KaTeX output
 * is ever injected as HTML.
 *
 * Escapes outside math: `\$` is a literal dollar sign and `\*` a literal asterisk.
 */

export type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'math'; latex: string; display: boolean }
  | { type: 'break' }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }

export type Paragraph = InlineNode[]

type Segment = { type: 'text'; value: string } | { type: 'math'; latex: string; display: boolean }

/** Text that contains a blank line (paragraph separator). */
const PARAGRAPH_BREAK = /\n[ \t]*\n/

/** Splits the source into text and math segments. Unterminated `$` are literal text. */
export function splitMath(source: string): Segment[] {
  const segments: Segment[] = []
  let text = ''
  let i = 0
  const n = source.length

  const flushText = () => {
    if (text) segments.push({ type: 'text', value: text })
    text = ''
  }

  while (i < n) {
    const ch = source[i]
    if (ch === '\\' && (source[i + 1] === '$' || source[i + 1] === '*')) {
      // keep the escape for the emphasis pass to see (\* stays escaped), resolve \$ now
      text += source[i + 1] === '$' ? '\u0000DOLLAR\u0000' : '\\*'
      i += 2
      continue
    }
    if (ch === '$') {
      const display = source[i + 1] === '$'
      const open = display ? 2 : 1
      const close = findClosingDollar(source, i + open, display)
      if (close !== -1) {
        const latex = source.slice(i + open, close).trim()
        if (latex) {
          flushText()
          segments.push({ type: 'math', latex, display })
        }
        i = close + open
        continue
      }
      // no closing delimiter: literal dollar(s)
      text += display ? '$$' : '$'
      i += open
      continue
    }
    text += ch
    i++
  }
  flushText()
  return segments
}

/** Index of the closing delimiter, skipping `\$` inside the math. Inline math may not span a blank line. */
function findClosingDollar(source: string, from: number, display: boolean): number {
  for (let j = from; j < source.length; j++) {
    const ch = source[j]
    if (ch === '\\') {
      j++ // skip the escaped character (e.g. \$ or \\)
      continue
    }
    if (!display && ch === '\n' && startsBlankLine(source, j + 1)) return -1
    if (ch === '$') {
      if (display) {
        if (source[j + 1] === '$') return j
        continue
      }
      return j > from ? j : -1
    }
  }
  return -1
}

/** True when only spaces/tabs separate `from` from the next newline. */
function startsBlankLine(source: string, from: number): boolean {
  let k = from
  while (source[k] === ' ' || source[k] === '\t') k++
  return source[k] === '\n'
}

/** Groups segments into paragraphs, splitting text on blank lines. */
function toParagraphs(segments: Segment[]): Segment[][] {
  const paragraphs: Segment[][] = [[]]
  for (const seg of segments) {
    if (seg.type === 'math') {
      paragraphs[paragraphs.length - 1].push(seg)
      continue
    }
    const pieces = seg.value.split(PARAGRAPH_BREAK)
    pieces.forEach((piece, idx) => {
      if (idx > 0) paragraphs.push([])
      if (piece) paragraphs[paragraphs.length - 1].push({ type: 'text', value: piece })
    })
  }
  return paragraphs
    .map((p) => trimParagraph(p))
    .filter((p) => p.length > 0)
}

function trimParagraph(p: Segment[]): Segment[] {
  const out = [...p]
  const first = out[0]
  if (first?.type === 'text') {
    const v = first.value.replace(/^\s+/, '')
    if (v) out[0] = { type: 'text', value: v }
    else out.shift()
  }
  const lastIdx = out.length - 1
  const last = out[lastIdx]
  if (last?.type === 'text') {
    const v = last.value.replace(/\s+$/, '')
    if (v) out[lastIdx] = { type: 'text', value: v }
    else out.pop()
  }
  return out
}

// ---------------------------------------------------------------------------
// Emphasis
// ---------------------------------------------------------------------------

type Token =
  | { t: 'text'; v: string }
  | { t: 'math'; latex: string; display: boolean }
  | { t: 'br' }
  | { t: 'delim'; v: '**' | '*'; canOpen: boolean; canClose: boolean }

const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c)

/** Stand-in character for an adjacent math segment when checking delimiter flanking. */
const MATH_NEIGHBOUR = 'M'

function tokenize(paragraph: Segment[]): Token[] {
  const tokens: Token[] = []
  paragraph.forEach((seg, segIdx) => {
    if (seg.type === 'math') {
      tokens.push({ t: 'math', latex: seg.latex, display: seg.display })
      return
    }
    // Within a paragraph text and math segments alternate, so a neighbouring segment is math.
    const prevChar = segIdx > 0 ? MATH_NEIGHBOUR : undefined
    const nextChar = segIdx < paragraph.length - 1 ? MATH_NEIGHBOUR : undefined
    const s = seg.value
    let buf = ''
    const flush = () => {
      if (buf) tokens.push({ t: 'text', v: buf })
      buf = ''
    }
    for (let i = 0; i < s.length; i++) {
      const ch = s[i]
      if (ch === '\\' && s[i + 1] === '*') {
        buf += '*'
        i++
        continue
      }
      if (ch === '\n') {
        flush()
        tokens.push({ t: 'br' })
        continue
      }
      if (ch === '*') {
        const double = s[i + 1] === '*'
        const len = double ? 2 : 1
        const before = i > 0 ? s[i - 1] : prevChar
        const after = i + len < s.length ? s[i + len] : nextChar
        flush()
        tokens.push({
          t: 'delim',
          v: double ? '**' : '*',
          // CommonMark-style flanking, so "2 * 3 * 4" stays literal
          canOpen: !isSpace(after),
          canClose: !isSpace(before),
        })
        i += len - 1
        continue
      }
      buf += ch
    }
    flush()
  })
  return tokens
}

function findCloser(tokens: Token[], from: number, v: '**' | '*'): number {
  for (let j = from; j < tokens.length; j++) {
    const tok = tokens[j]
    if (tok.t === 'delim' && tok.v === v && tok.canClose) return j
  }
  return -1
}

function parseRange(tokens: Token[], start: number, end: number): InlineNode[] {
  const nodes: InlineNode[] = []
  const pushText = (value: string) => {
    const prev = nodes[nodes.length - 1]
    if (prev?.type === 'text') prev.value += value
    else nodes.push({ type: 'text', value })
  }
  let i = start
  while (i < end) {
    const tok = tokens[i]
    switch (tok.t) {
      case 'text':
        pushText(tok.v)
        i++
        break
      case 'math':
        nodes.push({ type: 'math', latex: tok.latex, display: tok.display })
        i++
        break
      case 'br':
        nodes.push({ type: 'break' })
        i++
        break
      case 'delim': {
        const close = tok.canOpen ? findCloser(tokens, i + 1, tok.v) : -1
        if (close !== -1 && close < end && close > i + 1) {
          const children = parseRange(tokens, i + 1, close)
          nodes.push(tok.v === '**' ? { type: 'strong', children } : { type: 'em', children })
          i = close + 1
        } else {
          pushText(tok.v)
          i++
        }
        break
      }
    }
  }
  return nodes
}

function restoreDollars(nodes: InlineNode[]): InlineNode[] {
  return nodes.map((node) => {
    if (node.type === 'text') return { type: 'text', value: node.value.replaceAll('\u0000DOLLAR\u0000', '$') }
    if (node.type === 'strong' || node.type === 'em') return { ...node, children: restoreDollars(node.children) }
    return node
  })
}

/** Parses the markdown subset into paragraphs of inline nodes. */
export function parseMathMarkdown(source: string): Paragraph[] {
  if (!source) return []
  const normalised = source.replace(/\r\n?/g, '\n')
  return toParagraphs(splitMath(normalised)).map((p) => {
    const tokens = tokenize(p)
    return restoreDollars(parseRange(tokens, 0, tokens.length))
  })
}

/** Plain-text rendering (no markup), e.g. for aria-labels and document titles. */
export function markdownToPlainText(source: string): string {
  const walk = (nodes: InlineNode[]): string =>
    nodes
      .map((n) => {
        switch (n.type) {
          case 'text':
            return n.value
          case 'math':
            return n.latex
          case 'break':
            return ' '
          default:
            return walk(n.children)
        }
      })
      .join('')
  return parseMathMarkdown(source)
    .map((p) => walk(p))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}
