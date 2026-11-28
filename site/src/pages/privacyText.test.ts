/**
 * What the Privacy page and the Settings switch tell learners about the anonymous counts, rendered
 * to static markup (the tests run without a DOM). The numbers on the page must match the code, the
 * text must not promise more than the code does, and it must say that a signed-in learner's saved
 * progress is still counted when the switch is off or the browser asks not to be tracked.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BEAT_MS } from '../lib/stats'
import { MIN_CELL, RETENTION_DAYS, metricSpec } from '../lib/stats/contract'
import PrivacyPage from './PrivacyPage'
import SettingsPage from './SettingsPage'

const EM_DASH = String.fromCharCode(0x2014)

/** The page's text, tags dropped and spaces collapsed. */
function textOf(page: ComponentType): string {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(page)))
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the Privacy page', () => {
  const text = textOf(PrivacyPage)

  it('lists everything a count can say, and what it never has', () => {
    for (const part of [
      'the kind of page, the lesson, unit or course, and which kind of question',
      'how much of a video was played',
      'how many questions were answered',
      'whether the first try was right',
      'how long it took',
      'which common mistake it matched',
      'a score, rounded down to a band like 70 to 79%, or the level reached on one kind of question',
      'the kind of device (phone, tablet or computer)',
      'never its address',
      'the hour of day',
      'how long since your last visit',
      'whether this browser is signed in',
      'A count never has what you typed, your notes, a name, a username, an ID or a cookie',
      'Tangent doesn’t store IP addresses',
    ]) {
      expect(text, part).toContain(part)
    }
    // "which kind of question" is a question generator's id (the contract's `skill` keys), and the
    // level is what the `mastery` count still sends for one (2 to 4); the course is the exam's key
    expect(metricSpec('answer')).toMatchObject({ key: 'skill' })
    expect(metricSpec('mastery')).toMatchObject({ key: 'skill', buckets: [2, 3, 4] })
    expect(metricSpec('exam.done')).toMatchObject({ key: 'course' })
    // students no longer see skills or mastery levels, so the page never names them
    expect(text).not.toMatch(/skill|mastery|challenge|proficient|familiar|mastered/i)
    // the old wording said a count names only the lesson, unit or skill, and has no answers
    expect(text).not.toContain('names only')
    expect(text).not.toContain('no answers')
  })

  it('says the switch and GPC stop only the anonymous counts, and how to stop account counting', () => {
    expect(text).toContain('if your browser sends Global Privacy Control or Do Not Track, they are never sent')
    expect(text).toContain('That covers this browser’s anonymous counts only.')
    expect(text).toContain('If you’re signed in, your saved progress is still counted, without your username, in site-wide totals.')
    expect(text).toContain('To stop new progress from being counted, sign out. It then stays only in this browser.')
    expect(text).not.toContain('nothing is sent')
  })

  it('describes the dashboard without promising it never shows one person', () => {
    expect(text).toContain('The admin dashboard shows totals, never names, usernames or a list of people.')
    expect(text).toContain(`Score and level figures that cover fewer than ${MIN_CELL} accounts are hidden.`)
    expect(text).not.toContain('one person')
  })

  it('points to the Delete account button instead of asking people to write in', () => {
    expect(text).toContain('To delete your account, sign in and choose Delete account on your Account page')
    expect(text).toContain('That deletes your username and saved progress from the server right away, and it can’t be undone.')
    expect(text).toContain('Progress in this browser stays.')
    // the backups are not touched by a delete, so the page must not promise they are
    expect(text).toContain('The nightly backups made before then still have a copy until they are replaced.')
    expect(text).not.toContain('To delete your account, contact us')
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PrivacyPage)))
    expect(html).toContain('href="/account"')
  })

  it('states times that match the code', () => {
    expect(text).toContain(`every ${BEAT_MS / 60_000} minutes`)
    // 400 days is 13 months
    expect(Math.round(RETENTION_DAYS / 30.4)).toBe(13)
    expect(text).toContain('daily totals for 13 months')
  })

  it('has no em dashes', () => {
    expect(text).not.toContain(EM_DASH)
  })
})

describe('the Settings switch', () => {
  it('says what a count holds, and that saved progress is still counted when signed in', () => {
    vi.stubGlobal('navigator', {})
    const text = textOf(SettingsPage)
    expect(text).toContain('Count this browser in Tangent’s anonymous totals')
    expect(text).toContain('whether a first try was right or a score band')
    expect(text).toContain('never a name, a username, an ID, a cookie or what you typed')
    expect(text).toContain('Turn this off to stop these counts from this browser.')
    expect(text).toContain('If you’re signed in, your saved progress is still counted, without your username, in site-wide totals.')
    expect(text).not.toContain('sends nothing')
    expect(text).not.toContain('your answers are never sent')
    expect(text).not.toContain('Your browser asks sites not to track it')
    expect(text).not.toContain(EM_DASH)
  })

  it('under Global Privacy Control, says the counts are never sent, and still mentions saved progress', () => {
    vi.stubGlobal('navigator', { globalPrivacyControl: true })
    const text = textOf(SettingsPage)
    expect(text).toContain('Your browser asks sites not to track it, so this browser never sends these counts.')
    expect(text).toContain('If you’re signed in, your saved progress is still counted')
  })
})
