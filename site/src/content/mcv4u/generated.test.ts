import { matchPath } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import appSource from '../../App.tsx?raw'
import indexHtml from '../../../index.html?raw'
import deploySource from '../../../scripts/deploy-pages.mjs?raw'
import { appPagePaths, pageFiles, relativeUrls, routePatterns, sizeText } from '../../../scripts/pages-site'
import { paths } from '../../components/course/courseHelpers'
import type { Lesson, Unit } from '../types'
import { allLessons, courses, lessonPath, publishedCourse } from '../index'
import { lessonMedia } from '../lessonMedia'
import { MEDIA_VIDEOS_URL } from '../videoOverride'
import { mcv4u } from './course'
import { applyGenerated } from './generated'
import { generatedLessons } from './lessons/generated'
import { videoOverrides } from './lessons/video-overrides'

const planned = (unit: string, slug: string, extension = false): Lesson => ({
  id: `mcv4u.u${unit}.${slug}`,
  slug,
  title: slug,
  summary: 'planned',
  status: 'coming-soon',
  skills: [],
  ...(extension ? { extension: true } : {}),
})

const generated = (unit: string, slug: string, extra: Partial<Lesson> = {}): Lesson => ({
  id: `mcv4u.u${unit}.${slug}`,
  slug,
  title: `Generated ${slug}`,
  summary: 'From the admin dashboard.',
  status: 'ready',
  video: {
    src: `https://media.stayonthetangent.ca/videos/${slug}-720p.mp4`,
    srcSd: `https://media.stayonthetangent.ca/videos/${slug}-720p.mp4`,
    poster: `/media/posters/${slug}.jpg`,
    captions: `/media/captions/${slug}.vtt`,
    durationSec: 300,
    chapters: [],
    callouts: [],
  },
  skills: [],
  ...extra,
})

function fixture(): Unit[] {
  return [
    {
      id: 'mcv4u.u1',
      slug: 'derivatives',
      number: 1,
      title: 'Derivatives',
      summary: '',
      lessons: [
        { ...generated('1', 'recorded'), title: 'Recorded by hand', video: undefined },
        planned('1', 'limit-laws', true),
        planned('1', 'equations-of-tangents'),
      ],
    },
    { id: 'mcv4u.u5', slug: 'curve-sketching', number: 5, title: 'Curve Sketching', summary: '', lessons: [planned('5', 'concavity')] },
    { id: 'mcv4u.u5-5', slug: 'trig', number: 5.5, title: 'Trig', summary: '', lessons: [] },
  ]
}

const ids = (unit: Unit) => unit.lessons.map((l) => l.id)

