/**
 * The Unit page (pages/UnitPage.tsx) and the Units page, rendered to static markup (no DOM, no
 * motion): every unit keeps every section, link, status and line it had before the redesign, its
 * lessons are rows whose details open from a button, every link and control is a 44 px target,
 * and nothing a student reads breaks the wording rules. A returning learner sees the Up next card,
 * that lesson opened, and the best unit test result.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterAll, describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course, Unit } from '../../content/types'
import { nextStep } from '../../lib/nextStep'
import { createEmptyProgress } from '../../lib/progress/state'
import { getProgress, replaceProgress, resetProgress } from '../../lib/progress/store'
import type { ProgressState } from '../../lib/progress/types'
import UnitPage from '../../pages/UnitPage'
import UnitsPage from '../../pages/UnitsPage'
import unitsPageSrc from '../../pages/UnitsPage.tsx?raw'
import unitPageSrc from '../../pages/UnitPage.tsx?raw'
import { formatClock, lessonNumber, paths, unitHeading, unitLabel } from '../course/courseHelpers'
import { EXTENSION_HINT } from '../course/LessonRow'
import { MathText } from '../math/MathText'
import { notesPrintHref, worksheetHref } from '../print/printPaths'
import { RowList } from '../ui/Rows'
import { UnitLessonRow } from './UnitLessonRow'
import { UnitTestRow } from './UnitTestRow'
import unitTestRowSrc from './UnitTestRow.tsx?raw'

// unit.css is handed over empty by vitest (vite.config.ts), so it is read from disk; src is
// type-checked with vite/client's types only, so fs loads untyped (as in homePage.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const unitCss = fs.readFileSync(new URL('./unit.css', import.meta.url), 'utf8')

const course = getCourse(DEFAULT_COURSE_SLUG) as Course

function render(path: string): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [path] },
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/course/:courseSlug/:unitSlug', element: createElement(UnitPage) }),
        createElement(Route, { path: '/units', element: createElement(UnitsPage) }),
      ),
    ),
  )
}

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
const hrefs = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'))
const esc = (s: string) => s.replace(/&/g, '&amp;')
/** Every link to `href`: its opening tag (attributes in any order) and its text. */
const linksTo = (html: string, href: string) =>
  [...html.matchAll(/<a ([^>]*)>(.*?)<\/a>/g)]
    .filter((m) => m[1].includes(`href="${esc(href)}"`))
    .map((m) => ({ attrs: m[1], text: textOf(m[2]).trim() }))
const classOf = (attrs: string) => (/class="([^"]*)"/.exec(attrs)?.[1] ?? '').split(' ')
const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** What a screen reader or a tooltip says that textOf misses: every aria-label, title and alt value. */
const attrWords = (html: string) =>
  [...html.matchAll(/\s(?:aria-label|title|alt)="([^"]*)"/g)].map((m) =>
    m[1].replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, '’').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'),
  )
/** Each lesson row's markup: from its <li data-lesson-row> to the next row (the last one up to the next section). */
const lessonRows = (html: string) => {
  const end = html.search(/id="test-heading"/)
  return (end > 0 ? html.slice(0, end) : html).split(/(?=<li [^>]*data-lesson-row="")/).slice(1)
}
/** A word kept on one line (plain-text math such as "f′(x)"), as MathText and the Unit page's summaries mark it. */
const NOWRAP = /<span class="whitespace-nowrap">([^<]*)<\/span>/g
/** City names never appear in student-facing text (the owner's rule). */
const CITIES =
  /\b(?:Toronto|Mississauga|Brampton|Oakville|Milton|Burlington|Hamilton|Markham|Vaughan|Richmond Hill|Scarborough|Etobicoke|North York|Ottawa|London|Waterloo|Kitchener|Montreal|Montréal|Vancouver|Calgary|Edmonton|Winnipeg)\b/
/** Skills, mastery levels and the mastery challenge were taken off the site (owner, Nov 28): none of it may show. */
const SKILL_WORDS = /skill|mastery|challenge|proficient|familiar|mastered/i

afterAll(() => resetProgress())

