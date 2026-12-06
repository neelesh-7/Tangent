/**
 * Checks shared by the three related-rates lessons (balloon, two cars, conical tank):
 *  - the exact-value helpers (20π, 1/π, −1/√21) give the right numbers and LaTeX;
 *  - each lesson lists its own skills and holds back only the ones its video doesn't teach
 *    (owner rule: practice only covers what the video teaches); its practice is about 20
 *    minutes, uses every skill it teaches and reaches difficulty 3, every skill has a fixed
 *    category and marks, there is no lesson quiz;
 *  - the unit test and the practice exam never draw a held-back skill;
 *  - chapters and callouts are ordered, short and inside the video; every rewatch link is too;
 *  - the written notes follow the house rules (one section per chapter, examples ending on ∴,
 *    1–2 checks per section, 2–6 blanks, 300–1200 words, Canadian spelling, no emojis);
 *  - owner rule: no city names and no course codes in anything a student reads.
 */
import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { buildExam, buildUnitTest } from '../../../engine/assessments'
import { specToLatex } from '../../../engine/check'
import { generateWith } from '../../../engine/generate'
import { createRng } from '../../../engine/rng'
import { parseNumber } from '../../../engine/parse'
import type { Difficulty, Problem, Skill } from '../../../engine/types'
import type { Lesson, NotesBlock } from '../../types'
import { mcv4u } from '../course'
import { relatedRatesCartesian } from '../lessons/related-rates-cartesian'
import { relatedRatesSpheres } from '../lessons/related-rates-circles-spheres-squares'
import { relatedRatesCones } from '../lessons/related-rates-similar-triangles'
import { relatedRatesCartesianSkills } from './related-rates-cartesian'
import { relatedRatesSpheresSkills } from './related-rates-circles-spheres-squares'
import { approx, exact, exactLatex, exactRoot, exactValue, exactWithApprox, splitRoot } from './related-rates-common'
import { relatedRatesConesSkills } from './related-rates-similar-triangles'
import { Fraction } from '../../../engine/fmt'

const DIFFICULTIES: Difficulty[] = [1, 2, 3]

describe('exact values', () => {
  it('formats and evaluates like the class writes them', () => {
    expect(exactLatex(exact(20, 1))).toBe('20\\pi')
    expect(exactLatex(exact(1, -1))).toBe('\\frac{1}{\\pi}')
    expect(exactLatex(exact(new Fraction(9, 5), -1))).toBe('\\frac{9}{5\\pi}')
    expect(exactLatex(exact(new Fraction(3, 2), 1))).toBe('\\frac{3\\pi}{2}')
    expect(exactLatex(exact(-1, 0, 1, 21))).toBe('-\\frac{1}{\\sqrt{21}}')
    expect(exactLatex(exactRoot(84))).toBe('2\\sqrt{21}')
    expect(splitRoot(72)).toEqual([6, 2])
    expect(exactValue(exact(20, 1))).toBeCloseTo(62.8319, 4)
    expect(exactValue(exact(-1, 0, 1, 21))).toBeCloseTo(-0.218218, 6)
    expect(approx(exact(20, 1))).toBe('62.83')
    expect(exactWithApprox(exact(new Fraction(3, 4)))).toBe('\\frac{3}{4} = 0.75')
    expect(exactWithApprox(exact(34))).toBe('34')
  })

  it('the answer checker reads every exact form back to the same number', () => {
    for (const e of [exact(20, 1), exact(1, -1), exact(new Fraction(9, 5), -1), exact(-1, 0, 1, 21), exactRoot(84), exact(new Fraction(97, 13))]) {
      const r = parseNumber(exactLatex(e))
      expect(r.ok && Math.abs(r.value - exactValue(e)) < 1e-9, exactLatex(e)).toBe(true)
    }
  })
})