describe('applyGenerated', () => {
  it('returns the units themselves when nothing was generated', () => {
    const units = fixture()
    expect(applyGenerated(units, [])).toBe(units)
    expect(applyGenerated(mcv4u.units, [])).toBe(mcv4u.units)
  })

  it('replaces the coming-soon entry with the same id, in place', () => {
    const units = fixture()
    const lesson = generated('1', 'equations-of-tangents')
    const out = applyGenerated(units, [lesson])
    expect(ids(out[0])).toEqual(['mcv4u.u1.recorded', 'mcv4u.u1.limit-laws', 'mcv4u.u1.equations-of-tangents'])
    expect(out[0].lessons[2]).toBe(lesson)
    expect(out[0].lessons[2].status).toBe('ready')
  })

  it("keeps the plan's extension tag unless the lesson sets its own", () => {
    const out = applyGenerated(fixture(), [generated('1', 'limit-laws')])
    expect(out[0].lessons[1]).toMatchObject({ id: 'mcv4u.u1.limit-laws', status: 'ready', extension: true })
    const own = applyGenerated(fixture(), [generated('1', 'limit-laws', { extension: false })])
    expect(own[0].lessons[1].extension).toBe(false)
  })

  it('adds a lesson with no planned entry at the end of its unit, in the given order', () => {
    const out = applyGenerated(fixture(), [generated('5', 'b-second'), generated('1', 'new-one'), generated('5', 'a-third')])
    expect(ids(out[0]).at(-1)).toBe('mcv4u.u1.new-one')
    expect(ids(out[1])).toEqual(['mcv4u.u5.concavity', 'mcv4u.u5.b-second', 'mcv4u.u5.a-third'])
  })

  it('finds a unit whose id has a hyphen (unit 5.5)', () => {
    const out = applyGenerated(fixture(), [generated('5-5', 'derivative-of-sine')])
    expect(ids(out[2])).toEqual(['mcv4u.u5-5.derivative-of-sine'])
  })

  it('never changes the units it was given', () => {
    const units = fixture()
    const before = JSON.stringify(units)
    const out = applyGenerated(units, [generated('1', 'equations-of-tangents'), generated('5', 'extra')])
    expect(JSON.stringify(units)).toBe(before)
    expect(out).not.toBe(units)
    expect(out[0]).not.toBe(units[0])
  })

  it('refuses an id that names no unit of the course', () => {
    expect(() => applyGenerated(fixture(), [generated('4', 'optimization')])).toThrow(/unit/)
    expect(() => applyGenerated(fixture(), [{ ...generated('1', 'x'), id: 'mcv4u.u1.y' }])).toThrow(/unit/)
  })

  it('refuses to replace a recorded lesson', () => {
    expect(() => applyGenerated(fixture(), [generated('1', 'recorded')])).toThrow(/not coming soon/)
  })

  it('refuses a recorded lesson id that sits in another unit (old ids keep their first unit number)', () => {
    // like the power rule: id mcv4u.u2.power-rule, but it sits in Unit 1
    const units = fixture()
    units[0].lessons.push({ ...generated('5', 'power-rule'), title: 'Recorded by hand' })
    expect(() => applyGenerated(units, [generated('5', 'power-rule')])).toThrow(/not coming soon/)
  })

  it("refuses a slug that is another lesson's (addresses use slugs)", () => {
    expect(() => applyGenerated(fixture(), [generated('5', 'limit-laws')])).toThrow(/already used by mcv4u.u1.limit-laws/)
    expect(() => applyGenerated(fixture(), [generated('5', 'recorded')])).toThrow(/already used/)
  })

  it('fits a planned slot of the real course, which then publishes its unit', () => {
    const unit = mcv4u.units.find((u) => u.lessons.some((l) => l.status === 'coming-soon') && u.lessons.every((l) => l.status !== 'ready'))
    const slot = unit?.lessons.find((l) => l.status === 'coming-soon')
    if (!unit || !slot) return // every unit has a recorded lesson by now
    const lesson = generated(unit.id.slice('mcv4u.u'.length), slot.slug)
    const units = applyGenerated(mcv4u.units, [lesson])
    const published = publishedCourse({ ...mcv4u, units })
    const pubUnit = published.units.find((u) => u.id === unit.id)
    expect(pubUnit?.lessons.map((l) => l.id)).toEqual([slot.id])
    const slugs = published.units.flatMap((u) => u.lessons.map((l) => l.slug))
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('refuses a lesson listed twice', () => {
    expect(() => applyGenerated(fixture(), [generated('5', 'twice'), generated('5', 'twice')])).toThrow(/twice/)
  })
})

describe('the generated lessons in the course', () => {
  const lessons = mcv4u.units.flatMap((u) => u.lessons.map((l) => ({ unit: u, lesson: l })))
  const published = publishedCourse(mcv4u).units.flatMap((u) => u.lessons)

  it('each appears exactly once, in its own unit, and is published', () => {
    for (const g of generatedLessons) {
      const found = lessons.filter((x) => x.lesson.id === g.id)
      expect(found, g.id).toHaveLength(1)
      expect(`${found[0].unit.id}.${g.slug}`).toBe(g.id)
      expect(published.some((l) => l.id === g.id)).toBe(true)
    }
  })

  it('stream from the media host, with poster and captions on the site, in final-video seconds', () => {
    for (const g of generatedLessons) {
      expect(g.status).toBe('ready')
      expect(g.skills).toEqual([])
      expect(g.practice).toBeUndefined()
      const v = g.video
      expect(v, g.id).toBeDefined()
      if (!v) continue
      expect(v.src).toBe(`https://media.stayonthetangent.ca/videos/${g.slug}-720p.mp4`)
      expect(v.srcSd).toBe(v.src)
      expect(v.poster).toBe(`/media/posters/${g.slug}.jpg`)
      expect(v.captions).toBe(`/media/captions/${g.slug}.vtt`)
      expect(v.durationSec).toBeGreaterThan(0)
      const times = v.chapters.map((c) => c.t)
      expect(times).toEqual([...times].sort((a, b) => a - b))
      for (const t of times) expect(t >= 0 && t <= v.durationSec).toBe(true)
      for (const c of v.callouts ?? []) {
        expect(c.until).toBeGreaterThan(c.t)
        expect(['correction', 'key-step']).toContain(c.kind)
      }
    }
  })
})

/**
 * The lesson videos GitHub Pages serves: deploy-pages.mjs publishes the 720p file (srcSd) of each
 * under /media/videos/. A Pages site may be 1 GB at most and these fill most of it (deploy-pages.mjs
 * refuses a site over 990,000,000 bytes), so the list is frozen: every new lesson video, hand-built
 * or made from the admin dashboard, streams from the media host (MEDIA_VIDEOS_URL). A replaced video
 * plays from the media host too, and its old file leaves the site.
 */
const PAGES_VIDEOS = [
  'first-principles',
  'power-rule',
  'product-rule',
  'quotient-rule',
  'chain-rule',
  'higher-order-derivatives',
  'implicit-differentiation',
  'related-rates-spheres',
  'related-rates-cartesian',
  'related-rates-cones',
  'the-number-e',
  'natural-logarithm',
  'derivative-of-a-to-the-x',
  'derivative-of-log-a',
]
const pagesVideoFiles = new Set(PAGES_VIDEOS.flatMap((stem) => [`/media/videos/${stem}.mp4`, `/media/videos/${stem}-720p.mp4`]))

/** Each lesson video file that is neither one of the frozen Pages files nor on the media host. */
function videoHostProblems(lessons: readonly Lesson[]): string[] {
  const out: string[] = []
  for (const lesson of lessons) {
    const v = lesson.video
    if (!v || v.youtubeId !== undefined) continue
    for (const file of [v.src, v.srcSd]) {
      if (file === undefined || pagesVideoFiles.has(file) || file.startsWith(MEDIA_VIDEOS_URL)) continue
      out.push(`${lesson.id}: ${file}`)
    }
  }
  return out
}

describe('where lesson videos play from', () => {
  it('puts no new video on GitHub Pages: each lesson plays one of the 14 there, or streams from the media host', () => {
    expect(PAGES_VIDEOS).toHaveLength(14)
    const lessons = mcv4u.units.flatMap((u) => u.lessons)
    expect(lessons.some((l) => l.video)).toBe(true)
    expect(videoHostProblems(lessons)).toEqual([])
  })

  it('lets a new hand-built lesson stream from the media host, which keeps its video off Pages (docs/LESSON_BUILD.md)', () => {
    // a hand-built lesson: lessons/<slug>.ts, imported by course.ts in place of its soon(...) entry, so
    // neither generated nor replaced, with src and srcSd on the media host as LESSON_BUILD.md says
    const slot = mcv4u.units.flatMap((unit) => unit.lessons.map((lesson) => ({ unit, lesson }))).find((x) => x.lesson.status === 'coming-soon')
    if (!slot) return // every planned lesson is recorded by now
    const handBuilt: Lesson = { ...generated(slot.unit.id.slice('mcv4u.u'.length), slot.lesson.slug), title: slot.lesson.title }
    expect(handBuilt.id).toBe(slot.lesson.id)
    expect(generatedLessons.some((g) => g.id === handBuilt.id)).toBe(false)
    expect(videoOverrides.some((o) => o.lessonId === handBuilt.id)).toBe(false)
    const units = mcv4u.units.map((u) => ({ ...u, lessons: u.lessons.map((l) => (l.id === handBuilt.id ? handBuilt : l)) }))
    expect(publishedCourse({ ...mcv4u, units }).units.flatMap((u) => u.lessons)).toContain(handBuilt)
    // the rule above, run on the course with the hand-built lesson in it
    expect(videoHostProblems(units.flatMap((u) => u.lessons))).toEqual([])
    // on the home page its poster is its cover and it has no teaser, so src/content/teasers.test.ts asks for none
    expect(lessonMedia(handBuilt)).toMatchObject({ cover: handBuilt.video?.poster, teaser: null })
    // deploy-pages.mjs copies to Pages only the files named by `srcSd: '/media/videos/...'` in lessons/*.ts
    const pagesFile = /srcSd:\s*'\/media\/videos\/([^']+)'/g
    expect(deploySource).toContain(`src.matchAll(${String(pagesFile)})`)
    expect([...`    srcSd: '${handBuilt.video?.srcSd}',`.matchAll(pagesFile)]).toEqual([])
    expect([...`    srcSd: '/media/videos/power-rule-720p.mp4',`.matchAll(pagesFile)].map((m) => m[1])).toEqual(['power-rule-720p.mp4'])
  })

  it('refuses a new video file on Pages, and a video on any other host', () => {
    const handBuilt = generated('1', 'equations-of-tangents')
    const video = handBuilt.video
    if (!video) throw new Error('the fixture has a video')
    const onPages = (src: string, srcSd: string): Lesson => ({ ...handBuilt, video: { ...video, src, srcSd } })
    expect(videoHostProblems([onPages('/media/videos/equations-of-tangents.mp4', '/media/videos/equations-of-tangents-720p.mp4')])).toEqual([
      'mcv4u.u1.equations-of-tangents: /media/videos/equations-of-tangents.mp4',
      'mcv4u.u1.equations-of-tangents: /media/videos/equations-of-tangents-720p.mp4',
    ])
    expect(videoHostProblems([onPages('https://media.example.com/videos/x.mp4', '/media/videos/power-rule-720p.mp4')])).toEqual([
      'mcv4u.u1.equations-of-tangents: https://media.example.com/videos/x.mp4',
    ])
  })
})

