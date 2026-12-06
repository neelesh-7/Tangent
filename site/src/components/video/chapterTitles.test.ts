/**
 * The video's chapter titles type their powers in plain text ("Example 1: y = e^(8x)"). Wherever the
 * player draws a title (the chapter list, the readout beside the time, the seek bar's preview) the
 * powers show raised, as in the notes (CaretText), never as a caret; where a title is only read out
 * (the seek bar's value) it is said in words, "e to the power 8x".
 * (Static markup and source: the tests run without a DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { theNumberE } from '../../content/mcv4u/lessons/the-number-e'
import { ChapterList } from './ChapterList'
import { TimeReadout } from './Html5Player'
import { SeekBar } from './SeekBar'
import seekSrc from './SeekBar.tsx?raw'

const chapters = theNumberE.video!.chapters
const titled = (start: string) => {
  const chapter = chapters.find((c) => c.title.startsWith(start))
  expect(chapter, start).toBeDefined()
  return chapter!
}
/** what shows on screen: the markup without its screen-reader-only words and its tags */
const shown = (html: string) => html.replace(/<span class="sr-only">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '')
/** what a screen reader reads: the markup without its tags */
const read = (html: string) => html.replace(/<[^>]+>/g, '')

describe('the chapter titles of The number e', () => {
  it('type their powers with a caret (what these tests are about)', () => {
    expect(titled('Example 1').title).toBe('Example 1: y = e^(8x)')
    expect(titled('Example 3').title).toBe('Example 3: y = e^(3x² + 7x)')
    expect(chapters.filter((c) => c.title.includes('^')).length).toBeGreaterThanOrEqual(5)
  })
})

describe('the chapter list', () => {
  const html = renderToStaticMarkup(createElement(ChapterList, { chapters, currentIndex: 2, onSelect: () => {} }))

  it('shows every power raised, no caret', () => {
    expect(html).not.toContain('^')
    expect(html).toContain('e<span class="sr-only"> to the power </span><sup>8x</sup>')
    expect(shown(html)).toContain('Example 1: y = e8x')
    expect(shown(html)).toContain('Example 3: y = e3x² + 7x')
  })

  it('names each chapter button with the power in words', () => {
    expect(read(html)).toContain('Jump to Example 1: y = e to the power 8x')
    expect(read(html)).toContain('Jump to Example 5: y = xe to the power 2x, find y″')
  })
})

describe('the chapter beside the time', () => {
  it('shows the playing chapter’s power raised, no caret', () => {
    const html = renderToStaticMarkup(createElement(TimeReadout, { video: null, duration: 369, chapters: [{ t: 0, title: titled('Example 3').title }] }))
    expect(html).not.toContain('^')
    expect(html).toContain('<sup>')
    expect(shown(html)).toContain('Example 3: y = e3x² + 7x')
    expect(read(html)).toContain('Example 3: y = e to the power 3x² + 7x')
  })
})

describe('the seek bar', () => {
  const html = renderToStaticMarkup(
    createElement(SeekBar, { video: null, duration: 369, chapters: [{ t: 0, title: titled('Example 4').title }], onSeek: () => {} }),
  )

  it('reads the chapter out with the power in words', () => {
    expect(titled('Example 4').title).toBe('Example 4: y = x²e^(−x)')
    expect(html).toContain('chapter: Example 4: y = x²e to the power −x"')
    expect(html).not.toContain('^')
  })

  it('shows the chapter in its preview with the power raised', () => {
    // the preview shows only while the pointer is over the bar, so it is read from the source
    expect(seekSrc).toContain('<CaretText text={hoverChapter.title} />')
    expect(seekSrc).not.toMatch(/>\{hoverChapter\.title\}</)
    expect(seekSrc).toContain('chapter: ${caretToSpeech(current.title)}')
  })
})