const LESSONS: [Lesson, Skill[], number][] = [
  [relatedRatesSpheres, relatedRatesSpheresSkills, 1],
  [relatedRatesCartesian, relatedRatesCartesianSkills, 1],
  [relatedRatesCones, relatedRatesConesSkills, 2],
]

/**
 * Owner rule: practice only covers what the video teaches. These generators exist but the
 * lesson's video doesn't teach them, so they are held back (never shown, practiced or tested):
 *  - the balloon video does one sphere's surface area, so circles, squares, spheres' and cubes'
 *    volume (and finding dr/dt from a given dQ/dt) wait for a video that teaches them;
 *  - the two-cars video has no ladder (a constant length and a negative rate).
 */
const HELD_BACK: Record<string, string[]> = {
  [relatedRatesSpheres.id]: ['mcv4u.related-rates.circle-square-area', 'mcv4u.related-rates.sphere-cube-volume'],
  [relatedRatesCartesian.id]: ['mcv4u.related-rates.ladder'],
  [relatedRatesCones.id]: [],
}

const est = (skillId: string, d: Difficulty): number => {
  // the session builder averages; use a few seeds (some skills vary their case within a difficulty)
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8]
  return seeds.reduce((s, seed) => s + generateWith(skillId, seed, { difficulty: d }).estSeconds, 0) / seeds.length
}

function allText(p: Problem): string {
  const parts = p.parts.flatMap((q) => [
    q.prompt,
    specToLatex(q.answer),
    ...q.steps.flatMap((s) => [s.text, s.math ?? '']),
    ...q.misconceptions.flatMap((m) => [m.label, m.explanation]),
    ...(q.answer.kind === 'choice' ? q.answer.choices.map((c) => c.label) : []),
  ])
  return [p.stem, p.hint ?? '', p.video?.label ?? '', ...parts].join('\n')
}

/** Owner rule: no cities and no course codes in anything a student reads. */
const FORBIDDEN = /\b(MCV4U|MHF4U|MCR3U|MCF3M|Peel|Mississauga|Brampton|GTA|Toronto|Oakville|Ottawa|Vancouver|Montreal|Calgary)\b/i

function renders(latex: string, where: string): void {
  expect(() => katex.renderToString(latex, { throwOnError: true, strict: 'ignore' }), `${where}: ${latex}`).not.toThrow()
}
function markdownOk(md: string, where: string): void {
  expect(md.trim(), `${where}: empty`).not.toBe('')
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g
  expect(md.replace(re, '').includes('$'), `${where}: unbalanced $`).toBe(false)
  for (const m of md.matchAll(re)) renders(m[1] ?? m[2] ?? '', where)
}
function prose(b: NotesBlock): string[] {
  switch (b.kind) {
    case 'section':
      return [b.title]
    case 'text':
    case 'remember':
      return [b.md]
    case 'rule':
      return [b.title, b.md]
    case 'example':
      return [b.title, b.prompt, ...b.steps.map((s) => s.why)]
    case 'check':
      return [b.prompt, ...b.choices.flatMap((c) => [c.label, c.why])]
    case 'ponder':
      return [b.prompt, b.reveal]
  }
}
const words = (s: string): number => s.replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, ' x ').split(/\s+/).filter(Boolean).length

