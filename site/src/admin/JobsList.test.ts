/**
 * The Jobs page rendered to static markup (the tests run without a DOM), from made-up jobs. Both
 * layouts are in the markup and CSS shows one, by the panel's width: the stacked list (below 40rem)
 * and the table (from 40rem up). Each must show every job's link, status and time, and the list
 * nothing that is wider than a phone.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SMALL_TARGET } from '../components/ui/buttonClasses'
import { makeJob, replacing } from './home/fixtures'
import { absoluteTime } from './jobs'
import { JobsList, type JobsListProps } from './JobsList'

const NOW = Date.UTC(2026, 10, 25, 15, 0)
const MIN = 60_000
const LONG_TITLE = 'A'.repeat(90)

const render = (patch: Partial<JobsListProps> = {}): string =>
  renderToStaticMarkup(createElement(JobsList, { jobs: null, error: null, checkedAt: null, onRefresh: () => {}, ...patch }))

const count = (s: string, part: string) => s.split(part).length - 1
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

const LIST = '<ul class="@min-[40rem]:hidden">'
const TABLE_BOX = 'class="-mx-1 hidden overflow-x-auto px-1 @min-[40rem]:block"'

/** The phone list's items and the table's rows, cut from the markup. */
function layouts(html: string) {
  const start = html.indexOf(LIST)
  const end = html.indexOf('</ul>', start)
  const table = html.indexOf(`<div ${TABLE_BOX}><table`)
  if (start < 0 || end < 0 || table < 0) throw new Error('both layouts should be in the markup')
  return {
    items: html.slice(start, end).split('<li ').slice(1),
    rows: html.slice(html.indexOf('<tbody>', table)).split('<tr ').slice(1),
  }
}

