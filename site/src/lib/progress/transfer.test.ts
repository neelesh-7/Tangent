import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeState, makeVideo, sessionWith } from './fixtures'
import { recomputeSkills } from './mastery'
import { MemoryStorage } from './testStorage'
import { parseProgressFile, previewImport } from './transfer'
import type { ProgressState } from './types'

function build(deviceId: string, history: ReturnType<typeof sessionWith>[], over: Partial<ProgressState> = {}): ProgressState {
  const attempts = history.flatMap((h) => h.attempts).sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1))
  const sessions = history.map((h) => h.session)
  return makeState({ deviceId, attempts, sessions, skills: recomputeSkills({ attempts, sessions }), ...over })
}

const practice = sessionWith([{ correct: true }, { correct: true }], { start: 1_000 })
const test = sessionWith([{ correct: true }], { mode: 'unit-test', variant: 'timed', scope: { kind: 'unit', id: 'U1' }, start: 2_000 })
const other = sessionWith([{ skillId: 'S2', correct: true }, { skillId: 'S2', correct: true }], { start: 3_000 })
const exported = build('phone', [practice, test], { videos: { L1: makeVideo({ lessonId: 'L1', watchedSec: 120 }) } })

describe('parseProgressFile', () => {
  it('accepts an exported file (with or without a BOM)', () => {
    const text = JSON.stringify(exported, null, 2)
    expect(parseProgressFile(text)).toMatchObject({ ok: true })
    expect(parseProgressFile('﻿' + text)).toMatchObject({ ok: true })
  })

  it('rejects anything else with a reason', () => {
    expect(parseProgressFile('hello')).toEqual({ ok: false, problem: 'not-json' })
    expect(parseProgressFile('{"schemaVersion":2,"deviceId":"x"}')).toEqual({ ok: false, problem: 'not-progress' })
    expect(parseProgressFile('[]')).toEqual({ ok: false, problem: 'not-progress' })
    expect(parseProgressFile(JSON.stringify(makeState()))).toEqual({ ok: false, problem: 'empty' })
    expect(parseProgressFile('x'.repeat(8 * 1024 * 1024 + 1))).toEqual({ ok: false, problem: 'too-big' })
  })
})

describe('previewImport', () => {
  it('into a fresh browser reproduces the same levels', () => {
    const parsed = parseProgressFile(JSON.stringify(exported))
    if (!parsed.ok) throw new Error('expected ok')
    const fresh = makeState({ deviceId: 'fresh' })
    const p = previewImport(fresh, parsed.state)
    expect(p).toMatchObject({ answers: 3, sessions: 2, newAnswers: 3, newSessions: 2, newVideos: 1 })
    expect(p.merged.skills).toEqual(exported.skills)
    expect(p.merged.deviceId).toBe('fresh')
  })

  it('from another device merges without duplicates; the same file twice adds nothing', () => {
    const laptop = build('laptop', [practice, other])
    const p = previewImport(laptop, exported)
    expect(p).toMatchObject({ newAnswers: 1, newSessions: 1 })
    expect(p.merged.attempts).toHaveLength(5)
    expect(p.merged.sessions).toHaveLength(3)
    expect(p.merged.skills).toEqual(build('x', [practice, test, other]).skills)
    const again = previewImport(p.merged, exported)
    expect(again).toMatchObject({ newAnswers: 0, newSessions: 0, newVideos: 0 })
    expect(again.merged.attempts).toHaveLength(5)
  })
})

describe('importProgress (store)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 4, 12))
    vi.stubGlobal('localStorage', new MemoryStorage())
    vi.stubGlobal('window', new EventTarget())
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('replaces this device’s progress with the merge and persists it', async () => {
    vi.resetModules()
    const store = await import('./store')
    const { importProgress } = await import('./transfer')
    const s = store.startSession('practice', 'L1', { total: 1 })
    store.recordAttempt({ ...other.attempts[0], sessionId: s.id })
    store.finishSession(s.id)
    const before = store.getProgress()
    const summary = importProgress(exported)
    const after = store.getProgress()
    expect(summary).toMatchObject({ newAnswers: 3, newSessions: 2 })
    expect(after.deviceId).toBe(before.deviceId)
    expect(after.attempts).toHaveLength(4)
    // imported: practice 2/2 → Proficient, then a timed unit test 1/1 → Mastered; local: S2 1/1 → Familiar
    expect(after.skills.S1.level).toBe('mastered')
    expect(after.skills.S2.level).toBe('familiar')
    expect(JSON.parse(localStorage.getItem('tangent.progress.v1') ?? '{}').attempts).toHaveLength(4)
  })
})