describe.each(LESSONS.map(([l, s, n]) => [l.title, l, s, n] as const))('%s', (_title, lesson, skills, examples) => {
  const skillIds = new Set(skills.map((s) => s.id))
  const v = lesson.video
  const duration = v?.durationSec ?? 0

  it('is ready, marked as an extension, and lists its own skills; only what the video does not teach is held back', () => {
    expect(lesson.status).toBe('ready')
    expect(lesson.extension).toBe(true)
    const held = lesson.heldBackSkills ?? []
    expect(held).toEqual(HELD_BACK[lesson.id])
    expect(new Set([...lesson.skills, ...held])).toEqual(skillIds)
    for (const id of held) expect(lesson.skills, `${id} is held back`).not.toContain(id)
    for (const s of skills) expect(s.lessonId).toBe(lesson.id)
    for (const it of lesson.practice?.items ?? []) {
      expect(lesson.skills, it.skillId).toContain(it.skillId)
      expect(held, `practice never uses held-back ${it.skillId}`).not.toContain(it.skillId)
    }
  })

  it('practice is about 20 minutes, uses every skill it teaches and reaches difficulty 3', () => {
    const items = lesson.practice?.items ?? []
    expect(lesson.practice?.targetMinutes).toBe(20)
    const minutes = items.reduce((s, it) => s + it.count * est(it.skillId, it.difficulty ?? 2), 0) / 60
    expect(minutes).toBeGreaterThanOrEqual(18)
    expect(minutes).toBeLessThanOrEqual(22)
    expect(new Set(items.map((i) => i.skillId))).toEqual(new Set(lesson.skills))
    expect(items.some((i) => i.difficulty === 3)).toBe(true)
  })

  it('has no lesson quiz, and every skill has a fixed category and marks per difficulty', () => {
    expect('quiz' in lesson).toBe(false)
    for (const skill of skills) {
      for (const d of DIFFICULTIES) {
        const probs = [1, 2, 3, 4, 5, 6].map((seed) => generateWith(skill.id, seed, { difficulty: d }))
        expect(new Set(probs.map((p) => `${p.category}|${p.marks}`)).size, `${skill.id} d=${d}`).toBe(1)
      }
    }
  })

  it('chapters start in order inside the video; callouts are ordered, short and inside it', () => {
    const ch = v?.chapters ?? []
    expect(ch[0]?.t).toBe(0)
    for (let i = 1; i < ch.length; i++) expect(ch[i]?.t ?? 0, ch[i]?.title).toBeGreaterThan(ch[i - 1]?.t ?? 0)
    expect(ch[ch.length - 1]?.t ?? Infinity).toBeLessThan(duration)
    let last = -1
    for (const c of v?.callouts ?? []) {
      expect(c.t, c.text).toBeGreaterThanOrEqual(last)
      expect(c.until).toBeGreaterThan(c.t)
      expect(c.until).toBeLessThanOrEqual(duration)
      expect(c.until - c.t, c.text).toBeLessThanOrEqual(14)
      expect(c.text.split('\n').length, c.text).toBeLessThanOrEqual(2)
      markdownOk(c.text, `callout ${c.t}`)
      last = c.until
    }
  })

  it('every rewatch link points inside this video', () => {
    for (const skill of skills) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (const d of DIFFICULTIES) {
          const p = generateWith(skill.id, 3, target ? { difficulty: d, targetMisconception: target } : { difficulty: d })
          expect(p.video?.lessonId).toBe(lesson.id)
          expect(p.video?.t ?? -1).toBeGreaterThanOrEqual(0)
          expect(p.video?.t ?? Infinity).toBeLessThan(duration)
        }
      }
    }
  })

  it('no city names or course codes in the lesson or in any generated question', () => {
    const lessonText = [lesson.title, lesson.summary, lesson.notes ?? '', ...(lesson.goals ?? []), ...(v?.chapters ?? []).map((c) => c.title), ...(v?.callouts ?? []).map((c) => c.text), ...(lesson.notesDoc ?? []).flatMap(prose)].join('\n')
    expect(lessonText).not.toMatch(FORBIDDEN)
    for (const skill of skills) {
      expect(`${skill.title} ${skill.description}`).not.toMatch(FORBIDDEN)
      for (const d of DIFFICULTIES) for (let seed = 1; seed <= 25; seed++) expect(allText(generateWith(skill.id, seed, { difficulty: d })), `${skill.id} ${seed}`).not.toMatch(FORBIDDEN)
    }
  })

  describe('written notes', () => {
    const doc = lesson.notesDoc ?? []
    const chapters = v?.chapters ?? []

    it('has one section per chapter, named like it; 2–4 "I can" goals', () => {
      const sections = doc.filter((b): b is Extract<NotesBlock, { kind: 'section' }> => b.kind === 'section')
      expect(doc[0]?.kind).toBe('section')
      expect(sections.map((s) => s.chapter)).toEqual(chapters.map((_, i) => i))
      for (const s of sections) expect(s.title, s.id).toBe(chapters[s.chapter ?? -1]?.title)
      const ids = doc.map((b) => b.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/)
      const goals = lesson.goals ?? []
      expect(goals.length).toBeGreaterThanOrEqual(2)
      expect(goals.length).toBeLessThanOrEqual(4)
      for (const g of goals) expect(g).toMatch(/^I can [a-z]/)
    })

    it('has its board examples inside their chapters, every step rendering, ending on a ∴ line', () => {
      let section: Extract<NotesBlock, { kind: 'section' }> | undefined
      let count = 0
      for (const b of doc) {
        if (b.kind === 'section') section = b
        if (b.kind !== 'example') continue
        count++
        const ch = section?.chapter ?? -1
        expect(b.t ?? -1, b.id).toBeGreaterThanOrEqual(chapters[ch]?.t ?? Infinity)
        expect(b.t ?? Infinity, b.id).toBeLessThan(chapters[ch + 1]?.t ?? duration)
        markdownOk(b.prompt, `${b.id} prompt`)
        for (const [i, s] of b.steps.entries()) {
          expect(s.math.includes('$'), `${b.id} step ${i}`).toBe(false)
          renders(s.math, `${b.id} step ${i}`)
          markdownOk(s.why, `${b.id} step ${i} why`)
        }
        expect(b.steps[b.steps.length - 1]?.math, b.id).toMatch(/^\\therefore /)
        renders(b.answer, `${b.id} answer`)
      }
      expect(count).toBe(examples)
    })

    it('has 1–2 checks per section with one right answer and short neutral reasons, plus a ponder, a rule and a remember box', () => {
      const perSection = new Map<string, number>()
      let current = ''
      for (const b of doc) {
        if (b.kind === 'section') {
          current = b.id
          perSection.set(current, 0)
        }
        if (b.kind === 'text' || b.kind === 'remember' || b.kind === 'rule') markdownOk(b.md, b.id)
        if (b.kind === 'ponder') {
          markdownOk(b.prompt, b.id)
          markdownOk(b.reveal, b.id)
        }
        if (b.kind !== 'check') continue
        perSection.set(current, (perSection.get(current) ?? 0) + 1)
        markdownOk(b.prompt, b.id)
        expect(b.choices.length, b.id).toBeGreaterThanOrEqual(3)
        expect(b.choices.length, b.id).toBeLessThanOrEqual(4)
        expect(b.choices.filter((c) => c.correct).length, b.id).toBe(1)
        expect(new Set(b.choices.map((c) => c.label)).size, b.id).toBe(b.choices.length)
        for (const c of b.choices) {
          markdownOk(c.label, `${b.id} ${c.id}`)
          markdownOk(c.why, `${b.id} ${c.id} why`)
          expect(words(c.why), `${b.id} ${c.id}`).toBeLessThanOrEqual(30)
          expect(c.why, `${b.id} ${c.id}`).toMatch(c.correct ? /^Right/ : /^Not quite/)
        }
      }
      for (const [id, n] of perSection) {
        expect(n, id).toBeGreaterThanOrEqual(1)
        expect(n, id).toBeLessThanOrEqual(2)
      }
      for (const kind of ['ponder', 'rule', 'remember'] as const) expect(doc.some((b) => b.kind === kind), kind).toBe(true)
    })

    it('marks 2–6 blanks in text blocks only, stays 300–1200 words, Canadian spelling, no emojis', () => {
      let blanks = 0
      for (const b of doc) {
        if (b.kind !== 'text') {
          expect(prose(b).join(' ').includes('[['), b.id).toBe(false)
          continue
        }
        for (const m of b.md.matchAll(/\[\[([^\]]+)\]\]/g)) {
          blanks++
          expect(m[1], b.id).not.toMatch(/\$/)
        }
      }
      expect(blanks).toBeGreaterThanOrEqual(2)
      expect(blanks).toBeLessThanOrEqual(6)
      const all = doc.flatMap(prose).join('\n')
      const reasons = doc.flatMap((b) => (b.kind === 'check' ? b.choices.map((c) => c.why) : []))
      const n = words(all) - reasons.reduce((s, r) => s + words(r), 0)
      expect(n).toBeGreaterThanOrEqual(300)
      expect(n).toBeLessThanOrEqual(1200)
      expect(all).not.toMatch(/\p{Extended_Pictographic}/u)
      expect(all).not.toMatch(/\b(color|center|meter|meters|centimeter|centimeters|kilometer|kilometers)\b/i)
    })
  })
})

