/**
 * The Jobs page rendered to static markup (the tests run without a DOM), from made-up jobs. Both
 * layouts are in the markup and CSS shows one: the phone list (below sm) and the table (from sm up).
 * Each must show every job's link, status and time, and the phone list nothing that is wider than
 * a phone.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

/** The phone list's items and the table's rows, cut from the markup. */
function layouts(html: string) {
  const start = html.indexOf('<ul class="sm:hidden">')
  const end = html.indexOf('</ul>', start)
  const table = html.indexOf('<div class="-mx-1 hidden overflow-x-auto px-1 sm:block"><table')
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
    // the list is display:none from sm up and the table below it, so neither reaches a screen reader twice
    expect(html).toContain('<ul class="sm:hidden">')
    expect(html).toContain('class="-mx-1 hidden overflow-x-auto px-1 sm:block"')
    expect(html).not.toMatch(/\sid="/)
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
