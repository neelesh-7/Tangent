/**
 * The whole home page for a new visitor, rendered to static markup (no DOM, no motion): every
 * section is there with its text in its final state, the headline is unchanged, nothing a student
 * sees breaks the wording rules, and the ring and the motion follow imdday's (each later section's
 * own greyscale arrangement, section titles drifting with the scroll).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG, FEATURES } from '../../config'
import { getCourse } from '../../content'
import type { Course } from '../../content/types'
import type { NextStep } from '../../lib/nextStep'
import { createEmptyProgress } from '../../lib/progress/state'
import HomePage from '../../pages/HomePage'
import { examInfo, formatDuration } from '../course/assessmentInfo'
import { paths } from '../course/courseHelpers'
import containerSrc from '../layout/Container.tsx?raw'
import { STAGE_PRESETS } from '../stage/presets'
import accountStripSrc from './AccountStrip.tsx?raw'
import homeHeroSrc from './HomeHero.tsx?raw'
import howItWorksSrc from './HowItWorks.tsx?raw'
import { KeepGoing } from './KeepGoing'
import keepGoingSrc from './KeepGoing.tsx?raw'
import quotesSrc from './Quotes.tsx?raw'
import { ReviewDuePill } from './ReviewDuePill'
import { TITLE_SPEED } from './SectionTitle'
import sectionTitleSrc from './SectionTitle.tsx?raw'
import testsAndExamSrc from './TestsAndExam.tsx?raw'

// home.css is handed over empty by vitest (vite.config.ts), so it is read from disk; src is
// type-checked with vite/client's types only, so fs loads untyped (as in siteHeader.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const homeCss = fs.readFileSync(new URL('./home.css', import.meta.url), 'utf8')

const course = getCourse(DEFAULT_COURSE_SLUG) as Course
const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(HomePage)))
const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('the home page', () => {
  it('keeps the headline, with the marker on its second part', () => {
    expect(html).toMatch(/<h1 [^>]*>Learn calculus properly: <span class="marker">understand it, then apply it\.<\/span><\/h1>/)
    expect(html.match(/<h1/g)).toHaveLength(1)
  })

  it('keeps the description and sends a new visitor to the first unit', () => {
    expect(text).toContain('Free, with no sign-up. Short video lessons, practice that shows you why an answer is wrong, then timed unit tests and a practice exam, all in the order your school teaches them.')
    expect(html).toMatch(new RegExp(`<a [^>]*href="${paths.unit(course, course.units[0])}"[^>]*>Start learning`))
    // nothing to continue yet: no Up next card, no Keep going
    expect(html).not.toContain('Up next for you')
    expect(html).not.toContain('Keep going')
  })

  it('has every section, in order, with the browse section (no text, a hidden heading) right after the units', () => {
    const titles = ['Units', 'Browse every lesson', 'Tests and exam', 'How Tangent works']
    const at = titles.map((t) => html.indexOf(`>${t}</h2>`))
    for (const [i, t] of titles.entries()) expect(at[i], t).toBeGreaterThan(0)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(html.indexOf('Want your progress on your phone too?') > at[3]).toBe(FEATURES.accounts)
    // the browse section shows nothing but the ring: its heading and note are for screen readers only
    const browse = /<section [^>]*class="[^"]*tg-home-browse[^"]*"[^>]*>(.*?)<\/section>/.exec(html)
    expect(browse).not.toBeNull()
    expect(browse?.[1]).toMatch(/^<h2 [^>]*class="sr-only"[^>]*>Browse every lesson<\/h2><p class="sr-only">Every lesson is also listed in the units section above\.<\/p>$/)
  })

  it('shows How Tangent works as its two columns, Learn and Practice, with no graph (owner, Nov 26), the columns still', () => {
    const at = html.indexOf('>How Tangent works</h2>')
    const section = html.slice(html.lastIndexOf('<section', at), html.indexOf('</section>', at))
    expect([...section.matchAll(/<h3 [^>]*>([^<]*)<\/h3>/g)].map((m) => m[1])).toEqual(['Learn', 'Practice'])
    expect(section).not.toContain('<svg')
    // the only thing that drifts is the title: the columns a student reads stay still
    expect(section.match(/data-speed/g)).toHaveLength(1)
    expect(section).toMatch(new RegExp(`<div data-speed="${TITLE_SPEED}"><h2 [^>]*>How Tangent works</h2></div>`))
    expect(text).not.toContain('slope of the tangent line')
    expect(text).not.toMatch(/over the graph|across the graph/)
  })

  it('lets the section titles drift with the scroll (parallax, msg 63), never the headline or any text a student reads', () => {
    // each section title's wrapper, a little slower than the page (from 768 px, not with motion reduced: lib/motion parallax)
    for (const t of ['Units', 'Tests and exam', 'How Tangent works']) {
      expect(html, t).toMatch(new RegExp(`<div data-speed="${TITLE_SPEED}"><h2 [^>]*>${t}</h2></div>`))
    }
    expect(html.match(/data-speed=/g)).toHaveLength(3)
    expect(Number(TITLE_SPEED)).toBeGreaterThanOrEqual(0.9)
    expect(Number(TITLE_SPEED)).toBeLessThan(1)
    // the headline stays put, and so does a page's own title (the Units page's h1)
    expect(html).not.toMatch(/data-speed="[^"]*"><h1/)
    expect(sectionTitleSrc).toMatch(/if \(Tag === 'h1'\) return heading/)
    expect(sectionTitleSrc).toContain('useParallax(driftRef)')
  })

  it('shows a due review as a white pill like the site’s other pills (owner checklist A1), not a grey chip', () => {
    const lesson = course.units.flatMap((u) => u.lessons).find((l) => l.practice && l.skills.length > 0)
    expect(lesson).toBeDefined()
    const skillId = lesson?.skills[0] ?? ''
    const state = createEmptyProgress('t', 0)
    const now = Date.now()
    state.skills = {
      [skillId]: { skillId, level: 'proficient', correct: 1, total: 2, streak: 0, lastSeen: now - 3_600_000, misconceptions: {}, openMisconceptions: [], reviewStage: 1, nextReviewAt: now - 60_000 },
    }
    const pill = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ReviewDuePill, { state })))
    expect(pill).toMatch(/^<a [^>]*href="\/review\?focus=due"/)
    expect(pill.replace(/<[^>]+>/g, '')).toMatch(/^Review due: \d+ questions?$/)
    const cls = (/class="([^"]*)"/.exec(pill)?.[1] ?? '').split(' ')
    for (const c of ['bg-brand-600', 'text-on-brand', 'rounded-full', 'min-h-11']) expect(cls, c).toContain(c)
    expect(cls.filter((c) => /^bg-(accent|surface|brand-50)/.test(c) || /^shadow/.test(c))).toEqual([])
    // nothing due: no pill
    expect(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ReviewDuePill, { state: createEmptyProgress('t', 0) })))).toBe('')
    // and the hero shows this pill
    expect(homeHeroSrc).toContain('<ReviewDuePill state={progress} />')
    expect(homeHeroSrc).not.toContain('ReviewDueChip')
  })

  it('lines every section up with the header’s grid, also on screens wider than its 110rem column', () => {
    const sections = [...html.matchAll(/<section [^>]*class="([^"]*)"/g)].map((m) => m[1].split(' '))
    expect(sections.length).toBeGreaterThanOrEqual(4)
    for (const cls of sections) {
      expect(cls).toContain('tg-home-pad')
      expect(cls).not.toContain('px-pad')
    }
    // the same column as Container size="wide" (the header and the footer)
    expect(homeCss).toMatch(/\.tg-home-pad\s*\{\s*padding-inline:\s*max\(var\(--pad\),\s*calc\(\(100% - 110rem\) \/ 2\)\);/)
    expect(containerSrc).toContain("wide: 'max-w-[calc(110rem+2*var(--pad))]'")
  })

  it('takes the ring back to a calm setting with no unit labels in every section after the browse section, Keep going included', () => {
    const after = { KeepGoing: keepGoingSrc, TestsAndExam: testsAndExamSrc, HowItWorks: howItWorksSrc, Quotes: quotesSrc, AccountStrip: accountStripSrc }
    for (const [name, src] of Object.entries(after)) {
      const m = /useStageSection\(sectionRef, (?:\{ \.\.\.)?STAGE_PRESETS\.(\w+)/.exec(src)
      expect(m, `${name} sets its own ring setting`).not.toBeNull()
      const preset = STAGE_PRESETS[m?.[1] as keyof typeof STAGE_PRESETS]
      expect(preset, name).toBeDefined()
      expect(preset.labels ?? false, `${name}: no unit labels`).toBe(false)
      expect(preset.browse ?? false, `${name}: no cards opening`).toBe(false)
      expect(preset.facing ?? 0, name).toBe(0)
      // the section's own element carries it
      expect(src, name).toMatch(/<section ref=\{sectionRef\}/)
    }
    // Keep going always shows (both cards, whatever Up next offers): no early return before or after its hooks
    expect(keepGoingSrc).not.toContain('return null')
  })

  it('re-forms the ring into an arrangement of its own for each later section, greyscale like imdday’s (msg 63)', () => {
    const presetOf = (src: string) => /useStageSection\(sectionRef, STAGE_PRESETS\.(\w+)/.exec(src)?.[1]
    // in page order: Tests and exam, How Tangent works, the quote, the account strip
    const later = [testsAndExamSrc, howItWorksSrc, quotesSrc, accountStripSrc].map(presetOf)
    expect(later).toEqual(['mono', 'helix', 'column', 'plates'])
    // the pose: where the ring is, how big, how it is turned and leaned, rolodex or carousel
    const pose = (name: keyof typeof STAGE_PRESETS) => {
      const p = STAGE_PRESETS[name]
      return JSON.stringify([p.scale, p.position, p.rotation, p.tilt, p.face ?? 0])
    }
    const names = later as (keyof typeof STAGE_PRESETS)[]
    // each its own, and none the large quiet ring (404, Privacy, Keep going)
    expect(new Set(names.map(pose)).size).toBe(names.length)
    for (const name of names) expect(pose(name), name).not.toBe(pose('quiet'))
    // and greyscale
    for (const name of names) expect(STAGE_PRESETS[name].set, name).toBe('mono')
  })

  it('sets the section titles at the medium size, with the headline as it was (owner, Nov 28)', () => {
    for (const t of ['Units', 'Tests and exam', 'How Tangent works']) expect(html, t).toMatch(new RegExp(`<h2 [^>]*class="text-medium text-ink[ "][^>]*>${t}</h2>`))
    expect(html).not.toMatch(/<h[23] [^>]*text-huge/)
    expect(html).toMatch(/<h1 [^>]*class="max-w-\[15em\] text-large text-ink"/)
  })

  it('says nothing about skills, mastery levels or a challenge, and names the exam “Practice Calculus Final Exam”', () => {
    expect(text).not.toMatch(/skill|mastery|challenge|proficient|familiar|mastered/i)
    expect(html).not.toMatch(/href="[^"]*(challenge|skill=)/)
    expect(html).toMatch(/href="\/exam\/[^"]+"[^>]*>Practice Calculus Final Exam<\/a><\/h3>/)
    expect(text).not.toContain('Course exam ')
  })

  const keepGoing = (step: NextStep | null) =>
    renderToStaticMarkup(createElement(MemoryRouter, null, createElement(KeepGoing, { course, progress: createEmptyProgress('t', 0), step })))

  it('shows a returning visitor the Calculus exam and the Vectors exam as coming soon, under a hidden heading (owner, Nov 28)', () => {
    const kg = keepGoing(null)
    expect(kg).toMatch(/<h2 [^>]*class="sr-only"[^>]*>Keep going<\/h2>/)
    expect(kg.match(/<h2/g)).toHaveLength(1)
    expect(kg).toContain('>Practice Calculus Final Exam</h3>')
    expect(kg).toContain('>Practice Vectors Final Exam</h3>')
    expect(kg).not.toContain('Practice the final exam')
    // the Vectors card: the same eyebrow, a Coming soon label, one line, and nothing to press or focus
    const at = kg.lastIndexOf('>Final exam</p>')
    const vectors = kg.slice(at)
    expect(vectors).toContain('>Coming soon</span>')
    expect(vectors).toContain('>Practice Vectors Final Exam</h3>')
    expect(vectors).toContain('Opens once the Vectors lessons are recorded.')
    expect(vectors).not.toMatch(/<a |<button|tabindex/)
    expect(kg.replace(/<[^>]+>/g, ' ')).not.toMatch(/skill|mastery|challenge|proficient|familiar|mastered/i)
  })

  it('keeps both cards when Up next already offers the exam (owner, Nov 28: both cards in Keep going)', () => {
    const kg = keepGoing({ kind: 'exam', label: 'Calculus Final Exam', meta: '', href: paths.exam(course.id) })
    expect(kg).toContain('>Practice Calculus Final Exam</h3>')
    expect(kg).toContain('>Practice Vectors Final Exam</h3>')
  })

  it('draws the Keep going cards in the home page’s grammar: lines, medium titles, one facts line, a white pill, no lesson list', () => {
    const kg = keepGoing(null)
    const exam = examInfo(course)
    // both titles at the medium size (medium weight from the size), like every other home title
    const titles = [...kg.matchAll(/<h3 class="([^"]*)">([^<]*)<\/h3>/g)]
    expect(titles.map((m) => m[2])).toEqual(['Practice Calculus Final Exam', 'Practice Vectors Final Exam'])
    for (const [, cls] of titles) expect(cls.split(' ')).toEqual(['text-medium', 'text-ink'])
    // each card's title, facts and pill sit between two 1 px lines; no panels, tiles or old eyebrow
    expect(kg.match(/class="[^"]*\bborder-y border-line\b[^"]*"/g)).toHaveLength(2)
    expect(kg.match(/>Final exam<\/p>/g)).toHaveLength(2)
    expect(kg).not.toMatch(/rounded-card|rounded-xl|text-xl|font-bold|Course exam/)
    // one facts line, each part on one line and a no-break space before each separator
    const facts = kg.replace(/<[^>]+>/g, '')
    expect(facts).toContain(`${exam.questions} questions · ${formatDuration(exam.minutes)} · timed`)
    expect(kg).toContain(`<span class="whitespace-nowrap">${formatDuration(exam.minutes)}</span>`)
    // the white pill to the exam
    const pill = /<a [^>]*>Start the exam<\/a>/.exec(kg)?.[0] ?? ''
    expect(pill).toContain(`href="${paths.exam(course.id)}"`)
    expect(pill).toMatch(/class="[^"]*\bbg-brand-600\b/)
    // no list of the recorded lessons (the exam page has it)
    expect(facts).not.toMatch(/Covers |recorded lessons|\(Lesson \d/)
    expect(kg.match(/<a /g)).toHaveLength(1)
  })

  it('names Vectors as the one thing coming soon', () => {
    expect(html.match(/Coming soon: /g)).toHaveLength(1)
    expect(html).toContain('Coming soon: Vectors')
  })

  it('follows the wording rules: no em dashes, course codes or emojis', () => {
    expect(text).not.toMatch(/—/)
    expect(text).not.toMatch(/MCV4U|MHF4U|MCR3U/i)
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u)
  })
})
