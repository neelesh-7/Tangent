/**
 * The home page ring's files for every published lesson (lessonMedia.ts): each poster, cover and
 * teaser it names is a file the site serves, and every lesson whose video the site serves has a
 * WebP cover and a teaser that scripts/make-teasers.mjs made from its current chapters and
 * teaserT (media/teasers/teasers.json). A lesson published or replaced from the admin dashboard
 * shows its poster and has no teaser yet, so these tests never stop the worker's checks.
 * After changing a lesson's chapters or teaserT: node scripts/make-teasers.mjs (from site/).
 */
import { describe, expect, it } from 'vitest'
import { allLessons } from '.'
import { lessonMedia, teaserStart } from './lessonMedia'

interface Manifest {
  teasers: Record<string, { t: number; bytes: number; settings: number; source: { name: string } }>
  covers: Record<string, { bytes: number; settings: number; source: { name: string } }>
  atlas: { bytes: number; covers: number } | null
}

interface Atlas {
  image: string
  width: number
  height: number
  cellWidth: number
  cellHeight: number
  cells: { stem: string; x: number; y: number }[]
}

/** The files the site serves under /media (only their names are listed, nothing is loaded). */
const url = (p: string) => p.replace('../../media/', '/media/')
const posters = new Set(Object.keys(import.meta.glob('../../media/posters/*')).map(url))
const covers = new Set(Object.keys(import.meta.glob('../../media/covers/*.webp')).map(url))
const teasers = new Set(Object.keys(import.meta.glob('../../media/teasers/*.mp4')).map(url))
const manifest: Manifest | undefined = Object.values(
  import.meta.glob<Manifest>('../../media/teasers/teasers.json', { eager: true, import: 'default' }),
)[0]
const atlas: Atlas | undefined = Object.values(import.meta.glob<Atlas>('../../media/covers/atlas.json', { eager: true, import: 'default' }))[0]

const lessons = allLessons().map(({ lesson }) => lesson)
const withTeaser = lessons.filter((l) => lessonMedia(l).teaser !== null)

describe('lesson teasers and covers', () => {
  it('names a poster, cover and teaser for every published lesson that the site has', () => {
    for (const lesson of lessons) {
      const media = lessonMedia(lesson)
      expect(posters.has(media.poster), `${lesson.id}: ${media.poster}`).toBe(true)
      expect(covers.has(media.cover) || media.cover === media.poster, `${lesson.id}: ${media.cover}`).toBe(true)
      if (media.teaser !== null) expect(teasers.has(media.teaser), `${lesson.id}: ${media.teaser}`).toBe(true)
    }
  })

  it('gives every lesson whose video the site serves a WebP cover and a teaser', () => {
    const served = lessons.filter((l) => l.video?.src.startsWith('/media/') && l.video.youtubeId === undefined)
    expect(served.length).toBeGreaterThan(0)
    for (const lesson of served) {
      const media = lessonMedia(lesson)
      expect(media.cover, lesson.id).toBe(`/media/covers/${media.stem}.webp`)
      expect(media.teaser, lesson.id).toBe(`/media/teasers/${media.stem}.mp4`)
    }
    expect(withTeaser.map((l) => l.id)).toEqual(served.map((l) => l.id))
  })

  it('made each teaser where its lesson says it starts now (else run node scripts/make-teasers.mjs)', () => {
    expect(manifest).toBeDefined()
    for (const lesson of withTeaser) {
      const { stem } = lessonMedia(lesson)
      const video = lesson.video
      if (!video) throw new Error(`${lesson.id} has a video`)
      expect(manifest?.teasers[stem]?.t, `${lesson.id}: the teaser ${stem}.mp4`).toBe(teaserStart(video))
      expect(manifest?.teasers[stem]?.source.name, lesson.id).toBe(video.srcSd?.split('/').pop())
      expect(manifest?.covers[stem]?.source.name, lesson.id).toBe(video.poster?.split('/').pop())
    }
  })

  it('keeps every teaser and cover small (the site is near the 1 GB Pages cap)', () => {
    let total = 0
    for (const lesson of withTeaser) {
      const { stem } = lessonMedia(lesson)
      const teaser = manifest?.teasers[stem]?.bytes ?? 0
      const cover = manifest?.covers[stem]?.bytes ?? 0
      expect(teaser, `${stem}.mp4`).toBeGreaterThan(0)
      expect(teaser, `${stem}.mp4`).toBeLessThanOrEqual(250_000)
      expect(cover, `${stem}.webp`).toBeGreaterThan(0)
      expect(cover, `${stem}.webp`).toBeLessThanOrEqual(50_000)
      total += teaser + cover
    }
    total += manifest?.atlas?.bytes ?? 0
    expect(total).toBeLessThanOrEqual(8_000_000)
  })

  it('has a cell in the cover atlas for every WebP cover, on the grid and inside the image', () => {
    expect(atlas).toBeDefined()
    if (!atlas) return
    expect(atlas.image).toBe('/media/covers/atlas.webp')
    expect(covers.has(atlas.image)).toBe(true)
    expect(atlas.width).toBeLessThanOrEqual(4096)
    expect(atlas.height).toBeLessThanOrEqual(4096)
    const cells = new Map(atlas.cells.map((c) => [c.stem, c]))
    expect(cells.size).toBe(atlas.cells.length)
    const spots = new Set(atlas.cells.map((c) => `${c.x},${c.y}`))
    expect(spots.size).toBe(atlas.cells.length)
    for (const c of atlas.cells) {
      expect(c.x % atlas.cellWidth, c.stem).toBe(0)
      expect(c.y % atlas.cellHeight, c.stem).toBe(0)
      expect(c.x + atlas.cellWidth, c.stem).toBeLessThanOrEqual(atlas.width)
      expect(c.y + atlas.cellHeight, c.stem).toBeLessThanOrEqual(atlas.height)
    }
    for (const lesson of withTeaser) {
      const { stem } = lessonMedia(lesson)
      expect(cells.has(stem), `${lesson.id}: ${stem}`).toBe(true)
    }
  })
})
