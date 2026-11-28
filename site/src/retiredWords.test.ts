import { describe, expect, it } from 'vitest'

/**
 * Skills, mastery levels and the mastery challenge were taken off the site (owner, Nov 28): nothing a
 * student or the admin sees may name them. The engine still uses skills to pick, generate and
 * schedule questions, so the word stays in identifiers, ids and comments; this guard looks only at
 * what a component renders: JSX text, the text-bearing attributes below (as plain strings, or the
 * strings and template text inside their braces) and strings a children expression or a document
 * title shows. A small scanner reads each .tsx file (no TypeScript parser ships with this repo's
 * TypeScript 7), skipping comments, string ids and comparisons. Vite's ?raw glob keeps this free of
 * node:fs.
 */
const FILES = import.meta.glob(['/src/**/*.tsx', '!/src/engine/**', '!/src/content/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const RETIRED = /\b(?:skills?|mastery|challenges?|proficient|familiar|mastered)\b/i

/** Attributes whose value is shown or read out: native ones and the site's own text props. */
const TEXT_ATTRS = new Set([
  'aria-label',
  'aria-description',
  'aria-roledescription',
  'aria-valuetext',
  'title',
  'alt',
  'placeholder',
  'label',
  'description',
  'eyebrow',
  'subtitle',
  'caption',
])

interface Shown {
  line: number
  /** 'text', 'children', `${attribute}=` or 'document title' */
  where: string
  text: string
}

const IDENT = /[\w$]/
/** After one of these (or `return`, `typeof`), a `/` starts a regular expression, not a division. */
const BEFORE_REGEX = '(,=:[!&|?{};>'
/** After one of these (or `return`), a `<` followed by a letter starts a JSX element, not a comparison or type arguments. */
const BEFORE_JSX = '(,=:?&|{}[;>'
/** A string after one of these, and before one of the next, is what the expression evaluates to. */
const RESULT_BEFORE = '{?:&|'
const RESULT_AFTER = '}:)'

/** What a .tsx file renders as text, with its line numbers. */
function shownText(src: string): Shown[] {
  const out: Shown[] = []
  const lineStarts = [0]
  for (let k = 0; k < src.length; k++) if (src[k] === '\n') lineStarts.push(k + 1)
  const lineOf = (pos: number) => {
    let lo = 0
    let hi = lineStarts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (lineStarts[mid] <= pos) lo = mid
      else hi = mid - 1
    }
    return lo + 1
  }
  const add = (pos: number, where: string, text: string) => {
    if (text.trim()) out.push({ line: lineOf(pos), where, text: text.replace(/\s+/g, ' ').trim() })
  }
  let i = 0

  const skipComment = (): boolean => {
    if (src[i] !== '/') return false
    if (src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++
      return true
    }
    if (src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      i = end < 0 ? src.length : end + 2
      return true
    }
    return false
  }
  const skipSpace = () => {
    for (;;) {
      while (i < src.length && /\s/.test(src[i])) i++
      if (!skipComment()) return
    }
  }
  const readQuoted = (): string => {
    const q = src[i++]
    let s = ''
    while (i < src.length && src[i] !== q) {
      if (src[i] === '\\') i++
      s += src[i++] ?? ''
    }
    i++
    return s
  }

  /** Code up to the `}` that closes the current braces (or the end); `where` names a text-bearing spot. */
  const code = (where: string | null): void => {
    let depth = 0
    let prev = '{'
    let keyword = false
    while (i < src.length) {
      const c = src[i]
      if (/\s/.test(c)) {
        i++
        continue
      }
      if (skipComment()) continue
      const start = i
      if (c === "'" || c === '"') {
        const s = readQuoted()
        if (where && depth === 0 && RESULT_BEFORE.includes(prev)) {
          const after = i
          skipSpace()
          if (RESULT_AFTER.includes(src[i] ?? '}')) add(start, where, s)
          i = after
        }
        prev = 'x'
        keyword = false
        continue
      }
      if (c === '`') {
        template(depth === 0 ? where : null)
        prev = 'x'
        keyword = false
        continue
      }
      if (c === '/' && (BEFORE_REGEX.includes(prev) || keyword)) {
        i++
        let inClass = false
        while (i < src.length && (src[i] !== '/' || inClass) && src[i] !== '\n') {
          if (src[i] === '\\') i++
          else if (src[i] === '[') inClass = true
          else if (src[i] === ']') inClass = false
          i++
        }
        i++
        while (IDENT.test(src[i] ?? '')) i++
        prev = 'x'
        keyword = false
        continue
      }
      if (c === '<' && /[A-Za-z>]/.test(src[i + 1] ?? '') && (BEFORE_JSX.includes(prev) || keyword)) {
        element()
        prev = ')'
        keyword = false
        continue
      }
      if (c === '{') depth++
      if (c === '}') {
        if (depth === 0) {
          i++
          return
        }
        depth--
      }
      if (IDENT.test(c)) {
        let word = ''
        while (i < src.length && IDENT.test(src[i])) word += src[i++]
        keyword = word === 'return' || word === 'typeof'
        prev = 'x'
        continue
      }
      prev = c
      keyword = false
      i++
    }
  }

  /** A template literal: its text is shown wherever its spot is; its substitutions are code. */
  const template = (where: string | null) => {
    i++
    let part = ''
    let partStart = i
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') {
        part += src[i + 1] ?? ''
        i += 2
      } else if (src[i] === '$' && src[i + 1] === '{') {
        if (where) add(partStart, where, part)
        part = ''
        i += 2
        code(where)
        partStart = i
      } else part += src[i++]
    }
    if (where) add(partStart, where, part)
    i++
  }

  /** A JSX element from its `<`: attributes, then children up to its closing tag. */
  const element = () => {
    i++
    while (i < src.length && /[\w.:-]/.test(src[i])) i++
    if (src[i] === '<') {
      // type arguments: <Tabs<TabId> …>
      for (let depth = 0; i < src.length; i++) {
        if (src[i] === '<') depth++
        else if (src[i] === '>' && --depth === 0) break
      }
      i++
    }
    for (;;) {
      skipSpace()
      if (i >= src.length) return
      if (src[i] === '/' && src[i + 1] === '>') {
        i += 2
        return
      }
      if (src[i] === '>') {
        i++
        children()
        return
      }
      if (src[i] === '{') {
        i++
        code(null)
        continue
      }
      let name = ''
      while (i < src.length && !/[\s=/>{]/.test(src[i])) name += src[i++]
      if (!name) {
        // a stray character: step over it rather than loop
        i++
        continue
      }
      skipSpace()
      if (src[i] !== '=') continue
      i++
      skipSpace()
      const shown = TEXT_ATTRS.has(name) ? `${name}=` : null
      if (src[i] === '"' || src[i] === "'") {
        const start = i
        const s = readQuoted()
        if (shown) add(start, shown, s)
      } else if (src[i] === '{') {
        i++
        code(shown)
      } else if (src[i] === '<') element()
    }
  }

  /** Children: text runs, `{…}` expressions and nested elements, up to and including the closing tag. */
  const children = () => {
    while (i < src.length) {
      const start = i
      while (i < src.length && src[i] !== '<' && src[i] !== '{') i++
      add(start, 'text', src.slice(start, i))
      if (i >= src.length) return
      if (src[i] === '{') {
        i++
        code('children')
      } else if (src[i + 1] === '/') {
        while (i < src.length && src[i] !== '>') i++
        i++
        return
      } else element()
    }
  }

  // top level: a stray `}` ends one pass of `code`, never the scan
  while (i < src.length) code(null)

  // document titles: the strings and template text handed to useDocumentTitle
  for (const m of src.matchAll(/useDocumentTitle\(/g)) {
    i = (m.index ?? 0) + m[0].length - 1
    const open = i
    let depth = 0
    for (; i < src.length; i++) {
      if (src[i] === '(') depth++
      else if (src[i] === ')' && --depth === 0) break
    }
    for (const lit of src.slice(open, i).matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) add(open, 'document title', lit[2].replace(/\$\{[^}]*\}/g, ' '))
  }
  return out
}

