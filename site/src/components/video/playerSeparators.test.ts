/**
 * The player's separators (owner checklist): ' · ' between facts, and between the control bar's time
 * and the chapter title. Never a bullet, a bar or an em dash: the bar once read
 * "0:00 / 11:32 (a bullet)Intro: the power rule". This reads every player source for the text a viewer
 * can see in it: its string and template literals and its JSX text, leaving out comments and code.
 * (The characters are written as escapes, so this file holds none of them. Source only: the tests run
 * without a DOM.)
 */
import { describe, expect, it } from 'vitest'
import playerSrc from './Html5Player.tsx?raw'

const SOURCES = import.meta.glob<string>(['./*.ts', './*.tsx', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true })

const BULLET = '\u2022'
const EM_DASH = '\u2014'

/** The string and template literal texts of a source, and its code with comments dropped and string contents blanked. */
function splitSource(src: string): { strings: string[]; code: string } {
  const strings: string[] = []
  let code = ''
  /** the brace depth at each open `${` of a template literal */
  const holes: number[] = []
  let depth = 0
  let i = 0
  /** reads literal text from `from` up to the first character `stops` accepts (a backslash escapes the next one) */
  const read = (from: number, stops: (j: number) => boolean) => {
    let j = from
    let text = ''
    while (j < src.length && !stops(j)) {
      if (src[j] === '\\') {
        text += src[j + 1] ?? ''
        j += 2
      } else text += src[j++]
    }
    return { text, end: j }
  }
  while (i < src.length) {
    const c = src[i]
    if (c === '/' && src[i + 1] === '/') {
      const end = src.indexOf('\n', i)
      i = end < 0 ? src.length : end
    } else if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      i = end < 0 ? src.length : end + 2
      code += ' '
    } else if (c === "'" || c === '"') {
      // a quote never spans lines: an apostrophe in JSX text ends its "string" at the line's end
      const { text, end } = read(i + 1, (j) => src[j] === c || src[j] === '\n')
      strings.push(text)
      code += `${c}${c}`
      i = src[end] === c ? end + 1 : end
    } else if (c === '`' || (c === '}' && holes.at(-1) === depth)) {
      if (c === '}') holes.pop()
      const { text, end } = read(i + 1, (j) => src[j] === '`' || (src[j] === '$' && src[j + 1] === '{'))
      strings.push(text)
      code += '``'
      if (src[end] === '$') {
        holes.push(depth)
        i = end + 2
      } else i = end + 1
    } else {
      if (c === '{') depth++
      else if (c === '}') depth--
      code += c
      i++
    }
  }
  return { strings, code }
}

/**
 * JSX text in a .tsx source's code: what follows a tag's closing > (not an arrow's) up to the next tag
 * or {expression} on the same line, and lines of their own under a tag (where the bullet was).
 */
