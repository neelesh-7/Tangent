import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assessmentKeys, clearAssessment, hasActiveAssessment, loadAssessment, saveAssessment, type AssessmentActiveState, type AssessmentResultsState } from './storage'

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v))
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
  get size() {
    return this.map.size
  }
}

const ID = assessmentKeys.unitTest('mcv4u.u1')
const KEY = `tangent.assessment.v1.${ID}`
let local: MemoryStorage
let session: MemoryStorage

beforeEach(() => {
  local = new MemoryStorage()
  session = new MemoryStorage()
  vi.stubGlobal('window', { localStorage: local, sessionStorage: session })
})
afterEach(() => vi.unstubAllGlobals())

const active = (over: Partial<AssessmentActiveState> = {}): AssessmentActiveState => ({
  v: 1,
  phase: 'active',
  key: ID,
  sessionId: 's1',
  refs: [{ skillId: 'a', seed: 1, difficulty: 1, partId: 'mcv4u.u1' }],
  responses: [{}],
  flags: [false],
  current: 0,
  startedAt: 1000,
  timeLimitSec: 1800,
  timeSpent: [0],
  currentSince: 1000,
  ...over,
})

const results = (): AssessmentResultsState => ({
  v: 1,
  phase: 'results',
  key: ID,
  sessionId: 's1',
  refs: [{ skillId: 'a', seed: 1, difficulty: 1 }],
  responses: [{}],
  results: [{ correct: false, parts: [] }],
  startedAt: 1000,
  submittedAt: 2000,
  timeLimitSec: 1800,
  timedOut: false,
})

describe('assessment persistence', () => {
  it('keeps an unfinished test in localStorage (with exam part ids) so closing the tab does not lose it', () => {
    saveAssessment(active())
    expect(local.getItem(KEY)).not.toBeNull()
    expect(session.getItem(KEY)).toBeNull()
    expect(loadAssessment(ID)).toEqual(active())
    expect(hasActiveAssessment(ID)).toBe(true)
  })

  it('moves the test to this tab’s sessionStorage once submitted', () => {
    saveAssessment(active())
    saveAssessment(results())
    expect(local.getItem(KEY)).toBeNull()
    expect(loadAssessment(ID)?.phase).toBe('results')
    expect(hasActiveAssessment(ID)).toBe(false)
  })

  it('prefers an unfinished test over old results', () => {
    session.setItem(KEY, JSON.stringify(results()))
    local.setItem(KEY, JSON.stringify(active({ sessionId: 's2' })))
    expect(loadAssessment(ID)).toMatchObject({ phase: 'active', sessionId: 's2' })
  })

  it('keeps the unit test and the exam apart', () => {
    saveAssessment(active())
    expect(loadAssessment(assessmentKeys.exam('mcv4u'))).toBeNull()
  })

  it('drops corrupt or mismatched entries and clears both stores', () => {
    local.setItem(KEY, '{not json')
    expect(loadAssessment(ID)).toBeNull()
    local.setItem(KEY, JSON.stringify({ ...active(), key: 'other' }))
    expect(loadAssessment(ID)).toBeNull()
    expect(local.getItem(KEY)).toBeNull()
    local.setItem(KEY, JSON.stringify({ ...active(), timeLimitSec: 0 }))
    expect(loadAssessment(ID)).toBeNull()
    saveAssessment(active())
    session.setItem(KEY, JSON.stringify(results()))
    clearAssessment(ID)
    expect(local.size + session.size).toBe(0)
  })

  it('survives storage being unavailable', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('denied')
      },
      get sessionStorage(): Storage {
        throw new Error('denied')
      },
    })
    expect(() => saveAssessment(active())).not.toThrow()
    expect(loadAssessment(ID)).toBeNull()
  })
})
