/** The skills list on every results screen: a skill whose title another row shares says its lesson. */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getLesson, skills } from '../../content/index'
import type { Skill } from '../../engine/types'
import { numberedLessonTitle } from '../progress/names'
import { SkillBreakdown } from './SkillBreakdown'
import type { SkillRow } from './skillRows'

const published = Object.values(skills).filter((s) => getLesson(s.lessonId))
const sameTitle = published.filter((s) => s.title === 'Find the mistake')
const ownTitle = published.find((s) => published.filter((o) => o.title === s.title).length === 1) as Skill

const row = (s: Skill): SkillRow => ({ skillId: s.id, correct: 0, total: 1, levelBefore: 'not-started', levelAfter: 'attempted' })
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
/** Each row's markup, in order. */
const items = (rows: SkillRow[]) => renderToStaticMarkup(createElement(SkillBreakdown, { rows })).split('<li').slice(1)

describe('skill rows with the same title', () => {
  it('has at least three published "Find the mistake" skills in different lessons to test with', () => {
    expect(sameTitle.length).toBeGreaterThanOrEqual(3)
    expect(new Set(sameTitle.slice(0, 3).map((s) => s.lessonId)).size).toBe(3)
    expect(ownTitle).toBeTruthy()
  })

  it('name the lesson each one comes from, after the title and a " · "', () => {
    const three = sameTitle.slice(0, 3)
    const html = items([...three.map(row), row(ownTitle)])
    expect(html).toHaveLength(4)
    three.forEach((s, i) => {
      const lesson = numberedLessonTitle(s.lessonId)
      // "1.4 The Chain Rule": the unit and lesson number, then the title
      expect(lesson).toMatch(/^\d+\.\d+ \S/)
      expect(html[i]).toContain(`Find the mistake<span class="font-normal text-muted"> · ${escape(lesson)}</span>`)
    })
    // the three now read differently
    expect(new Set(three.map((s) => numberedLessonTitle(s.lessonId))).size).toBe(3)
  })

  it('leave a row whose title is its own as it was', () => {
    const html = items([...sameTitle.slice(0, 2).map(row), row(ownTitle)])
    expect(html[2]).toContain(`>${escape(ownTitle.title)}</p>`)
    expect(html[2]).not.toContain(' · ')
    // a practice set on one skill: nothing to tell apart
    const single = items([row(sameTitle[0] as Skill)])
    expect(single[0]).toContain('>Find the mistake</p>')
    expect(single[0]).not.toContain(' · ')
  })
})
