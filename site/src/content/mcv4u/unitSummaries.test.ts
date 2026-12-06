/**
 * A unit's summary (under the title on its page, and on page 1 of every print package of the unit)
 * describes only what its recorded lessons teach: only published content is ever named to a student.
 * Browser check, Dec 4: Unit 1 named differentiability and limit laws, and Unit 2 velocity and
 * acceleration, all lessons not recorded yet.
 *
 * A coming-soon lesson's title words that no published lesson uses (its title or summary) are the
 * words that would name it ("Differentiability", "Limit Laws", "Velocity and Acceleration"); none of
 * them may appear in a published unit's summary. Words the recorded lessons share with it ("chain
 * rule", "related rates", "second derivative") stay allowed.
 */
import { describe, expect, it } from 'vitest'
import { publishedCourse } from '../index'
import { mcv4u } from './course'

/** Words of no meaning on their own, and roman part numbers ("Part II"). */
const STOP = new Set(['the', 'and', 'of', 'an', 'on', 'in', 'to', 'for', 'with', 'part', 'ii', 'iii', 'iv'])

/** Lower-case words of a text, each without a closing plural s ("tangents" and "tangent" match). */
function words(text: string): string[] {
  return (text.toLowerCase().match(/[a-z]+(?:[’'-][a-z]+)*/g) ?? [])
    .map((w) => w.replace(/[’']s$/, '').replace(/(?<=[a-z]{3})s$/, ''))
    .filter((w) => w.length > 1 && !STOP.has(w))
}

const published = publishedCourse(mcv4u)
const publishedLessons = published.units.flatMap((u) => u.lessons)
const comingSoon = mcv4u.units.flatMap((u) => u.lessons.filter((l) => l.status === 'coming-soon'))
const sharedWords = new Set(publishedLessons.flatMap((l) => words(`${l.title} ${l.summary}`)))

/** For each coming-soon lesson, the words of its title no published lesson uses. */
const naming = comingSoon.map((l) => ({ title: l.title, words: words(l.title).filter((w) => !sharedWords.has(w)) }))

describe('unit summaries', () => {
  it('has published units and coming-soon lessons to check', () => {
    expect(published.units.length).toBeGreaterThan(0)
    expect(comingSoon.length).toBeGreaterThan(0)
    // the lessons the browser check found named are still planned, so the check below covers them
    for (const title of ['Differentiability', 'Limit Laws', 'Velocity and Acceleration']) {
      const found = naming.find((n) => n.title === title)
      if (found) expect(found.words.length, title).toBeGreaterThan(0)
    }
  })

  it('never name a lesson that is not recorded yet', () => {
    const offenders = published.units.flatMap((u) => {
      const summary = new Set(words(u.summary))
      return naming.flatMap((n) => n.words.filter((w) => summary.has(w)).map((w) => `${u.title}: "${w}" (${n.title})`))
    })
    expect(offenders).toEqual([])
  })

  it('reads short and plain, with nothing about what is still to come', () => {
    for (const u of published.units) {
      expect(u.summary.length, u.title).toBeLessThanOrEqual(160)
      expect(u.summary, u.title).not.toMatch(/\u2014|\bcoming\b|\bsoon\b|\blater\b|\bplanned\b/i)
    }
  })
})