describe('GitHub Pages (scripts/pages-site.ts, used by scripts/deploy-pages.mjs)', () => {
  const patterns = routePatterns(appSource)
  const pagePaths = appPagePaths(patterns, courses)
  const noQuery = (href: string) => href.split('?')[0]

  it("reads every route of App.tsx's route table", () => {
    expect(patterns).toHaveLength(appSource.match(/\bpath:/g)?.length ?? -1)
    expect(patterns).toEqual(expect.arrayContaining(['/', '/units', '/course/:courseSlug/:unitSlug/:lessonSlug', '/admin', '*']))
    expect(() => routePatterns('[{ path: `/x/${y}` }]')).toThrow(/plain quoted/)
  })

  it('gives every page of the app its own address, so a direct load or a refresh answers 200', () => {
    const expected = ['/units', '/courses', '/search', '/challenge', '/settings', '/review', '/progress', '/account', '/privacy', '/admin']
    expected.push(paths.units(), paths.settings(), paths.review(), paths.search())
    for (const course of courses) {
      // /challenge/<course>: the old mastery challenge's address, which the router still redirects
      expected.push(`/course/${course.slug}`, paths.exam(course.id), `/challenge/${course.slug}`)
      for (const unit of course.units) {
        expected.push(paths.unit(course, unit), noQuery(paths.unitTest(unit.id, true)), noQuery(paths.unitPrint(unit.id, 'workbook')))
        for (const lesson of unit.lessons) {
          expected.push(paths.lesson(course, unit, lesson), lessonPath(lesson.id), paths.practice(lesson.id), paths.worksheet(lesson.id))
          expected.push(noQuery(paths.notesPrint(lesson.id)), `/quiz/${lesson.slug}`)
        }
      }
    }
    expect(allLessons().length).toBeGreaterThan(0)
    for (const p of expected) expect(pagePaths, p).toContain(p)
    expect(new Set(pagePaths).size).toBe(pagePaths.length)
  })

  it('lists only addresses the router has a page for; the home page and unknown paths are left to index.html and 404.html', () => {
    const routes = patterns.filter((p) => p !== '*')
    for (const p of pagePaths) {
      expect(p, p).toMatch(/^(?:\/[a-z0-9-]+)+$/)
      expect(routes.some((r) => matchPath(r, p) !== null), p).toBe(true)
    }
    expect(pagePaths).not.toContain('/')
    const course = courses[0]
    expect(pagePaths).not.toContain(`/course/${course.slug}/${course.units[0].slug}/no-such-lesson`)
    expect(pagePaths).not.toContain('/no-such-page')
  })

  it('covers a lesson made from the admin dashboard, and its unit, on the next deploy', () => {
    const unit =
      mcv4u.units.find((u) => u.lessons.some((l) => l.status === 'coming-soon') && u.lessons.every((l) => l.status !== 'ready')) ??
      mcv4u.units.find((u) => u.lessons.some((l) => l.status === 'coming-soon'))
    const slot = unit?.lessons.find((l) => l.status === 'coming-soon')
    if (!unit || !slot) return // every planned lesson is recorded by now
    const course = publishedCourse({ ...mcv4u, units: applyGenerated(mcv4u.units, [generated(unit.id.slice('mcv4u.u'.length), slot.slug)]) })
    const address = `/course/${course.slug}/${unit.slug}/${slot.slug}`
    expect(pagePaths).not.toContain(address)
    expect(appPagePaths(patterns, [course])).toEqual(
      expect.arrayContaining([
        address,
        `/course/${course.slug}/${unit.slug}`,
        `/practice/${slot.slug}`,
        `/worksheet/${slot.slug}`,
        `/print/notes/${slot.slug}`,
        `/test/${unit.slug}`,
        `/print/unit/${unit.slug}`,
      ]),
    )
  })

  it('gives an old address a page only while a redirect route of App.tsx still catches it', () => {
    expect(appPagePaths(['/challenge/*'], courses)).toEqual(['/challenge', ...courses.map((c) => `/challenge/${c.slug}`)])
    expect(appPagePaths(['/challenge'], courses)).toEqual(['/challenge'])
    expect(appPagePaths(['/units'], courses)).toEqual(['/units'])
  })

  it('stops the deploy for a route whose addresses it cannot list', () => {
    expect(() => appPagePaths(['/notes/:sheetId'], courses)).toThrow(/:sheetId/)
    expect(() => appPagePaths(['/files/:name?'], courses)).toThrow(/cannot list/)
  })

  it('answers /path with path.html and /path/ with path/index.html', () => {
    expect(pageFiles('/units')).toEqual(['units.html', 'units/index.html'])
    expect(pageFiles('/course/c/u')).toEqual(['course/c/u.html', 'course/c/u/index.html'])
    expect(() => pageFiles('/')).toThrow()
  })

  it('needs every link in index.html to start with /, since the pages sit in folders', () => {
    expect(relativeUrls(indexHtml)).toEqual([])
    expect(relativeUrls('<link href="/a.css"><script src="assets/x.js"></script><img src="https://x.ca/y.png">')).toEqual(['assets/x.js'])
  })

  it('logs the staged size in bytes, MB and MiB, with the byte count first for the worker', () => {
    expect(sizeText(938_752_001)).toBe('938,752,001 bytes, 938.8 MB, 895.3 MiB')
    // the deploy uses this sizeText, not one of its own
    expect(deploySource).toMatch(/\{[^}]*\bsizeText\b[^}]*\} = await tsImport\('\.\/pages-site\.ts'/)
    expect(deploySource).not.toMatch(/(?:const|let|function) sizeText\b/)
    expect(deploySource).toContain('Staged ${OUT} (${sizeText(total)};')
    // media/pipeline/worker.py parse_staged
    const line = `Staged C:\\deploy\\site (${sizeText(941_429_366)}; 98 app pages; accounts on, API https://api.stayonthetangent.ca)`
    expect(/Staged .*?\(([\d,]+) bytes/.exec(line)?.[1]).toBe('941,429,366')
  })

  it('keeps the noindex tag, robots.txt, 404.html for unknown paths and the size cap', () => {
    expect(deploySource).toContain('<meta name="robots" content="noindex, nofollow" />')
    expect(deploySource).toContain("writeFileSync(join(OUT, 'robots.txt'), 'User-agent: *\\nDisallow: /\\n')")
    expect(deploySource).toContain("writeFileSync(join(OUT, '404.html'), index)")
    expect(deploySource).toMatch(/for \(const file of pageFiles\(path\)\)[\s\S]*?writeFileSync\(to, index\)/)
    expect(deploySource).toMatch(/if \(total > MAX_SITE_BYTES\)/)
    // the page files are written before the site is measured, so they count toward the cap
    const writePages = deploySource.indexOf('writeFileSync(to, index)')
    expect(writePages).toBeGreaterThan(0)
    expect(writePages).toBeLessThan(deploySource.indexOf('walk(OUT)'))
    expect(deploySource.indexOf('walk(OUT)')).toBeLessThan(deploySource.indexOf('if (total > MAX_SITE_BYTES)'))
  })
})
