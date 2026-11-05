import { describe, expect, it } from 'vitest'
// the real caption files (Vite's ?raw import keeps this test free of node:fs)
import firstPrinciplesVtt from '../../../media/captions/first-principles.vtt?raw'
import powerRuleVtt from '../../../media/captions/power-rule.vtt?raw'
import quotientRuleVtt from '../../../media/captions/quotient-rule.vtt?raw'
import { firstPrinciples } from '../../content/mcv4u/lessons/first-principles'
import { powerRule } from '../../content/mcv4u/lessons/power-rule'
import { quotientRule } from '../../content/mcv4u/lessons/quotient-rule'
import { cueText, foldForSearch, matchRanges, parseTimestamp, parseVtt, rowIndexAt, transcriptRows } from './vtt'

describe('parseTimestamp', () => {
  it('reads hours, minutes, seconds and milliseconds', () => {
    expect(parseTimestamp('00:00:04.350')).toBe(4.35)
    expect(parseTimestamp('01:02:03.500')).toBe(3723.5)
    expect(parseTimestamp('02:03.5')).toBe(123.5)
    expect(parseTimestamp('2:03')).toBe(123)
    expect(parseTimestamp('00:01:01,250')).toBe(61.25)
  })

  it('rejects things that are not timestamps', () => {
    expect(parseTimestamp('')).toBeNull()
    expect(parseTimestamp('abc')).toBeNull()
    expect(parseTimestamp('00:61:00.000')).toBeNull()
    expect(parseTimestamp('12.5')).toBeNull()
  })
})

describe('parseVtt', () => {
  it('skips the header, NOTE and STYLE blocks, identifiers, settings and tags', () => {
    const src = [
      '\uFEFFWEBVTT - lesson captions',
      'Kind: captions',
      '',
      'NOTE this is a comment',
      'that spans two lines',
      '',
      'STYLE',
      '::cue { color: yellow }',
      '',
      'intro-1',
      '00:00:00.200 --> 00:00:04.350 align:start position:10%',
      '<v the teacher>Welcome back</v> calculus',
      'students. &amp; friends &lt;3',
      '',
      '00:04.200 --> 00:08.880',
      '<c.yellow>Today</c> <00:05.000>we start.',
      '',
    ].join('\r\n')
    const cues = parseVtt(src)
    expect(cues).toEqual([
      { start: 0.2, end: 4.35, text: 'Welcome back calculus students. & friends <3' },
      { start: 4.2, end: 8.88, text: 'Today we start.' },
    ])
  })

  it('drops cues with broken timings or no text, and never throws on junk', () => {
    const src = 'WEBVTT\n\n00:00:05.000 --> 00:00:01.000\nbackwards\n\nnonsense --> also nonsense\nx\n\n00:00:01.000 --> 00:00:02.000\n\n00:00:02.000 --> 00:00:03.000\nkept\n'
    expect(parseVtt(src)).toEqual([{ start: 2, end: 3, text: 'kept' }])
    expect(parseVtt('')).toEqual([])
    expect(parseVtt('not a vtt file at all')).toEqual([])
  })

  it('cleans cue text', () => {
    expect(cueText(['  two   spaces ', '<i>and</i> a&nbsp;tag'])).toBe('two spaces and a tag')
    expect(cueText(['&#8722;2 and &#x221A;x'])).toBe('−2 and √x')
  })
})

