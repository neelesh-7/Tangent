/**
 * The lesson notes' labels keep their maths as written (learner-desktop and wording-sweep, Dec 4):
 *  - a rule's title is in sentence case, since capitals turned e into E and f(x + h) into F(X + H);
 *    only the fixed words ("Remember", "Worked example") stay in small capitals;
 *  - a worked example is read out once as "Worked example 2: …", never "Worked example: Example 2: …";
 *  - a title typed with a power ("y = e^(8x)") shows a real superscript.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import type { NotesBlock } from '../../content/types'
import { NotesDoc } from './NotesDoc'

const lessons = courses.flatMap((c) => c.units.flatMap((u) => u.lessons))
const bySlug = (slug: string) => {
  const lesson = lessons.find((l) => l.slug === slug)
  if (!lesson) throw new Error(`no lesson ${slug}`)
  return lesson
}
const render = (slug: string) => {
  const lesson = bySlug(slug)
  return renderToStaticMarkup(createElement(NotesDoc, { lessonId: lesson.id, doc: lesson.notesDoc ?? [] }))
}
const classes = (attrs: string) => (/class="([^"]*)"/.exec(attrs)?.[1] ?? '').split(/\s+/)
const strip = (markup: string) => markup.replace(/<[^>]+>/g, '')

describe('rule boxes in the lesson notes', () => {
  const html = render('the-number-e')
  /** Each rule box: its name and its title line's classes and text. */
  const rules = [...html.matchAll(/<div role="note" aria-label="([^"]*)"[^>]*><p class="([^"]*)">([\s\S]*?)<\/p>/g)]
    .filter((m) => m[1] !== 'Remember')
    .map((m) => ({ name: m[1], cls: m[2].split(/\s+/), text: strip(m[3]) }))

  it('found the rule boxes of lesson 3.1', () => {
    expect(rules.map((r) => r.text)).toEqual(expect.arrayContaining(['The derivative of eˣ', 'e to a power']))
  })

  it('show each rule’s title in sentence case, so its maths keeps its letters (e, not E)', () => {
    for (const r of rules) {
      expect(r.cls, r.text).not.toContain('uppercase')
      // still the small coloured label
      expect(r.cls, r.text).toEqual(expect.arrayContaining(['text-sm', 'text-brand-ink']))
    }
  })

  it('keep small capitals for the fixed word "Remember"', () => {
    const remember = /<div role="note" aria-label="Remember"[^>]*>[\s\S]*?<p class="([^"]*)">Remember<\/p>/.exec(html)
    expect(remember, 'a Remember box').not.toBeNull()
    expect(remember?.[1].split(/\s+/)).toContain('uppercase')
  })

  it('never uppercase a rule title anywhere in the course', () => {
    const withRules = lessons.filter((l) => (l.notesDoc ?? []).some((b: NotesBlock) => b.kind === 'rule'))
    expect(withRules.length).toBeGreaterThan(3)
    for (const lesson of withRules) {
      const markup = renderToStaticMarkup(createElement(NotesDoc, { lessonId: lesson.id, doc: lesson.notesDoc ?? [] }))
      const titles = [...markup.matchAll(/<div role="note" aria-label="([^"]*)"[^>]*><p ([^>]*)>/g)].filter((m) => m[1] !== 'Remember')
      expect(titles.length, lesson.slug).toBeGreaterThan(0)
      for (const m of titles) expect(classes(m[2]), `${lesson.slug}: ${m[1]}`).not.toContain('uppercase')
    }
  })
})