const jobs = [
  makeJob('a1', { unitId: 'u1', slug: 'the-chain-rule', title: 'The Chain Rule', status: 'ready_for_review', step: 'review', updatedAt: NOW - 3 * MIN }),
  makeJob('b2', {
    unitId: 'u1',
    slug: 'b'.repeat(70),
    title: LONG_TITLE,
    status: 'processing',
    step: 'transcribe_and_align_every_chunk',
    heartbeatAt: NOW - 25 * MIN,
    updatedAt: NOW - 25 * MIN,
  }),
  makeJob('c3', { unitId: 'u2', slug: 'power-rule', title: 'The Power Rule', status: 'published', replaces: replacing('u2.power-rule'), updatedAt: NOW - 2 * 60 * MIN }),
]

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the Jobs page', () => {
  it('shows every job on a phone as a stacked item: link, badges, id, status, step and time', () => {
    const html = render({ jobs })
    const { items } = layouts(html)
    expect(items).toHaveLength(3)

    // newest first, as given, one link per job, to that job's page
    items.forEach((item, i) => {
      expect(count(item, '<a ')).toBe(1)
      expect(item).toContain(`href="#/jobs/${jobs[i].id}"`)
    })

    const [chain, long, power] = items.map(text)
    expect(chain).toContain('The Chain Rule')
    expect(chain).toContain('u1.the-chain-rule')
    expect(chain).toContain('Ready for review')
    expect(chain).toContain('Updated 3 min ago')
    expect(chain).toContain('Step: review')
    expect(chain).not.toContain('Replacement')
    expect(chain).not.toContain('no heartbeat')
    expect(items[0]).toContain(`title="${absoluteTime(NOW - 3 * MIN)}"`)

    expect(long).toContain('Processing')
    expect(long).toContain('Step: transcribe_and_align_every_chunk')
    expect(long).toContain('no heartbeat for 25 min')

    expect(power).toContain('The Power Rule')
    expect(power).toContain('Replacement')
    expect(power).toContain('u2.power-rule')
    expect(power).toContain('Published')
    expect(power).toContain('Updated 2 h ago')
    // no step: no empty line for it
    expect(power).not.toContain('Step')
  })

  it('lets long titles and ids break on a phone, with nothing set wider than the column', () => {
    const { items } = layouts(render({ jobs }))
    const long = items[1]
    expect(long).toMatch(new RegExp(`<a [^>]*class="[^"]*\\[overflow-wrap:anywhere\\][^"]*">${LONG_TITLE}</a>`))
    expect(long).toMatch(new RegExp(`<div class="[^"]*\\[overflow-wrap:anywhere\\][^"]*">u1\\.${'b'.repeat(70)}</div>`))
    for (const item of items) {
      // no fixed minimum width and no negative margin pushing past the panel's padding
      expect(item).not.toMatch(/min-w-\[/)
      expect(item).not.toContain('-mx-')
    }
  })

  it('keeps the table from sm up, the same jobs in the same order', () => {
    const html = render({ jobs })
    const { rows } = layouts(html)
    expect(rows).toHaveLength(3)
    expect(html).toContain('min-w-[40rem]')
    for (const h of ['Lesson', 'Status', 'Step', 'Updated']) expect(html).toMatch(new RegExp(`<th scope="col"[^>]*>${h}</th>`))
    rows.forEach((row, i) => {
      expect(count(row, '<a ')).toBe(1)
      expect(row).toContain(`href="#/jobs/${jobs[i].id}"`)
    })
    expect(text(rows[0])).toContain('Ready for review')
    expect(text(rows[1])).toContain('no heartbeat for 25 min')
    expect(text(rows[2])).toContain('Replacement')
    expect(rows[2]).toContain(`title="${absoluteTime(NOW - 2 * 60 * MIN)}"`)
  })

  it('marks a replacement with a white outline tag, not a grey-filled one, in both layouts', () => {
    const { items, rows } = layouts(render({ jobs }))
    for (const part of [items[2], rows[2]]) {
      const tag = (/<span class="([^"]*)">Replacement<\/span>/.exec(part)?.[1] ?? '').split(' ')
      expect(tag).toEqual(expect.arrayContaining(['rounded-full', 'border-field', 'bg-transparent', 'text-ink']))
    }
  })

  it('gives every job link, in the list and in the table, a 44 by 44 px target', () => {
    const { items, rows } = layouts(render({ jobs }))
    for (const part of [...items, ...rows]) {
      const link = /<a [^>]*class="([^"]*)"/.exec(part)?.[1].split(' ') ?? []
      for (const c of ['inline-flex', 'min-h-11', 'min-w-11', 'items-center']) expect(link, part).toContain(c)
    }
  })

  it('lines the status, step and time up with the title’s text, not with the top of its 44 px target', () => {
    // the link centres its text in 44 px, so cells aligned to the top sat about 10 px above the title:
    // every cell sits on the first line's baseline instead (the badge's and the title's text included)
    const { rows } = layouts(render({ jobs }))
    for (const row of rows) {
      const cells = [...row.matchAll(/<td [^>]*class="([^"]*)"/g)].map((m) => m[1].split(' '))
      expect(cells).toHaveLength(4)
      for (const cls of cells) {
        expect(cls, row).toContain('align-baseline')
        expect(cls, row).not.toContain('align-top')
      }
    }
  })

  it('keeps room in the table’s scroll box for the focus outline of a link at its left edge', () => {
    // the outline is 2 px wide and 2 px out (index.css); the first column has no left padding from sm
    const html = render({ jobs })
    const box = /<div class="([^"]*)"><table/.exec(html)?.[1].split(' ') ?? []
    expect(box).toContain('overflow-x-auto')
    expect(box).toEqual(expect.arrayContaining(['-mx-1', 'px-1']))
  })

  it('renders each job twice (one layout displayed at a time) and no element id at all', () => {
    const html = render({ jobs })
    for (const job of jobs) expect(count(html, `href="#/jobs/${job.id}"`)).toBe(2)
    // the list is display:none from 40rem up and the table below it, so neither reaches a screen reader twice
    expect(html).toContain(LIST)
    expect(html).toContain(TABLE_BOX)
    expect(html).not.toMatch(/\sid="/)
  })

  it('picks the list or the table by the panel’s width, the table only where all of it fits', () => {
    // from md up the open sidebar takes 16rem: a 768 px tablet left the table a 26rem box, with Step
    // and Updated scrolled out of view and nothing to say so. The switch was the screen's sm.
    const html = render({ jobs })
    expect(html).toContain(`<div class="@container">${LIST}`)
    const list = /<ul class="([^"]*)">/.exec(html)?.[1].split(' ') ?? []
    const box = /<div class="([^"]*)"><table/.exec(html)?.[1].split(' ') ?? []
    expect(list).toEqual(['@min-[40rem]:hidden'])
    expect(box).toEqual(expect.arrayContaining(['hidden', '@min-[40rem]:block']))
    for (const cls of [...list, ...box]) expect(cls, 'decided by the panel, not the screen').not.toMatch(/^(sm|md|lg):(hidden|block)$/)
    // the table's own minimum width is the switch's, so it never needs to scroll in its box
    expect(/<table class="([^"]*)"/.exec(html)?.[1].split(' ')).toContain('min-w-[40rem]')
  })

  it('lines the Replacement tag up with the title’s text in both layouts, not with the middle of its 44 px target', () => {
    // centred on the 44 px link, the tag's text sat about 3 px above the title's
    const { items, rows } = layouts(render({ jobs }))
    for (const part of [items[2], rows[2]]) {
      const holder = /<div class="([^"]*)"><a /.exec(part)?.[1].split(' ') ?? []
      expect(holder, part).toEqual(expect.arrayContaining(['flex', 'flex-wrap', 'items-baseline']))
      expect(holder, part).not.toContain('items-center')
      expect(part).toMatch(/<\/a><span class="[^"]*">Replacement<\/span><\/div>/)
    }
  })

  it('keeps an older job’s date and time to two lines in the table, each whole', () => {
    // the 90 px Updated column wrapped "Dec 4, 2026, 11:01 p.m." to three lines, below the job's id
    // (every row with a date grew about 12 px); local time, so the words are the same in any zone
    const updatedAt = new Date(2026, 9, 4, 23, 1).getTime()
    const old = makeJob('d4', { unitId: 'u1', slug: 'limits', title: 'Limits', status: 'published', updatedAt })
    const { items, rows } = layouts(render({ jobs: [old, jobs[0]] }))
    const cells = (row: string) => [...row.matchAll(/<td [^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1])
    expect(cells(rows[0])[3]).toBe('<span class="whitespace-nowrap">Oct 4, 2026,</span> <span class="whitespace-nowrap">11:01 p.m.</span>')
    expect(rows[0]).toContain(`title="${absoluteTime(updatedAt)}"`)
    // a time in the last day stays one piece
    expect(cells(rows[1])[3]).toBe('<span class="whitespace-nowrap">3 min ago</span>')
    // the whole cell is never held on one line (that made the table wider than its box at 1024)
    for (const row of rows) expect(/<td class="([^"]*)" title=/.exec(row)?.[1]).not.toContain('whitespace-nowrap')
    // the list has room: its time stays one run of words
    expect(text(items[0])).toContain(`Updated ${absoluteTime(updatedAt)}`)
  })

  it('gives Refresh and New lesson a 44 px target: drawn 36 px tall for a mouse, 44 px on a touch screen', () => {
    const html = render({ jobs, checkedAt: NOW - MIN })
    const hit = SMALL_TARGET.split(' ')
    for (const name of ['Refresh', 'New lesson']) {
      const cls = new RegExp(`<(?:button|a) [^>]*class="([^"]*)"[^>]*>${name}</(?:button|a)>`).exec(html)?.[1].replace(/&#x27;/g, "'").split(' ') ?? []
      expect(cls, name).toEqual(expect.arrayContaining(['relative', 'min-h-9', 'pointer-coarse:min-h-11', 'pointer-coarse:min-w-11', ...hit]))
    }
  })

  it('shows neither layout while loading, with no jobs, or when the first call fails', () => {
    for (const patch of [{}, { jobs: [] }, { error: 'Not found.' }] satisfies Partial<JobsListProps>[]) {
      const html = render(patch)
      expect(html).not.toContain('<ul')
      expect(html).not.toContain('<table')
    }
    expect(text(render())).toContain('Loading jobs')
    expect(text(render({ jobs: [] }))).toContain('No jobs yet.')
    expect(render({ error: 'Not found.' })).toContain('role="alert"')
  })

  it('uses no em dash in what it shows', () => {
    expect(render({ jobs, checkedAt: NOW - MIN })).not.toContain('—')
  })
})
