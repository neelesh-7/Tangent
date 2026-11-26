/**
 * The row primitives (Rows.tsx), rendered to static markup (the tests run without a DOM), and the
 * pure open/closed rule behind a row's panel (rowDisclosure.ts).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { CLOSED, disclosure, isOpen, type DisclosureEvent, type DisclosureState } from './rowDisclosure'
import { Row, RowList, type RowProps } from './Rows'

function render(...rows: RowProps[]): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(RowList, null, ...rows.map((props, i) => createElement(Row, { key: i, ...props })))))
}

/** The attributes of the first element matching a tag (and an optional attribute test). */
function attrs(html: string, tag: string, has = ''): Record<string, string> {
  const m = new RegExp(`<${tag}\\b([^>]*${has}[^>]*)>`).exec(html)
  if (!m) return {}
  return Object.fromEntries([...m[1].matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] ?? '']))
}

describe('RowList and Row markup', () => {
  it('lists rows between 1 px lines: a line above the list, one under each row', () => {
    const html = render({ label: 'Unit 1', title: 'Derivatives' }, { label: 'Unit 2', title: 'Applications' })
    expect(html).toMatch(/^<ol class="border-t border-line">/)
    expect(html.match(/<li class="border-b border-line"/g)).toHaveLength(2)
  })

  it('puts the label, the title and the facts in the row grid, and links the title', () => {
    const html = render({ label: 'Unit 1', title: 'Derivatives', to: '/course/c/u1', meta: '5 lessons · 44 min' })
    expect(html).toContain('grid-row-cols')
    expect(html).toMatch(/<div class="[^"]*text-label[^"]*">Unit 1<\/div>/)
    expect(html).toMatch(/<h3 class="[^"]*text-medium[^"]*"><a [^>]*href="\/course\/c\/u1"[^>]*>Derivatives<\/a><\/h3>/)
    expect(html).toContain('5 lessons · 44 min')
    // a linked row without a panel ends in a decorative arrow, not a second control
    expect(html).not.toContain('<button')
    expect(html).toMatch(/<span aria-hidden="true"[^>]*><svg[^>]*>/)
  })

  it('stretches the link over the whole row only when asked', () => {
    expect(render({ title: 'Unit 1 test', to: '/test/u1', stretch: true })).toContain('after:absolute after:inset-0')
    expect(render({ title: 'Unit 1 test', to: '/test/u1' })).not.toContain('after:absolute')
  })

  it('gives an unstretched title link a 44 px tap target on touch screens, with no change to the layout', () => {
    const link = attrs(render({ title: 'Derivatives', to: '/course/c/u1' }), 'a').class.split(' ')
    // one 25 px line of text-medium + 2 × 10 px; the negative margin takes the padding back out
    expect(link).toEqual(expect.arrayContaining(['pointer-coarse:inline-block', 'pointer-coarse:py-2.5', 'pointer-coarse:-my-2.5']))
    // a stretched link's target is already the whole row
    expect(render({ title: 'Unit 1 test', to: '/test/u1', stretch: true })).not.toContain('pointer-coarse:py-2.5')
  })

  it('keeps the hover underline inside a huge title’s 0.9 line, clear of the facts under it', () => {
    const offset = /underline-offset-\[([\d.]+)em\]/.exec(attrs(render({ title: 'Derivatives', to: '/course/c/u1' }), 'a').class)
    expect(offset).not.toBeNull()
    expect(Number(offset?.[1])).toBeLessThanOrEqual(0.08)
  })

  it('leaves a row without `to` unlinked', () => {
    const html = render({ titleAs: 'p', title: 'Coming soon: Vectors' })
    expect(html).toContain('Coming soon: Vectors')
    expect(html).not.toContain('<a ')
  })

  it('gives a row with a panel a disclosure button that names and controls the panel, closed at first', () => {
    const html = render({ label: 'Unit 1', title: 'Derivatives', to: '/u1', panel: createElement('li', null, 'The Power Rule'), panelAs: 'ol', panelLabel: 'Lessons in Unit 1' })
    const button = attrs(html, 'button')
    expect(button['aria-expanded']).toBe('false')
    expect(button['aria-label']).toBe('Lessons in Unit 1')
    expect(button.type).toBe('button')
    const panel = attrs(html, 'ol', `id="${button['aria-controls']}"`)
    expect(button['aria-controls']).toBeTruthy()
    expect(panel.id).toBe(button['aria-controls'])
    // closed: still in the markup (links reachable once opened), hidden until then
    expect('hidden' in panel).toBe(true)
    expect(html).toContain('<li>The Power Rule</li>')
  })

  it('opens the panel at first with defaultOpen', () => {
    const html = render({ title: 'Derivatives', panel: createElement('p', null, 'Lessons'), panelLabel: 'Lessons', defaultOpen: true })
    const button = attrs(html, 'button')
    expect(button['aria-expanded']).toBe('true')
    expect('hidden' in attrs(html, 'div', `id="${button['aria-controls']}"`)).toBe(false)
  })

  it('gives every panel its own id', () => {
    const html = render({ title: 'A', panel: 'a', panelLabel: 'A' }, { title: 'B', panel: 'b', panelLabel: 'B' })
    const ids = [...html.matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1])
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
    for (const id of ids) expect(html).toContain(`id="${id}"`)
  })
})

describe('when a row is open', () => {
  const run = (...events: DisclosureEvent[]): DisclosureState => events.reduce(disclosure, CLOSED)

  it('starts closed', () => {
    expect(isOpen(CLOSED)).toBe(false)
  })

  it('opens while a fine pointer rests on it or keyboard focus is inside, and closes when both leave', () => {
    expect(isOpen(run('hover'))).toBe(true)
    expect(isOpen(run('hover', 'unhover'))).toBe(false)
    expect(isOpen(run('focus'))).toBe(true)
    expect(isOpen(run('focus', 'blur'))).toBe(false)
    expect(isOpen(run('hover', 'focus', 'unhover'))).toBe(true)
    expect(isOpen(run('hover', 'focus', 'unhover', 'blur'))).toBe(false)
  })

  it('toggles with its button (touch and keyboard), and stays open after a pin until toggled again', () => {
    expect(isOpen(run('toggle'))).toBe(true)
    expect(isOpen(run('toggle', 'toggle'))).toBe(false)
    // keyboard: focus opened it, so the button closes it; pressed again it pins it open past the blur
    expect(isOpen(run('focus', 'toggle'))).toBe(false)
    expect(isOpen(run('focus', 'toggle', 'toggle', 'blur'))).toBe(true)
    expect(isOpen(run('focus', 'toggle', 'toggle', 'blur', 'toggle'))).toBe(false)
  })

  it('closes on the button while hover or focus would keep it open, until they leave the row', () => {
    const shut = run('hover', 'toggle')
    expect(isOpen(shut)).toBe(false)
    expect(isOpen(disclosure(shut, 'hover'))).toBe(false)
    expect(isOpen(run('hover', 'toggle', 'unhover', 'hover'))).toBe(true)
  })

  it('closes on Escape, stays closed while focus is still inside, and opens again on the next visit', () => {
    expect(isOpen(run('focus', 'escape'))).toBe(false)
    expect(isOpen(run('focus', 'escape', 'focus'))).toBe(false)
    expect(isOpen(run('focus', 'escape', 'blur', 'focus'))).toBe(true)
    expect(isOpen(run('toggle', 'escape'))).toBe(false)
    expect(isOpen(run('focus', 'escape', 'toggle'))).toBe(true)
    // Escape on a closed row changes nothing
    expect(run('escape')).toEqual(CLOSED)
  })
})