describe('owner rule: the timed tests ask only what the videos teach', () => {
  it('the unit test and the practice exam never draw a held-back related-rates skill', () => {
    const held = new Set(Object.values(HELD_BACK).flat())
    expect(held.size).toBeGreaterThan(0)
    const unit = mcv4u.units.find((u) => u.lessons.some((l) => l.id === relatedRatesCartesian.id))
    if (!unit) throw new Error('no unit holds the related-rates lessons')
    for (let seed = 1; seed <= 5; seed++) {
      const test = buildUnitTest(unit, { rng: createRng(seed) })
      const exam = buildExam(mcv4u, { rng: createRng(seed) })
      // each lesson's taught skills are still covered
      for (const [lesson] of LESSONS) for (const id of lesson.skills) expect(test.map((r) => r.skillId), `${id} in the unit test`).toContain(id)
      for (const r of [...test, ...exam]) expect(held.has(r.skillId), `seed=${seed}: ${r.skillId} is held back`).toBe(false)
    }
  })
})

// ---------------------------------------------------------------------------
// The givens on a phone
// ---------------------------------------------------------------------------

/** `{…}` starting at s[i] === '{': [content, index after]. */
function braced(s: string, i: number): [string, number] {
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++
    else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1]
  }
  return [s.slice(i + 1), s.length]
}