describe('the Unit page, for a new visitor', () => {
  for (const unit of course.units) {
    describe(unitHeading(unit), () => {
      const html = render(paths.unit(course, unit))
      const text = textOf(html)
      const links = hrefs(html)
      const index = course.units.indexOf(unit)
      const ready = unit.lessons.filter((l) => l.status === 'ready')

      it('has one h1, the unit title, with "Unit N" before it and the breadcrumb back to Units', () => {
        expect(html.match(/<h1/g)).toHaveLength(1)
        expect(html).toMatch(new RegExp(`<h1 [^>]*>${esc(unit.title)}</h1>`))
        expect(html).toMatch(new RegExp(`<nav aria-label="Breadcrumb"[^>]*>.*?href="${paths.units()}"[^>]*>Units</a>.*?aria-current="page"[^>]*>${unitLabel(unit)}<`))
        expect(text).toContain(`${unitLabel(unit)} ${unit.title}`)
        expect(text).toContain(unit.summary)
      })

      it('sets the unit title in the large size at every width, like every other page title (Nov 29)', () => {
        const h1 = /<h1 [^>]*class="([^"]*)"/.exec(html)?.[1].split(' ') ?? []
        expect(h1).toContain('text-large')
        // no smaller size on phones, where it was the same size as the section titles under it
        expect(h1.filter((c) => /(^|:)text-(huge|medium)$/.test(c) || /^\w+:text-large$/.test(c))).toEqual([])
      })

      it('sets every section title in the medium size, one step under the h1 (owner, Nov 28: much smaller titles)', () => {
        const h2s = [...html.matchAll(/<h2 [^>]*class="([^"]*)"[^>]*>([^<]*)<\/h2>/g)].map((m) => ({ title: m[2], cls: m[1].split(' ') }))
        expect(h2s.map((h) => h.title)).toEqual(expect.arrayContaining(['Lessons', 'Unit test', 'Unit resources']))
        for (const h of h2s.filter((x) => ['Lessons', 'Unit test', 'Unit resources'].includes(x.title))) {
          expect(h.cls, h.title).toContain('text-medium')
          expect(h.cls.filter((c) => /(^|:)text-(huge|large)$/.test(c)), h.title).toEqual([])
        }
        // the previous and next units' rows are no bigger than the section titles either
        const unitRowTitles = [...html.matchAll(/<p class="([^"]*)"><a [^>]*>Unit \d+(?:\.\d)?: /g)].map((m) => m[1].split(' '))
        expect(unitRowTitles.length).toBeGreaterThan(0)
        for (const cls of unitRowTitles) expect(cls.filter((c) => /(^|:)text-(huge|large)$/.test(c))).toEqual([])
      })

      it('keeps every section, in order, and has no skills section', () => {
        const ids = ['lessons-heading', 'test-heading', 'resources-heading']
        const at = ids.map((id) => html.indexOf(`id="${id}"`))
        for (const [i, id] of ids.entries()) expect(at[i], id).toBeGreaterThan(0)
        expect([...at].sort((a, b) => a - b)).toEqual(at)
        for (const title of ['Lessons', 'Unit test', 'Unit resources']) expect(html).toContain(`>${title}</h2>`)
        expect(html).not.toContain('skills-heading')
        expect(html).not.toContain('>Skills</h2>')
        expect(html.indexOf('aria-label="Other units"')).toBeGreaterThan(at[2])
      })

      it('lets a new visitor start with the first lesson: the page’s one filled button', () => {
        const first = ready[0]
        const start = linksTo(html, paths.lesson(course, unit, first)).filter((l) => l.attrs.includes('bg-brand-600'))
        expect(start.map((l) => l.text)).toEqual([`Start with Lesson ${lessonNumber(unit, first)}`])
        expect(html.match(/bg-brand-600 text-on-brand/g)).toHaveLength(1)
        expect(text).not.toContain('Up next for you')
        expect(text).toContain(`${unit.lessons.length} lessons ·`)
      })

      it('shows every lesson as a row: its number, its title linking to it, and a button for its details', () => {
        const buttons = [...html.matchAll(/<button ([^>]*)>/g)].map((m) => m[1]).filter((b) => b.includes('aria-label="Details of Lesson'))
        expect(buttons).toHaveLength(ready.length)
        const rows = lessonRows(html)
        expect(rows).toHaveLength(unit.lessons.length)
        unit.lessons.forEach((lesson, i) => {
          const num = lessonNumber(unit, lesson)
          expect(text).toContain(`${num} ${lesson.title}`)
          expect(linksTo(html, paths.lesson(course, unit, lesson)).filter((l) => l.attrs.includes(`data-lesson-id="${lesson.id}"`)).map((l) => l.text)).toEqual([lesson.title])
          // the row's own badges: Extension (with its hint) on an extension lesson, and no Up next for a new visitor
          const row = rows[i]
          expect(row).toContain(`data-lesson-id="${lesson.id}"`)
          expect(row.match(/>Extension<\/span>/g)?.length ?? 0, lesson.title).toBe(lesson.extension ? 1 : 0)
          if (lesson.extension) expect(row).toContain(`title="${EXTENSION_HINT}">Extension</span>`)
          expect(row).not.toContain('Up next for you')
          const b = buttons[i]
          expect(b).toContain(`aria-label="Details of Lesson ${num}: ${esc(lesson.title)}"`)
          const open = i === 0
          expect(b).toContain(`aria-expanded="${open}"`)
          const id = /aria-controls="([^"]+)"/.exec(b)?.[1]
          // the details are in the markup, hidden until opened (the first lesson starts open)
          const panel = new RegExp(`<div id="${id}"${open ? '' : ' hidden=""'} class="grid-row-cols">(.*?)</div></li>`).exec(html)
          expect(panel, lesson.title).not.toBeNull()
          const details = panel?.[1] ?? ''
          expect(textOf(details)).toContain(lesson.summary)
          expect(details).toContain('>Learn</p>')
          expect(details).toContain('>Practice</p>')
          if (lesson.video) {
            expect(textOf(details)).toContain(`Video · ${formatClock(lesson.video.durationSec)} : ${lesson.title}`)
            expect(textOf(details)).toContain('Not watched yet')
          }
          if (lesson.practice) {
            expect(details).toContain(`href="${paths.practice(lesson.id)}"`)
            expect(textOf(details)).toContain('Instant feedback on every question')
            expect(textOf(details)).toContain(`Practice : ${lesson.title}`)
          }
          // the printables (owner, Nov 6: on every lesson card): on the row itself, in view without
          // opening it, each a link with its own name that says it opens a new tab, and not again in the details
          const printables: [string, string][] = []
          if ((lesson.notesDoc?.length ?? 0) > 0) {
            printables.push(['Notes (blank)', notesPrintHref(lesson.id, 'blank')], ['Notes (filled in)', notesPrintHref(lesson.id, 'filled')])
          }
          if ((lesson.practice?.items.length ?? 0) > 0) {
            printables.push(['Worksheet', worksheetHref(lesson.id)], ['Solutions', worksheetHref(lesson.id, { solutions: true })])
          }
          const onRow = row.split(`<div id="${id}"`)[0]
          if (printables.length > 0) expect(onRow).toContain(`<ul aria-label="Resources for Lesson ${num}"`)
          for (const [label, href] of printables) {
            expect(linksTo(row, href), label).toHaveLength(1)
            const link = linksTo(onRow, href)
            expect(link.map((l) => l.text), label).toEqual([expect.stringMatching(new RegExp(`^${reEsc(label)} : .+ \\(opens in a new tab\\)$`))])
            expect(link[0].attrs).toContain('target="_blank"')
          }
          expect(details).not.toContain('target="_blank"')
          expect(details).not.toMatch(/>Resources</)
          // the opened details never let the pointer pick a cover through them, and keep the text shadow
          expect(details).toMatch(/data-stage-ignore="" class="tg-unit-details /)
        })
        expect(unitCss).toMatch(/\.tg-ring-text \.tg-unit-details\s*\{\s*text-shadow:\s*inherit;/)
      })

      it('keeps the unit test with its invitation, facts and both ways to take it', () => {
        expect(text).toContain(`${unitLabel(unit)} test`)
        expect(text).toContain('Ready for the unit test?')
        expect(text).toContain('At least one question on every lesson in this unit, timed like a real test. You’ll see your marks and every solution when you hand it in.')
        expect(text).toMatch(/\d+ questions · [^·]+ · \d+ marks · timed/)
        expect(html).toMatch(new RegExp(`href="${paths.unitTest(unit.id)}"[^>]*>Start unit test</a>`))
        expect(links).toContain(paths.unitTest(unit.id, true))
        expect(text).toContain('Untimed practice version')
      })

      it('keeps the four unit packages', () => {
        expect(text).toContain('Recorded lessons only. Print, or save as PDF from the print dialog.')
        for (const [kind, label] of [
          ['notes', 'Unit notes package'],
          ['notes-filled', 'Unit notes package (filled in)'],
          ['workbook', 'Unit workbook'],
          ['workbook-solutions', 'Unit workbook solutions'],
        ] as const) {
          expect(linksTo(html, paths.unitPrint(unit.id, kind)).map((l) => l.text)).toEqual([label])
        }
      })

      it('links the previous and next units as big rows', () => {
        const prev: Unit | undefined = course.units[index - 1]
        const next: Unit | undefined = course.units[index + 1]
        if (prev) {
          expect(text).toContain(`Previous unit ${unitHeading(prev)}`)
          expect(links).toContain(paths.unit(course, prev))
        } else expect(text).not.toContain('Previous unit')
        if (next) {
          expect(text).toContain(`Next unit ${unitHeading(next)}`)
          expect(links).toContain(paths.unit(course, next))
        } else expect(text).not.toContain('Next unit')
      })

      it('makes every link and control a 44 px target', () => {
        for (const cls of [...html.matchAll(/class="([^"]*)"/g)].map((m) => m[1].split(' '))) {
          expect(cls).not.toContain('h-9')
          expect(cls).not.toContain('min-h-9')
          expect(cls).not.toContain('min-h-8')
        }
        // lesson titles grow to 44 px (unit.css); the resource links and the video link are min-h-11
        expect(html.match(/class="tg-unit-lesson-link /g)).toHaveLength(ready.length)
        expect(unitCss).toMatch(/--tg-grow:\s*max\(0px,\s*calc\(\(2\.75rem - 1\.05em\) \/ 2\)\)/)
        expect(/\.tg-unit-lesson-link \{[^}]*\}/.exec(unitCss)?.[0]).toMatch(/min-height:\s*2\.75rem;/)
        const resourceLinks = [...html.matchAll(/<a [^>]*target="_blank"[^>]*class="([^"]*)"/g)].map((m) => m[1])
        expect(resourceLinks.length).toBeGreaterThan(0)
        for (const cls of resourceLinks) expect(cls.split(' ')).toContain('min-h-11')
        // wide as well as tall: the breadcrumb's short "Units" link
        const crumb = /<nav aria-label="Breadcrumb"[^>]*>.*?<a ([^>]*)>Units<\/a>/.exec(html)?.[1] ?? ''
        expect(classOf(crumb)).toEqual(expect.arrayContaining(['min-h-11', 'min-w-11']))
      })

      it('follows the wording rules: no em dashes, course codes, emojis, city names, coming-soon notes or skills', () => {
        // the visible text and what screen readers and tooltips say (aria-label, title, alt)
        const labels = attrWords(html)
        expect(labels).toEqual(expect.arrayContaining([expect.stringMatching(/^Details of Lesson /)]))
        for (const words of [text, ...labels]) {
          expect(words).not.toMatch(/—/)
          expect(words).not.toMatch(SKILL_WORDS)
          expect(words).not.toMatch(/MCV4U|MHF4U|MCR3U/i)
          expect(words).not.toMatch(/\p{Extended_Pictographic}/u)
          expect(words).not.toMatch(CITIES)
          // the only coming-soon note in a unit is a coming-soon lesson's "Video coming soon"
          expect(words.replace(/Video coming soon/g, '')).not.toMatch(/coming soon/i)
        }
        for (const href of links) expect(href.toLowerCase()).not.toContain('mcv4u')
      })
    })
  }

  it('has extension lessons among the published ones, so the Extension badge check above runs', () => {
    expect(course.units.flatMap((u) => u.lessons).filter((l) => l.status === 'ready' && l.extension).length).toBeGreaterThan(0)
  })

  it('has published lessons with all four printables, so the row checks above see Notes, Worksheet and Solutions', () => {
    const all = course.units.flatMap((u) => u.lessons).filter((l) => l.status === 'ready')
    expect(all.filter((l) => (l.notesDoc?.length ?? 0) > 0 && (l.practice?.items.length ?? 0) > 0).length).toBeGreaterThan(0)
  })

  it('keeps each row’s printables compact: small plain links, two short columns on a phone, one line from 640 px', () => {
    const html = render(paths.unit(course, course.units[0]))
    const list = /<ul aria-label="Resources for Lesson [^"]*" class="([^"]*)">(.*?)<\/ul>/.exec(html)
    const cls = list?.[1].split(' ') ?? []
    expect(cls).toEqual(expect.arrayContaining(['text-sm', 'flex', 'flex-wrap', 'min-[360px]:grid', 'min-[360px]:grid-flow-col', 'min-[360px]:grid-rows-2', 'sm:flex']))
    // no icons: underlined words in ink, each a 44 px target
    const links = list?.[2] ?? ''
    expect(links).not.toContain('<svg')
    const linkClasses = [...links.matchAll(/<a [^>]*class="([^"]*)"/g)].map((m) => m[1].split(' '))
    expect(linkClasses).toHaveLength(4)
    for (const c of linkClasses) expect(c).toEqual(expect.arrayContaining(['min-h-11', 'text-ink', 'underline']))
  })

  it('opens the Up next row when progress arrives after load: the open row remounts, as Row takes defaultOpen once', () => {
    // a static render cannot show the remount (the browser check does); this pins the key that causes it
    expect(unitPageSrc).toMatch(/key=\{openId === lesson\.id \? `\$\{lesson\.id\}:open` : lesson\.id\}/)
    expect(unitPageSrc).toContain('defaultOpen={openId === lesson.id}')
  })

  it('shows the ring with this unit’s covers, and nothing on the page drifts with the scroll', () => {
    expect(unitPageSrc).toContain('useStagePage({ ...STAGE_PRESETS.unit, set: { unit: unit.id } })')
    expect(unitPageSrc).not.toMatch(/useParallax|data-speed/)
  })

  it('says so when the unit does not exist', () => {
    const html = render('/course/calculus-and-vectors/no-such-unit')
    expect(html).toContain('We couldn’t find that unit.')
  })
})

