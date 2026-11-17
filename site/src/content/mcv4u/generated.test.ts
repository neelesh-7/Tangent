import { describe, expect, it } from 'vitest'
import type { Lesson, Unit } from '../types'
import { publishedCourse } from '../index'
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

  it('are the only lessons that stream from the media host, with the replaced videos', () => {
    const generatedIds = new Set(generatedLessons.map((g) => g.id))
    const replacedIds = new Set(videoOverrides.map((o) => o.lessonId))
    for (const { lesson } of lessons) {
      if (generatedIds.has(lesson.id) || replacedIds.has(lesson.id)) continue
      expect(lesson.video?.src ?? '', lesson.id).not.toMatch(/^https:\/\/media\./)
    }
  })
})
