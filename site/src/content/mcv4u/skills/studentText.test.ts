/**
 * The text every skill shows a student, over many seeds and every target:
 *  - every sentence starts with a capital letter ("Ship B left half an hour later", never "ship B left");
 *  - stems and prompts are printed on paper as they are, so they hold no typing instructions: those
 *    are screen-only tips (Problem.tip, ProblemPart.tip);
 *  - a tip on typing a constant log names every base the answers use;
 *  - LaTeX is only ever inside maths ("square the \frac{1}{2}" showed its source);
 *  - "he" or "his" comes only after the person is named ("the teacher"), never on its own, here and in each
 *    lesson's notes, goals and questions (they print with no video beside them);
 *  - a stem or a prompt writes a sum in plain brackets, so it can wrap in a phone's column.
 */
import { describe, expect, it } from 'vitest'
import { skills } from '../../index'
import type { Lesson } from '../../types'
import { mcv4u } from '../course'
import { generateWith } from '../../../engine/generate'
import type { Difficulty, Problem } from '../../../engine/types'

const SEEDS = 4
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

/** Every problem of every skill, made once and shared by the tests. */
let everyProblem: [Problem, string][] | undefined

/** Every problem of every skill: SEEDS seeds per difficulty, with no target and with each target. */
function forEveryProblem(visit: (p: Problem, where: string) => void): void {
  if (!everyProblem) {
    everyProblem = []
    for (const skill of Object.values(skills)) {
      for (const difficulty of DIFFICULTIES) {
        for (const target of [undefined, ...skill.misconceptionIds]) {
          for (let seed = 1; seed <= SEEDS; seed++) {
            const p = generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
            everyProblem.push([p, `${skill.id} seed ${seed} d${difficulty}${target ? ` ${target}` : ''}`])
          }
        }
      }
    }
  }
  for (const [p, where] of everyProblem) visit(p, where)
}

/** Each piece of text a student reads, with what it is. */
function texts(p: Problem): [string, string][] {
  const out: [string, string][] = [['stem', p.stem]]
  if (p.tip) out.push(['tip', p.tip])
  if (p.hint) out.push(['hint', p.hint])
  for (const part of p.parts) {
    out.push([`part ${part.id} prompt`, part.prompt])
    if (part.tip) out.push([`part ${part.id} tip`, part.tip])
    for (const [i, s] of part.steps.entries()) out.push([`part ${part.id} step ${i + 1}`, s.text])
    for (const m of part.misconceptions) out.push([`part ${part.id} ${m.id} label`, m.label], [`part ${part.id} ${m.id} explanation`, m.explanation])
    if (part.answer.kind === 'choice') for (const c of part.answer.choices) out.push([`part ${part.id} choice`, c.label])
  }
  return out
}

/**
 * Each piece of a lesson's own text a student reads, on the lesson page and on paper (the notes sheets and the
 * unit's notes package print it with no video). Maths-only fields (an example's lines and answer) are left out.
 * So are the callouts: they show over the video while the teacher talks, and in its list of notes and
 * corrections under it, so there "he" is the person on screen.
 */
function lessonTexts(lesson: Lesson): [string, string][] {
  const out: [string, string][] = [
    ['title', lesson.title],
    ['summary', lesson.summary],
  ]
  if (lesson.notes) out.push(['notes', lesson.notes])
  for (const [i, g] of (lesson.goals ?? []).entries()) out.push([`goal ${i + 1}`, g])
  for (const c of lesson.video?.chapters ?? []) out.push(['chapter', c.title])
  for (const b of lesson.notesDoc ?? []) {
    const at = `${b.kind} ${b.id}`
    switch (b.kind) {
      case 'section':
        out.push([at, b.title])
        break
      case 'text':
      case 'remember':
        out.push([at, b.md])
        break
      case 'rule':
        out.push([`${at} title`, b.title], [at, b.md])
        break
      case 'example':
        out.push([`${at} title`, b.title], [`${at} prompt`, b.prompt], ...b.steps.map((s, i): [string, string] => [`${at} step ${i + 1} why`, s.why]))
        break
      case 'check':
        out.push([`${at} prompt`, b.prompt], ...b.choices.flatMap((c): [string, string][] => [[`${at} ${c.id}`, c.label], [`${at} ${c.id} why`, c.why]]))
        break
      case 'ponder':
        out.push([`${at} prompt`, b.prompt], [`${at} reveal`, b.reveal])
        break
    }
  }
  return out
}