describe('the Unit page, for a returning learner', () => {
  const unit = course.units[0]
  const [first, second] = unit.lessons
  const now = Date.now()
  const seeded: ProgressState = {
    ...createEmptyProgress('test-device', now),
    videos: {
      [first.id]: {
        lessonId: first.id,
        maxWatchedSec: first.video?.durationSec ?? 600,
        watchedSec: first.video?.durationSec ?? 600,
        lastPositionSec: first.video?.durationSec ?? 600,
        durationSec: first.video?.durationSec ?? 600,
        completed: true,
        updatedAt: now - 60_000,
      },
      // the second lesson's video 40% watched
      [second.id]: {
        lessonId: second.id,
        maxWatchedSec: Math.round((second.video?.durationSec ?? 600) * 0.4),
        watchedSec: Math.round((second.video?.durationSec ?? 600) * 0.4),
        lastPositionSec: Math.round((second.video?.durationSec ?? 600) * 0.4),
        durationSec: second.video?.durationSec ?? 600,
        completed: false,
        updatedAt: now - 30_000,
      },
    },
    sessions: [
      {
        id: 'test-practice',
        mode: 'practice',
        lessonId: first.id,
        startedAt: now - 7_200_000,
        finishedAt: now - 6_900_000,
        total: 10,
        correct: 8,
        attemptIds: [],
      },
      {
        id: 'test-unit-test',
        mode: 'unit-test',
        lessonId: null,
        startedAt: now - 3_600_000,
        finishedAt: now - 1_800_000,
        total: 10,
        correct: 7,
        attemptIds: [],
        scope: { kind: 'unit', id: unit.id },
        variant: 'timed',
        marks: { earned: 37, possible: 50, byCategory: {} },
      },
    ],
  }
  replaceProgress(seeded)
  const progress = getProgress()
  const step = nextStep(progress, course, { unitId: unit.id })
  const html = render(paths.unit(course, unit))
  const text = textOf(html)

  it('has an Up next step in this unit', () => {
    expect(step).not.toBeNull()
  })

  it('shows the Up next card as the page’s one filled button, and no Start button', () => {
    expect(text).toContain('Up next for you')
    expect(text).toContain(step!.label)
    expect(linksTo(html, step!.href).some((l) => l.attrs.includes('bg-brand-600'))).toBe(true)
    expect(html.match(/bg-brand-600 text-on-brand/g)).toHaveLength(1)
    expect(text).not.toContain('Start with Lesson')
    expect(text).toMatch(/lessons · \d+ min · In progress/)
  })

  it('opens the Up next lesson and marks it, and shows how much of a video was watched', () => {
    const lesson = unit.lessons.find((l) => l.id === step!.lessonId)
    expect(lesson, 'the Up next step is a lesson of this unit').toBeDefined()
    const num = lessonNumber(unit, lesson!)
    expect(text).toContain(`${num} ${lesson!.title}`)
    // exactly one row is open, the Up next lesson's
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1)
    const rows = lessonRows(html)
    const open = rows.filter((r) => r.includes('aria-expanded="true"'))
    expect(open).toHaveLength(1)
    expect(open[0]).toContain(`aria-label="Details of Lesson ${num}: ${esc(lesson!.title)}"`)
    // that row carries the badge itself (the Up next card above says "Up next for you" twice on its own),
    // an outline pill like the row's other tags, never a grey-filled one (owner: tags are white pills)
    const badge = /<span class="([^"]*)">Up next for you<\/span>/.exec(open[0])?.[1].split(' ') ?? []
    expect(badge).toEqual(expect.arrayContaining(['rounded-full', 'border', 'border-field', 'bg-transparent', 'text-ink']))
    expect(badge.filter((c) => /^bg-(?!transparent$)/.test(c))).toEqual([])
    expect(rows.filter((r) => r.includes('Up next for you'))).toEqual(open)
    expect(text).toContain(`Video · ${formatClock(second.video?.durationSec ?? 0)}`)
    expect(text).toContain('100% watched')
    expect(text).toContain('40% watched')
  })

  it('marks a lesson complete once its video is watched and a practice set is finished, and says how far a started one is', () => {
    const rows = lessonRows(html)
    const row = (id: string) => rows.find((r) => r.includes(`data-lesson-id="${id}"`)) ?? ''
    expect(row(first.id)).toContain('aria-label="Complete"')
    // the ring says what it stands for in words: how much is watched, and the practice best once there is one
    expect(row(second.id)).toContain('aria-label="In progress: 40% watched"')
    for (const r of rows) expect(attrWords(r).join(' ')).not.toMatch(SKILL_WORDS)
  })

  it('shows the best practice score in the practiced lesson’s details', () => {
    const row = lessonRows(html).find((r) => r.includes(`data-lesson-id="${first.id}"`)) ?? ''
    expect(textOf(row)).toContain('Best 80%')
    expect(textOf(row)).not.toContain('Instant feedback on every question')
    // every other lesson still invites a first try
    for (const r of lessonRows(html).filter((x) => x !== row)) expect(textOf(r)).not.toMatch(/Best \d+%/)
  })

  it('keeps the best unit test result and offers a retake', () => {
    expect(text).toContain('Take the unit test again')
    expect(text).toMatch(/Best: Level 3 \(74%\) · /)
    expect(text).toContain('Retake with new questions')
  })
})