/**
 * The pieces KaTeX draws an inline formula in: it may break the line only after a relation or binary
 * operator at the top level (=, +, −, <, >, ×, ·), never inside braces, \left…\right or \text.
 */
function unbreakablePieces(latex: string): string[] {
  const pieces: string[] = []
  let depth = 0
  let start = 0
  const cut = (end: number) => {
    pieces.push(latex.slice(start, end))
    start = end
  }
  for (let i = 0; i < latex.length; i++) {
    const ch = latex[i] as string
    if (ch === '\\') {
      const name = /^\\([a-zA-Z]+|.)/.exec(latex.slice(i))?.[1] ?? ''
      if (name === 'left') depth++
      else if (name === 'right') depth--
      else if (depth === 0 && ['cdot', 'times', 'le', 'ge', 'approx', 'neq', 'pm'].includes(name)) cut(i + 1 + name.length)
      i += name.length
      continue
    }
    if (ch === '{') depth++
    else if (ch === '}') depth--
    // a minus straight after the start or an operator is a sign, not an operator
    else if (depth === 0 && (/[=+<>]/.test(ch) || (ch === '-' && /[^\s=+<>(-]\s*$/.test(latex.slice(start, i))))) cut(i + 1)
  }
  cut(latex.length)
  return pieces.filter((p) => p.trim())
}

/** About how many characters wide a piece is drawn: \text as written, a fraction as its wider line. */
function shownLength(latex: string): number {
  let n = 0
  for (let i = 0; i < latex.length; ) {
    const rest = latex.slice(i)
    const text = /^\\(?:text|mathrm)\{([^{}]*)\}/.exec(rest)
    if (text) {
      n += (text[1] as string).length
      i += text[0].length
      continue
    }
    if (rest.startsWith('\\frac')) {
      const [top, j] = braced(latex, i + 5)
      const [bottom, k] = braced(latex, j)
      n += Math.max(shownLength(top), shownLength(bottom))
      i = k
      continue
    }
    const command = /^\\([a-zA-Z]+|.)/.exec(rest)
    if (command) {
      // \pi, \sqrt's sign: one character; spacing, \left and \right: none
      if (/^[a-zA-Z]{2,}$/.test(command[1] as string) && !['left', 'right'].includes(command[1] as string)) n++
      i += command[0].length
      continue
    }
    if (!/[{}\s^_]/.test(rest[0] as string)) n++
    i++
  }
  return n
}

/**
 * At 320 px a worksheet's solution text has a 156 px column (under the question number and the step
 * number), and KaTeX draws about 8 to 9.5 px a character there: a piece up to 14 characters fits.
 */
const MAX_PIECE = 14

/** Each step 1 ("Underline the givens and the unknown.") of every related-rates skill, over seeds and targets. */
function givensSteps(visit: (text: string, where: string) => void): void {
  for (const [, skills] of LESSONS)
    for (const skill of skills)
      for (const difficulty of DIFFICULTIES)
        for (const target of [undefined, ...skill.misconceptionIds])
          for (let seed = 1; seed <= 12; seed++)
            for (const part of generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty }).parts)
              for (const step of part.steps)
                if (step.text.startsWith('Underline the givens')) visit(step.text, `${skill.id} seed ${seed} d${difficulty}${target ? ` ${target}` : ''}`)
}