/** The words only: each piece of maths becomes "M", so a formula never counts as the start of a sentence. */
const words = (markdown: string): string => markdown.replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, 'M')

/** Sentences that start with a small letter: at the start, or after ". ", "? " or "! ". */
export function lowercaseStarts(markdown: string): string[] {
  const w = words(markdown)
  const out: string[] = []
  if (/^\s*[a-z]/.test(w)) out.push(w.slice(0, 40))
  for (const m of w.matchAll(/[.!?]\s+[a-z]/g)) out.push(w.slice(Math.max(0, (m.index as number) - 30), (m.index as number) + 20))
  return out
}

/** LaTeX left outside maths, which a student would see as source: "square the \frac{1}{2} as well as the $h$". */
export function latexOutsideMaths(markdown: string): string[] {
  return [...words(markdown).matchAll(/\\[a-zA-Z]+|[\^_]\{/g)].map((m) => m[0])
}

/**
 * A "he" or "his" with no person named before it in the same text, so a student has to guess who is meant
 * ("the slip on the board in his Example 1"). The site names the person in the video "the teacher".
 */
export function unnamedPronouns(markdown: string): string[] {
  const w = words(markdown)
  const out: string[] = []
  for (const m of w.matchAll(/\b(he|his|him|himself|she|her|hers|herself)\b/gi))
    if (!/\bthe teacher\b/i.test(w.slice(0, m.index))) out.push(w.slice(Math.max(0, (m.index as number) - 30), (m.index as number) + 20))
  return out
}

const OPERATORS = new Set(['cdot', 'times', 'div', 'pm', 'mp', 'le', 'ge', 'leq', 'geq', 'neq', 'approx', 'to'])
const SPACES = new Set([',', ';', ':', '!', ' ', 'quad', 'qquad'])
/** "\left(" or "\left\{" with its delimiter (not "\leftarrow"), and the same for "\right". */
const LEFT = /^\\left(?![a-zA-Z])\s*(?:\\[a-zA-Z]+|\\.|.)/
const RIGHT = /^\\right(?![a-zA-Z])\s*(?:\\[a-zA-Z]+|\\.|.)/
/** One command, "\frac" or "\,", or one character. */
const token = (latex: string, i: number): string => (latex[i] === '\\' ? (/^\\(?:[a-zA-Z]+|.)/.exec(latex.slice(i))?.[0] ?? '\\') : (latex[i] as string))

/** True when a + or a − joins two terms at this formula's top level (not a leading sign, not inside braces or \left…\right). */
function hasTopLevelSum(latex: string): boolean {
  let depth = 0
  let term = false
  for (let i = 0; i < latex.length; i++) {
    const ch = latex[i] as string
    if (ch === '\\') {
      const bracket = LEFT.exec(latex.slice(i)) ?? RIGHT.exec(latex.slice(i))
      if (bracket) {
        i += bracket[0].length - 1
        depth += bracket[0].startsWith('\\left') ? 1 : -1
        if (depth === 0) term = true
        continue
      }
      const name = token(latex, i).slice(1)
      i += name.length
      if (depth === 0 && !SPACES.has(name)) term = !OPERATORS.has(name)
      continue
    }
    if (ch === '{') depth++
    else if (ch === '}') {
      if (--depth === 0) term = true
    } else if (depth === 0 && !/\s/.test(ch)) {
      if ((ch === '+' || ch === '-') && term) return true
      term = !/[-+=<>(,]/.test(ch)
    }
  }
  return false
}

/**
 * Each \left( … \right) at a formula's top level that holds a sum, there or in a \left( … \right) inside it.
 * KaTeX draws such a bracket as one box and ends a line only after a top-level + or −, so
 * "y = \log_{2}\left(2x^{2} - 2x - 5\right)" could not wrap: it ran 15 px past a worksheet stem's 169 px
 * column at 320 px. In plain brackets it may wrap after each + or −. A sum in braces (an exponent such as
 * x^{2-1}, a fraction) is not looked at: it cannot wrap in any brackets.
 */
export function bracketedSums(latex: string): string[] {
  const out: string[] = []
  let braces = 0
  for (let i = 0; i < latex.length; i++) {
    const ch = latex[i] as string
    if (ch === '{') braces++
    else if (ch === '}') braces--
    else if (ch === '\\') {
      const open = braces === 0 ? LEFT.exec(latex.slice(i)) : null
      if (!open) {
        i += token(latex, i).length - 1
        continue
      }
      // the matching \right, past any \left … \right inside
      let level = 1
      let j = i + open[0].length
      let end = latex.length
      let innerEnd = latex.length
      while (j < latex.length) {
        const l = LEFT.exec(latex.slice(j))
        const r = l ? null : RIGHT.exec(latex.slice(j))
        if (r && --level === 0) {
          innerEnd = j
          end = j + r[0].length
          break
        }
        if (l) level++
        j += (l ?? r)?.[0].length ?? token(latex, j).length
      }
      const inner = latex.slice(i + open[0].length, innerEnd)
      if (hasTopLevelSum(inner) || bracketedSums(inner).length > 0) out.push(latex.slice(i, end))
      i = end - 1
    }
  }
  return out
}

describe('the text students read', () => {
  it('finds a sentence that starts with a small letter', () => {
    expect(lowercaseStarts('Turn each rate into a distance: rate × time. ship B left half an hour later.')).toHaveLength(1)
    expect(lowercaseStarts('car B left 1 hour later.')).toHaveLength(1)
    expect(lowercaseStarts('Ship B left. $x$ is the distance. $$a = 2$$ So $b = 3$.')).toEqual([])
  })

  it('starts every sentence with a capital letter', () => {
    const found: string[] = []
    forEveryProblem((p, where) => {
      for (const [what, text] of texts(p)) for (const s of lowercaseStarts(text)) if (found.length < 20) found.push(`${where} ${what}: "${s}"`)
    })
    expect(found).toEqual([])
  }, 900_000)

  it('keeps typing instructions out of stems and prompts (they print on paper), and names every base in a log tip', () => {
    const TYPING = /\bType \$|\bEnter just\b|\btype it as\b/i
    forEveryProblem((p, where) => {
      expect(p.stem, `${where}: stem`).not.toMatch(TYPING)
      for (const part of p.parts) expect(part.prompt, `${where}: part ${part.id} prompt`).not.toMatch(TYPING)
      // every constant log an answer uses, "\ln 7", is named in the tip: "Type $\ln 7$ as $\ln(7)$"
      // ("\ln 7x" is the log of 7x, not a constant)
      const bases = new Set<string>()
      for (const part of p.parts) {
        const a = part.answer
        if (a.kind === 'expression') for (const m of a.latex.matchAll(/\\ln (\d+)(?![\d.]|\s*[a-zA-Z({[])/g)) bases.add(m[1] as string)
      }
      for (const b of bases) expect(p.tip ?? '', `${where}: the tip names ln ${b}`).toContain(`$\\ln ${b}$ as $\\ln(${b})$`)
      // and names no other
      for (const m of (p.tip ?? '').matchAll(/\$\\ln (\d+)\$ as/g)) expect([...bases], `${where}: the tip names ln ${m[1]}, which no answer uses`).toContain(m[1])
    })
  }, 900_000)

  it('finds LaTeX outside maths and a "his" with no one named', () => {
    // the conical tank's feedback, as it was
    expect(latexOutsideMaths('$\\left(\\frac{1}{2}h\\right)^{2} = \\frac{1}{4}h^{2}$: square the \\frac{1}{2} as well as the $h$.')).toEqual(['\\frac'])
    expect(latexOutsideMaths('$x$ is the height (\\sqrt{39} m).')).toEqual(['\\sqrt'])
    expect(latexOutsideMaths('Square the $\\frac{1}{2}$ as well as the $h$. $$y = x^{2}$$')).toEqual([])
    expect(unnamedPronouns('Leaving out a term is the slip on the board in his Example 1.')).toHaveLength(1)
    expect(unnamedPronouns('Check the work against his steps: the cone’s volume.')).toHaveLength(1)
    expect(unnamedPronouns('Write it back with roots, the way the teacher finishes his examples.')).toEqual([])
    expect(unnamedPronouns('A student was asked to differentiate $y = x^{2}$. Here is their work. The answer is the height.')).toEqual([])
  })

  it('keeps LaTeX inside maths, and says who "he" is', () => {
    const latex: string[] = []
    const pronouns: string[] = []
    forEveryProblem((p, where) => {
      const shown: [string, string][] = [...texts(p), ...(p.video?.label ? [['video label', p.video.label] as [string, string]] : [])]
      for (const [what, text] of shown) {
        for (const s of latexOutsideMaths(text)) if (latex.length < 20) latex.push(`${where} ${what}: ${s} in "${text.slice(0, 120)}"`)
        for (const s of unnamedPronouns(text)) if (pronouns.length < 20) pronouns.push(`${where} ${what}: "${s}"`)
      }
    })
    expect(latex).toEqual([])
    expect(pronouns).toEqual([])
  }, 900_000)

  it('says who "he" is in every lesson’s notes, goals and questions, which also print with no video', () => {
    const pronouns: string[] = []
    let lessons = 0
    for (const unit of mcv4u.units)
      for (const lesson of unit.lessons) {
        lessons++
        for (const [what, text] of lessonTexts(lesson)) for (const s of unnamedPronouns(text)) pronouns.push(`${lesson.slug} ${what}: "${s}"`)
      }
    expect(lessons).toBeGreaterThan(10)
    expect(pronouns).toEqual([])
  })

  it('finds a sum held in \\left( \\right) at a formula’s top level', () => {
    // derivative-of-log-b's Q7 stem, as it was: 180 px that could not wrap
    expect(bracketedSums('y = \\log_{2}\\left(2x^{2} - 2x - 5\\right)')).toEqual(['\\left(2x^{2} - 2x - 5\\right)'])
    // natural-logarithm's product stem, as it was: the sum sits in a bracket inside the outer one, still one box
    expect(bracketedSums('y = \\ln\\left(\\left(2x + 9\\right)e^{3x}\\right)')).toEqual(['\\left(\\left(2x + 9\\right)e^{3x}\\right)'])
    expect(bracketedSums('y = \\ln\\left((2x + 9)e^{3x}\\right)')).toEqual(['\\left((2x + 9)e^{3x}\\right)'])
    expect(bracketedSums('y = \\ln(\\left(2x + 9\\right)e^{3x})')).toEqual(['\\left(2x + 9\\right)'])
    expect(bracketedSums('y = \\ln((2x + 9)e^{3x})')).toEqual([])
    expect(bracketedSums('y = \\ln\\left(\\left(2x^{2}\\right)e^{3x}\\right) + x \\leftarrow')).toEqual([])
    expect(bracketedSums('y = \\log_{2}(2x^{2} - 2x - 5)')).toEqual([])
    // a leading sign, a power and a fraction are not sums; inside a fraction a bracket cannot wrap anyway
    expect(bracketedSums("f'(x) = 12\\left(-\\frac{3}{4}x^{-\\frac{3}{4}-1}\\right) + 9\\left(1x^{1-1}\\right)")).toEqual([])
    expect(bracketedSums('\\frac{1}{\\left(5x^{2} - 2x\\right)\\ln 3}')).toEqual([])
    expect(bracketedSums('y = \\log_{4}\\left(4x + 7\\right)^{2}')).toEqual(['\\left(4x + 7\\right)'])
  })

  it('writes a sum in a stem or a prompt in plain brackets, so the formula can wrap in a phone’s column', () => {
    const found: string[] = []
    let plain = 0
    forEveryProblem((p, where) => {
      for (const [what, text] of [['stem', p.stem], ...p.parts.map((part) => [`part ${part.id} prompt`, part.prompt])] as [string, string][])
        for (const m of text.matchAll(/\$\$[\s\S]+?\$\$|\$([^$]+?)\$/g)) {
          const inline = m[1]
          if (inline === undefined) continue
          for (const s of bracketedSums(inline)) if (found.length < 20) found.push(`${where} ${what}: ${s} in $${inline}$`)
          if (/\\(?:log_\{\d+\}|ln)\(/.test(inline)) plain++
        }
    })
    expect(found).toEqual([])
    // the log and ln of a sum in the stems are there, in plain brackets
    expect(plain).toBeGreaterThan(0)
  }, 900_000)
})