describe('the Units page', () => {
  const html = render('/units')

  it('is the home page’s units section with the page heading, over the ring', () => {
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html).toMatch(/<h1 [^>]*>Units<\/h1>/)
    expect(html).toContain('tg-home-pad')
    for (const unit of course.units) expect(hrefs(html)).toContain(paths.unit(course, unit))
    expect(unitsPageSrc).toContain('useStagePage(STAGE_PRESETS.units)')
    expect(unitsPageSrc).toContain('<UnitsOverview course={course} headingLevel={1} />')
  })
})

describe('a coming-soon lesson row', () => {
  const unit = course.units[0]
  const soon = { ...unit.lessons[1], status: 'coming-soon' as const }
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(RowList, null, createElement(UnitLessonRow, { course, unit: { ...unit, lessons: unit.lessons.map((l) => (l.id === soon.id ? soon : l)) }, lesson: soon, progress: createEmptyProgress('t'), defaultOpen: true })),
    ),
  )
  const text = textOf(html)

  it('is not a link and has no details to open, and says its video is coming soon', () => {
    expect(html).not.toContain('<a ')
    expect(html).not.toContain('<button')
    expect(text).toContain(soon.title)
    expect(text).toContain('Video coming soon')
    expect(text).toContain(soon.summary)
    expect(html).toContain('aria-label="Coming soon"')
  })

  it('keeps plain-text math in its summary on one line, like an opened row', () => {
    const withPrime = { ...soon, summary: 'Link the sign of f′ to where f′(x) changes sign.' }
    const markup = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(RowList, null, createElement(UnitLessonRow, { course, unit, lesson: withPrime, progress: createEmptyProgress('t') }))))
    expect([...markup.matchAll(NOWRAP)].map((m) => m[1])).toEqual(['f′', 'f′(x)'])
  })
})