describe('the scanner', () => {
  const words = (src: string) => shownText(src).filter((s) => RETIRED.test(s.text))

  it('finds the retired words in JSX text, beside an expression and in text attributes', () => {
    expect(words('const A = () => <p className="x">Review your skills</p>')).toHaveLength(1)
    expect(words('function B() {\n  return (\n    <p>\n      {n} skills left\n    </p>\n  )\n}')).toEqual([{ line: 4, where: 'text', text: 'skills left' }])
    expect(words('const C = <span aria-label="Skill level" />')[0]).toMatchObject({ where: 'aria-label=' })
    expect(words("const D = <Badge title={done ? 'Mastered' : 'Open'} />")[0]).toMatchObject({ where: 'title=', text: 'Mastered' })
    expect(words('const E = <i aria-label={`${n} skills due`} />')[0]).toMatchObject({ text: 'skills due' })
    expect(words("const F = <p>{n === 1 ? 'challenge' : 'tests'}</p>")[0]).toMatchObject({ where: 'children', text: 'challenge' })
    expect(words("export default function G() {\n  useDocumentTitle('Mastery challenge')\n}")[0]).toMatchObject({ where: 'document title', line: 2 })
  })

  it('leaves identifiers, ids, comparisons, type arguments and comments alone', () => {
    const src = [
      '// the old skill grid and the mastery challenge',
      "import { getSkill } from '../content'",
      "const [skill, setSkill] = useState<string>('skill')",
      'const re = /skill=/',
      'export function H({ lesson }: { lesson: Lesson }) {',
      '  /* mastery squares were here */',
      '  return (',
      '    <Row skill={skill} key={lesson.skills[0]} data-kind="challenge">',
      '      {/* skill practice link */}',
      "      {a.mode === 'challenge' ? null : <p>Practice</p>}",
      '      {lesson.skills.length > 0 ? <span title="Practice the lesson">{getSkill(id)?.lessonId}</span> : null}',
      "      <Link to={`/practice/${id}?skill=${key}`} aria-label={label}>",
      '        Practice',
      '      </Link>',
      '    </Row>',
      '  )',
      '}',
    ].join('\n')
    expect(words(src)).toEqual([])
    expect(shownText(src).map((s) => s.text)).toEqual(['Practice', 'Practice the lesson', 'Practice'])
  })
})

describe('what the site shows', () => {
  it('reads every component and page (and finds their text)', () => {
    expect(Object.keys(FILES).length).toBeGreaterThan(150)
    expect(Object.keys(FILES)).toContain('/src/components/layout/SiteFooter.tsx')
    expect(shownText(FILES['/src/components/layout/SiteFooter.tsx']).some((s) => s.text.includes('Free for every student.'))).toBe(true)
    expect(shownText(FILES['/src/pages/PracticePage.tsx']).length).toBeGreaterThan(0)
  })

  it('never names a skill, a mastery level or the mastery challenge', () => {
    const hits = Object.entries(FILES).flatMap(([file, src]) =>
      shownText(src)
        .filter((s) => RETIRED.test(s.text))
        .map((s) => `${file}:${s.line} (${s.where}) ${s.text.slice(0, 120)}`),
    )
    expect(hits).toEqual([])
  })
})