describe('worked examples in the lesson notes', () => {
  /** The spoken label of each worked example (its group's name), as one phrase. */
  const labels = (markup: string) =>
    [...markup.matchAll(/<div role="group" aria-labelledby="([^"]+)"/g)].map((m) => {
      const label = new RegExp(`<p id="${m[1]}"[^>]*>([\\s\\S]*?)</p>`).exec(markup)?.[1] ?? ''
      // what a screen reader hears: the sr-only words, never the aria-hidden ones
      return strip(label.replace(/<span aria-hidden="true">[^<]*<\/span>/g, ''))
    })

  it('read a titled example as "Worked example: two cars", without the word twice', () => {
    expect(labels(render('related-rates-cartesian'))).toContain('Worked example: two cars')
  })

  it('read a numbered example as "Worked example 2: …"', () => {
    expect(labels(render('implicit-differentiation'))).toContain('Worked example 2: 3√x + 2/y = 4, the tangent at (1, 2)')
  })

  it('never say "Example" twice in any example label of the course', () => {
    const all = lessons.flatMap((l) => labels(renderToStaticMarkup(createElement(NotesDoc, { lessonId: l.id, doc: l.notesDoc ?? [] }))))
    expect(all.length).toBeGreaterThan(20)
    expect(all.filter((l) => /example\W+example/i.test(l))).toEqual([])
    expect(all.every((l) => l.startsWith('Worked example'))).toBe(true)
  })

  it('show the visible eyebrow as "Worked example" over the title', () => {
    const html = render('related-rates-cartesian')
    expect(html).toContain('<span aria-hidden="true">Worked example</span><span class="sr-only normal-case">Worked example: two cars</span>')
    expect(html).toMatch(/<p class="mt-1 [^"]*">Example: two cars<\/p>/)
  })

  /** Each example's label: its classes and its markup. */
  const names = (markup: string) =>
    [...markup.matchAll(/<div role="group" aria-labelledby="([^"]+)"/g)].map((m) => new RegExp(`<p id="${m[1]}" class="([^"]*)">([\\s\\S]*?)</p>`).exec(markup))
  /** The label is in small capitals, but the words that name the group are not. */
  const expectOwnCase = (m: RegExpExecArray | null, where: string) => {
    expect(m, where).not.toBeNull()
    expect(m?.[1].split(/\s+/), where).toContain('uppercase')
    expect(m?.[2], where).toMatch(/^<span aria-hidden="true">Worked example<\/span><span class="[^"]*">Worked example[^<]*<\/span>$/)
    const spoken = /<span class="([^"]*)">Worked example[^<]*<\/span>$/.exec(m?.[2] ?? '')
    expect(spoken?.[1].split(/\s+/), `${where}: ${m?.[2]}`).toEqual(expect.arrayContaining(['sr-only', 'normal-case']))
  }

  it('give the group its name in its own case: the eyebrow is in capitals, and Chrome passed them on ("WORKED EXAMPLE 2: 3√X …")', () => {
    for (const slug of ['related-rates-cartesian', 'implicit-differentiation', 'related-rates-similar-triangles']) {
      const found = names(render(slug))
      expect(found.length, slug).toBeGreaterThan(0)
      for (const m of found) expectOwnCase(m, slug)
    }
  })

  it('name an untitled example "Worked example" in its own case too, not in the eyebrow’s capitals', () => {
    // an example titled like its section has no title of its own (exampleTitle), so its name is the fixed words
    const doc: NotesBlock[] = [
      { id: 'u-s', kind: 'section', title: 'Two cars' },
      { id: 'u-e', kind: 'example', title: 'Two cars', prompt: 'Find $x$.', steps: [{ math: 'x = 1', why: 'Solve.' }], answer: '$x = 1$' },
    ]
    const html = renderToStaticMarkup(createElement(NotesDoc, { lessonId: bySlug('related-rates-cartesian').id, doc }))
    expect(labels(html)).toEqual(['Worked example'])
    const found = names(html)
    expect(found).toHaveLength(1)
    expectOwnCase(found[0] ?? null, 'untitled')
  })
})

describe('typed powers in the notes’ headings', () => {
  it('raise e^(8x) as a superscript in the section heading, with no caret left', () => {
    const html = render('the-number-e')
    const heading = [...html.matchAll(/<h3 [^>]*>([\s\S]*?)<\/h3>/g)].map((m) => m[1]).find((h) => h.startsWith('Example 1:'))
    expect(heading).toBeDefined()
    expect(heading).toContain('<sup>8x</sup>')
    expect(heading).not.toContain('^')
  })
})
