/**
 * The caption files the player and the transcript read (site/media/captions/*.vtt): no number that
 * Whisper split ("1 ,800"), no cue running into the next (the player drew the two stacked for a
 * moment: 1,127 of the 1,485 cue changes once did, by 0.15 s), and no lesson's last cue running past
 * the end of its video (it stayed on the end card).
 * (Vite's ?raw glob keeps this test free of node:fs.)
 */
import { describe, expect, it } from 'vitest'
import { mcv4u } from '../../content/mcv4u/course'
import { demoLesson } from '../../content/mcv4u/skills/demoLesson'
import { parseVtt } from '../lesson/vtt'

const FILES = import.meta.glob('/media/captions/*.vtt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const CUES = Object.entries(FILES).map(([file, src]) => ({ file, cues: parseVtt(src) }))

/** every lesson with captions: the whole plan, published or not (a replaced video's own), and the demo */
const LESSONS = [...mcv4u.units.flatMap((u) => u.lessons), demoLesson].flatMap((l) =>
  l.video?.captions ? [{ id: l.id, captions: l.video.captions, durationSec: l.video.durationSec }] : [],
)

/** h:mm:ss.sss, as the files write it */
const stamp = (s: number) => {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${h}:${String(m).padStart(2, '0')}:${(s % 60).toFixed(3).padStart(6, '0')}`
}

describe('the caption files', () => {
  it('are all read: every lesson’s and the demo’s', () => {
    expect(CUES.length).toBeGreaterThanOrEqual(15)
    for (const { file, cues } of CUES) expect(cues.length, file).toBeGreaterThan(0)
    expect(LESSONS.length).toBeGreaterThanOrEqual(15)
  })

  it('never split a number with a space before its comma or point ("1 ,800" for 1,800)', () => {
    const split: string[] = []
    for (const { file, cues } of CUES) {
      for (const cue of cues) {
        // inside a cue (its lines joined), or a cue starting with the rest of a number the last one began
        if (/\d [,.]\d/.test(cue.text) || /^[,.]\d/.test(cue.text)) split.push(`${file} ${stamp(cue.start)}: ${cue.text}`)
      }
    }
    expect(split).toEqual([])
  })

  it('never let a cue run into the next one: each ends by the time the next starts', () => {
    const overlaps: string[] = []
    for (const { file, cues } of CUES) {
      cues.forEach((cue, i) => {
        if (!(cue.end > cue.start)) overlaps.push(`${file} ${stamp(cue.start)}: no length`)
        const next = cues[i + 1]
        if (next && next.start < cue.end) overlaps.push(`${file} ${stamp(cue.start)} --> ${stamp(cue.end)}, next at ${stamp(next.start)}`)
      })
    }
    expect(overlaps).toEqual([])
  })

  it('end within their lesson’s video: no last cue runs past its length', () => {
    const late: string[] = []
    for (const lesson of LESSONS) {
      const file = CUES.find((f) => f.file === lesson.captions)
      expect(file, `${lesson.id}: ${lesson.captions}`).toBeDefined()
      const last = file!.cues.at(-1)!
      if (last.end > lesson.durationSec) late.push(`${lesson.captions}: ends ${stamp(last.end)}, the video ${stamp(lesson.durationSec)}`)
    }
    expect(late).toEqual([])
    // the one that ran 0.04 s past its video's 286.7 s (Derivative of b to the x) now ends with it
    const bToTheX = LESSONS.find((l) => l.captions === '/media/captions/derivative-of-a-to-the-x.vtt')
    expect(bToTheX?.durationSec).toBe(286.7)
    expect(CUES.find((f) => f.file === bToTheX?.captions)?.cues.at(-1)?.end).toBeLessThanOrEqual(286.7)
  })
})
