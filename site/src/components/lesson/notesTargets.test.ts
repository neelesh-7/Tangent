/**
 * The lesson page's written notes and Key ideas (NotesDoc.tsx, KeyIdeas.tsx), rendered to static
 * markup: every control is a target at least 44 px tall (a quick check's whole choice row is its
 * radio's target, every button is min-h-11 for a mouse too), and the Key ideas title is a section
 * title in the medium size like every other one.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import type { NotesBlock } from '../../content/types'
import { KeyIdeas } from './KeyIdeas'
import { NotesDoc } from './NotesDoc'

const lessons = courses.flatMap((c) => c.units.flatMap((u) => u.lessons))
/** A lesson whose notes have every kind of control: a quick check, a worked example and a pause-and-think box. */
const lesson = lessons.find((l) => {
  const kinds = new Set((l.notesDoc ?? []).map((b: NotesBlock) => b.kind))
  return kinds.has('check') && kinds.has('example') && kinds.has('ponder')
})

/** NotesDoc's own source text (vitest returns it raw). */
const NotesDocSource = (import.meta.glob<string>('./NotesDoc.tsx', { query: '?raw', import: 'default', eager: true })['./NotesDoc.tsx'] ?? '') as string

const classesOf = (tag: string) => (tag.match(/\bclass="([^"]*)"/)?.[1] ?? '').split(/\s+/).filter(Boolean)

describe('the lesson notes’ controls', () => {
  it('found a lesson with a quick check, a worked example and a pause-and-think box', () => {
    expect(lesson).toBeDefined()
  })

  const html = lesson ? renderToStaticMarkup(createElement(NotesDoc, { lessonId: lesson.id, doc: lesson.notesDoc ?? [] })) : ''

  it('a quick check’s radio covers its whole choice row (48 px or more), see-through over the drawn dot', () => {
    const rows = [...html.matchAll(/<label class="([^"]*)">(<input type="radio"[^>]*>)(<span aria-hidden="true" class="([^"]*)">)/g)]
    expect(rows.length).toBeGreaterThanOrEqual(2)
    for (const [, label, input, , dot] of rows) {
      expect(label.split(' ')).toEqual(expect.arrayContaining(['relative', 'min-h-12']))
      expect(classesOf(input)).toEqual(expect.arrayContaining(['absolute', 'inset-0', 'size-full', 'opacity-0']))
      // nothing in the row keeps the radio at its own 16 px size
      expect(classesOf(input)).not.toContain('size-4')
      expect(dot.split(' ')).toContain('rounded-full')
    }
    // no radio anywhere in the notes is left outside such a row
    expect(html.match(/<input type="radio"/g)?.length).toBe(rows.length)
  })

  it('a picked choice draws its ring and dot in the checked-radio colours, brand-600 and brand-400 in dark mode', () => {
    // (nothing is picked on a first render, so this reads the source: the same pair as formControls.test.ts)
    expect(NotesDocSource).toMatch(/isPicked \? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400' : 'border-field'/)
    // the dot is an SVG in the text colour, so it still shows with forced colours (a background would not)
    expect(NotesDocSource).toMatch(/<circle cx="4" cy="4" r="4" fill="currentColor" \/>/)
  })

  it('every button in the notes is at least 44 px tall for a mouse as well as a touch screen', () => {
    const buttons = [...html.matchAll(/<button\b[^>]*>/g)].map((m) => classesOf(m[0]))
    // Show first step, Show all, Just the answer (each example), Check (each quick check), Reveal (each box)
    expect(buttons.length).toBeGreaterThanOrEqual(3)
    for (const cls of buttons) expect(cls.some((c) => c === 'min-h-11' || c === 'h-11' || c === 'size-11' || c === 'min-h-12'), cls.join(' ')).toBe(true)
  })
})

describe('Key ideas', () => {
  it('titles itself in the medium size, like every other section title, and no other size', () => {
    const html = renderToStaticMarkup(createElement(KeyIdeas, { notes: 'The slope of the tangent is the limit of the slopes of secants.' }))
    const h2 = /<h2\b[^>]*>/.exec(html)?.[0] ?? ''
    const sizes = classesOf(h2).filter((c) => /^(?:[^:]+:)*text-(?:huge|large|medium|label|body|xs|sm|base|lg|\d?xl|\[[\d.]+(?:rem|px|em)\])$/.test(c))
    expect(sizes).toEqual(['text-medium'])
  })
})