describe('a unit test row with no questions yet', () => {
  // shaped like a lesson published from the admin dashboard (media/pipeline/make_lesson.py): a video, no skills, no practice.
  // Its own unit id, so the cached test facts of the real units are not used.
  const base = course.units[0]
  const published = { ...base.lessons[0], id: 'test.no-practice.lesson', slug: 'no-practice-lesson', skills: [], practice: undefined, notesDoc: undefined }
  const row = (unit: Unit) =>
    renderToStaticMarkup(createElement(MemoryRouter, null, createElement(RowList, { as: 'ul' }, createElement(UnitTestRow, { unit, progress: createEmptyProgress('t') }))))

  it('says the test opens once a lesson in the unit has practice questions when its recorded lessons have none', () => {
    const html = row({ ...base, id: 'test.no-practice', lessons: [published] })
    const text = textOf(html)
    expect(text).toContain(`${unitLabel(base)} test`)
    expect(text).toContain('The unit test opens once a lesson in this unit has practice questions.')
    expect(text).not.toMatch(/recorded/i)
    // locked: not a link, no Start button
    expect(html).not.toContain('<a ')
    expect(text).not.toContain('Start unit test')
  })

  it('says it unlocks when lessons are recorded when nothing in the unit is recorded', () => {
    const html = row({ ...base, id: 'test.nothing-recorded', lessons: [{ ...published, id: 'test.nothing-recorded.lesson', status: 'coming-soon' as const, video: undefined }] })
    expect(textOf(html)).toContain('Unlocks when lessons are recorded.')
    expect(html).not.toContain('<a ')
  })

  it('reads its words from the lesson page’s unit test facts, so both say the same', () => {
    expect(unitTestRowSrc).toContain('meta={unitTestLockReason(unit)}')
    expect(unitTestRowSrc).not.toContain('Unlocks when lessons are recorded.')
  })
})