describe('the givens fit a phone’s column', () => {
  it('measures a formula by the pieces KaTeX can put on separate lines', () => {
    // the conical tank's top across, as it was: "top: 24 m across, H =" could not break (188 px)
    const old = unbreakablePieces('\\text{top: } 24\\text{ m across, } H = 18\\text{ m}')
    expect(old).toEqual(['\\text{top: } 24\\text{ m across, } H =', ' 18\\text{ m}'])
    expect(shownLength(old[0] as string)).toBeGreaterThan(MAX_PIECE)
    // and two cars' later start (157 px)
    expect(shownLength('\\text{B leaves } 0.5\\text{ h later}')).toBeGreaterThan(MAX_PIECE)
    // pieces that wrap: after each = and +, a sign kept on its number
    expect(unbreakablePieces('\\text{top: } R = 4\\text{ m}, H = 12\\text{ m}')).toEqual(['\\text{top: } R =', ' 4\\text{ m}, H =', ' 12\\text{ m}'])
    expect(unbreakablePieces('a = -2 + x - 1')).toEqual(['a =', ' -2 +', ' x -', ' 1'])
    expect(unbreakablePieces('\\frac{dV}{dt} = 5\\text{ m}^{3}/\\text{min}').map(shownLength)).toEqual([3, 8])
  })

  it('in every related-rates solution, each given is words or a formula of short pieces', () => {
    const found: string[] = []
    givensSteps((text, where) => {
      const listed = text.slice(text.indexOf('We are given '))
      for (const m of listed.matchAll(/\$([^$]+)\$/g))
        for (const piece of unbreakablePieces(m[1] as string)) if (shownLength(piece) > MAX_PIECE && found.length < 10) found.push(`${where}: ${piece}`)
    })
    expect(found).toEqual([])
  }, 300_000)

  it('says a later or farther start and a tank’s top across in words', () => {
    const texts = new Set<string>()
    givensSteps((text) => texts.add(text))
    const all = [...texts].join('\n')
    expect(all).toMatch(/, (car|ship|cyclist) B leaves (half an hour|1 hour|[\d.]+ hours) later, \$t = /)
    expect(all).toMatch(/, the top is \d+ (m|cm) across, \$H = \d+\\text\{ (m|cm)\}\$\./)
    expect(all).not.toMatch(/\\text\{[^}]*\b(leaves|starts|across)\b/)
  }, 300_000)
})