describe('transcriptRows', () => {
  const cues = parseVtt(
    [
      'WEBVTT',
      '',
      '00:00:00.000 --> 00:00:04.000',
      'Welcome back calculus students. Today we are going to be',
      '',
      '00:00:04.000 --> 00:00:08.000',
      'taking derivatives using the quotient rule. Okay.',
      '',
      '00:00:08.000 --> 00:00:12.000',
      'So first, I would like to start by identifying our f and g, and then, as we did for the product rule, take',
      '',
      '00:00:12.000 --> 00:00:16.000',
      'the two primes, plug them into the formula, expand, apply the negative and collect like terms at the end.',
    ].join('\n'),
  )
  const rows = transcriptRows(cues)

  it('joins cues into sentences and keeps every word', () => {
    expect(rows[0].text).toBe('Welcome back calculus students.')
    expect(rows[1].text).toBe('Today we are going to be taking derivatives using the quotient rule.')
    expect(rows.map((r) => r.text).join(' ')).toBe(cues.map((c) => c.text).join(' '))
  })

  it('joins a very short sentence onto the next one', () => {
    expect(rows.some((r) => r.text === 'Okay.')).toBe(false)
    expect(rows[2].text.startsWith('Okay. So first,')).toBe(true)
  })

  it('splits long sentences at a comma, never past the cap', () => {
    for (const r of rows) expect(r.text.length).toBeLessThanOrEqual(130)
    expect(rows.length).toBeGreaterThanOrEqual(4)
  })

  it('times each row from the cue it starts in, in order, with ends at the next start', () => {
    expect(rows[0].t).toBe(0)
    // "Today" starts half-way through the first cue
    expect(rows[1].t).toBeGreaterThan(1.5)
    expect(rows[1].t).toBeLessThan(2.5)
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].t).toBeGreaterThanOrEqual(rows[i - 1].t)
      expect(rows[i - 1].end).toBe(rows[i].t)
    }
    expect(rows[rows.length - 1].end).toBe(16)
  })

  it('returns no rows for no cues', () => {
    expect(transcriptRows([])).toEqual([])
  })
})

describe('rowIndexAt', () => {
  const rows = [{ t: 0.5 }, { t: 4 }, { t: 9.2 }]
  it('finds the row being spoken', () => {
    expect(rowIndexAt(rows, 0)).toBe(-1)
    expect(rowIndexAt(rows, 0.5)).toBe(0)
    expect(rowIndexAt(rows, 3.99)).toBe(1) // within the 0.05 s tolerance
    expect(rowIndexAt(rows, 5)).toBe(1)
    expect(rowIndexAt(rows, 100)).toBe(2)
    expect(rowIndexAt([], 3)).toBe(-1)
    expect(rowIndexAt(rows, Number.NaN)).toBe(-1)
  })
})

describe('transcript search', () => {
  it('matches case- and accent-insensitively and maps back to the original text', () => {
    expect(foldForSearch('Déjà Vu')).toBe('deja vu')
    expect(matchRanges('The Power rule and the power of x', 'power')).toEqual([
      [4, 9],
      [23, 28],
    ])
    expect(matchRanges('Café au lait', 'cafe')).toEqual([[0, 4]])
    expect(matchRanges('anything', '   ')).toEqual([])
  })
})

describe('the recorded lessons’ captions', () => {
  const files: [typeof firstPrinciples, string, string][] = [
    [firstPrinciples, '/media/captions/first-principles.vtt', firstPrinciplesVtt],
    [powerRule, '/media/captions/power-rule.vtt', powerRuleVtt],
    [quotientRule, '/media/captions/quotient-rule.vtt', quotientRuleVtt],
  ]
  for (const [lesson, path, src] of files) {
    it(`${lesson.title}: parse into ordered rows of at most two lines`, () => {
      expect(lesson.video?.captions).toBe(path)
      const cues = parseVtt(src)
      expect(cues.length).toBeGreaterThan(10)
      const rows = transcriptRows(cues)
      expect(rows.length).toBeGreaterThan(5)
      for (let i = 0; i < rows.length; i++) {
        expect(rows[i].text.length).toBeLessThanOrEqual(130)
        if (i > 0) expect(rows[i].t).toBeGreaterThanOrEqual(rows[i - 1].t)
      }
      // nothing said is lost
      const said = (s: string) => s.replace(/\s+/g, ' ').trim()
      expect(said(rows.map((r) => r.text).join(' '))).toBe(said(cues.map((c) => c.text).join(' ')))
      // the transcript runs to the end of the video
      expect(rows[rows.length - 1].end).toBeLessThanOrEqual((lesson.video?.durationSec ?? 0) + 1)
    })
  }
})