function jsxText(code: string): string[] {
  const inline = [...code.matchAll(/(?<![=-])>([^<>{}\n]+)(?=[<{])/g)].map((m) => m[1])
  const lines = code.split('\n')
  const own = lines.filter((line, k) => {
    const prev = lines
      .slice(0, k)
      .reverse()
      .find((l) => l.trim() !== '')
      ?.trimEnd()
    const t = line.trim()
    return t !== '' && prev !== undefined && prev.endsWith('>') && !prev.endsWith('=>') && !/^[<{}()/*]/.test(t)
  })
  return [...inline, ...own].map((t) => t.trim()).filter(Boolean)
}

/** a separator nobody should see: a bullet, an em dash, a bar or an en dash with a space on each side */
const IN_STRING = /\u2022|\u2014|\s\|\s|\s\u2013\s/
/** in JSX text even a bare bar is a separator */
const IN_JSX = /\u2022|\u2014|\||\s\u2013\s/

/** the separators a viewer could see in a source */
function separatorsIn(src: string, tsx: boolean): string[] {
  const { strings, code } = splitSource(src)
  return [...strings.filter((t) => IN_STRING.test(t)), ...(tsx ? jsxText(code).filter((t) => IN_JSX.test(t)) : [])]
}

/** a bullet or an em dash written as a JS escape or an HTML entity, which the finder reads as plain letters */
const ESCAPED = /\\u2022|\\u\{2022\}|&bull;|&#8226;|&#x2022;|\\u2014|\\u\{2014\}|&mdash;|&#8212;|&#x2014;/i

describe('the separator finder', () => {
  it('finds a bullet, a bar or an em dash between the time and the chapter, in a string or as JSX text', () => {
    // the control bar before Dec 1: a bullet on a line of its own inside a span
    expect(separatorsIn(`<span aria-hidden="true" className="mr-2">\n  ${BULLET}\n</span>`, true)).toEqual([BULLET])
    expect(separatorsIn('<span>{time}</span><span> | </span><span>{title}</span>', true)).toEqual(['|'])
    expect(separatorsIn('const label = `${time} | ${title}`', false)).toEqual([' | '])
    expect(separatorsIn("const label = [time, title].join(' | ')", false)).toEqual([' | '])
    expect(separatorsIn(`const label = [time, title].join(' ${EM_DASH} ')`, false)).toEqual([` ${EM_DASH} `])
  })

  it('leaves the dot, types, arrows, comments and class names alone', () => {
    expect(separatorsIn('<span className="mr-2 text-white/40">\n  ·\n</span>', true)).toEqual([])
    expect(separatorsIn(`const a = useState<HTMLElement | null>(null)\nconst b: 'dark' | 'light' = 'dark'\n// a | b ${BULLET} c\n/* ${BULLET} */`, true)).toEqual([])
    expect(separatorsIn("const f = (v: number | null) =>\n  v ?? 0\nconst c = 'w-[calc(100%-1rem)] after:content-[\\'\\']'", true)).toEqual([])
  })

  it('also knows a bullet or an em dash written as an escape or an entity', () => {
    for (const s of ["' \\u2022 '", "' \\u{2014} '", '<span>&bull;</span>', '<span>&mdash;</span>', '<span>&#8226;</span>']) {
      expect(ESCAPED.test(s), s).toBe(true)
    }
    expect(ESCAPED.test("' \\u00b7 ' &middot;")).toBe(false)
  })
})

describe('the player', () => {
  it('found its sources', () => {
    expect(Object.keys(SOURCES)).toEqual(expect.arrayContaining(['./Html5Player.tsx', './EndCard.tsx', './SeekBar.tsx', './VolumeControl.tsx']))
    expect(Object.keys(SOURCES).filter((f) => f.endsWith('.test.ts'))).toEqual([])
  })

  it('never shows a bullet, a bar or an em dash as a separator', () => {
    const hits = Object.entries(SOURCES).flatMap(([file, src]) => separatorsIn(src, file.endsWith('.tsx')).map((t) => `${file}: ${JSON.stringify(t)}`))
    expect(hits).toEqual([])
  })

  it('has no bullet anywhere in its sources, comments included, and no bullet or em dash as an escape or an entity', () => {
    const hits = Object.entries(SOURCES).flatMap(([file, src]) =>
      src.split('\n').flatMap((line, k) => (line.includes(BULLET) || ESCAPED.test(line) ? [`${file}:${k + 1}: ${line.trim()}`] : [])),
    )
    expect(hits).toEqual([])
  })

  it('puts a dot between the time and the chapter title in the control bar', () => {
    const readout = playerSrc.slice(playerSrc.indexOf('function TimeReadout('))
    // the title with its typed powers raised (chapterTitles.test.ts)
    expect(readout).toMatch(/<span aria-hidden="true" className="mr-2 text-white\/40">\s*·\s*<\/span>\s*<CaretText text=\{chapter\.title\} \/>/)
  })
})