describe('plain-text math in the summaries on the Unit page', () => {
  /** The words MathText (lesson goals, notes) keeps on one line in `source`. */
  const mathTextWords = (source: string) => [...renderToStaticMarkup(createElement(MathText, { source })).matchAll(NOWRAP)].map((m) => m[1])
  const checked: string[] = []

  for (const unit of course.units.filter((u) => u.lessons.length > 0)) {
    it(`${unitHeading(unit)}: every word with a prime or superscript is one no-wrap span, exactly as MathText splits it (no "f′ | (x)" at any width)`, () => {
      const html = render(paths.unit(course, unit))
      const rows = lessonRows(html)
      // the unit's own summary, under its title
      const lead = /<h1 [^>]*>.*?<\/h1><div [^>]*><div [^>]*><p class="text-ink">(.*?)<\/p>/.exec(html)?.[1] ?? ''
      expect(textOf(lead).trim()).toBe(unit.summary)
      expect([...lead.matchAll(NOWRAP)].map((m) => m[1])).toEqual(mathTextWords(unit.summary))
      unit.lessons.forEach((lesson, i) => {
        // the summary's paragraph: in the opened details of a ready lesson, under the title of a coming-soon one
        const p = [...rows[i].matchAll(/<p class="[^"]*max-w-\[52ch\][^"]*">(.*?)<\/p>/g)].map((m) => m[1]).find((inner) => textOf(inner).trim() === lesson.summary)
        expect(p, lesson.title).toBeDefined()
        const words = [...(p ?? '').matchAll(NOWRAP)].map((m) => m[1])
        expect(words, lesson.title).toEqual(mathTextWords(lesson.summary))
        if (words.length > 0) checked.push(lesson.title)
      })
    })
  }

  it('found summaries with plain-text math to check (f′(x) in Unit 1, f′(g(x)) in Unit 3)', () => {
    expect(checked).toEqual(expect.arrayContaining(['The Derivative from First Principles', 'The Number e']))
  })
})
