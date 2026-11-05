import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearQuiz, hasActiveQuiz, loadQuiz, saveQuiz, type QuizActiveState, type QuizResultsState } from './quizStorage'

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

const LESSON = 'mcv4u.u2.power-rule'
const KEY = `tangent.quiz.v1.${LESSON}`
let local: MemoryStorage
let session: MemoryStorage

beforeEach(() => {
  local = new MemoryStorage()
  session = new MemoryStorage()
  vi.stubGlobal('window', { localStorage: local, sessionStorage: session })
})
afterEach(() => vi.unstubAllGlobals())

const active = (over: Partial<QuizActiveState> = {}): QuizActiveState => ({
  v: 1,
  phase: 'active',
  lessonId: LESSON,
  sessionId: 's1',
  refs: [{ skillId: 'a', seed: 1, difficulty: 1 }],
  responses: [{}],
  flags: [false],
  current: 0,
  startedAt: 1000,
  timeLimitSec: 1200,
  timeSpent: [0],
  currentSince: 1000,
  ...over,
})

const results = (): QuizResultsState => ({
  v: 1,
  phase: 'results',
  lessonId: LESSON,
  sessionId: 's1',
  refs: [{ skillId: 'a', seed: 1, difficulty: 1 }],
  responses: [{}],
  results: [{ correct: false, parts: [] }],
  startedAt: 1000,
  submittedAt: 2000,
  timeLimitSec: 1200,
  timedOut: false,
})

describe('quiz persistence', () => {
  it('keeps an unfinished quiz in localStorage so closing the tab does not lose it', () => {
    saveQuiz(active())
    expect(local.getItem(KEY)).not.toBeNull()
    expect(session.getItem(KEY)).toBeNull()
    expect(loadQuiz(LESSON)).toEqual(active())
    expect(hasActiveQuiz(LESSON)).toBe(true)
  })

  it('moves the quiz to this tab’s sessionStorage once submitted', () => {
    saveQuiz(active())
    saveQuiz(results())
    expect(local.getItem(KEY)).toBeNull()
    expect(loadQuiz(LESSON)?.phase).toBe('results')
    expect(hasActiveQuiz(LESSON)).toBe(false)
  })

  it('prefers an unfinished quiz over old results and picks up legacy sessionStorage quizzes', () => {
    session.setItem(KEY, JSON.stringify(results()))
    local.setItem(KEY, JSON.stringify(active({ sessionId: 's2' })))
    expect(loadQuiz(LESSON)).toMatchObject({ phase: 'active', sessionId: 's2' })
    local.removeItem(KEY)
    session.setItem(KEY, JSON.stringify(active({ sessionId: 'legacy' })))
    expect(loadQuiz(LESSON)).toMatchObject({ phase: 'active', sessionId: 'legacy' })
    saveQuiz(active({ sessionId: 'legacy' }))
    expect(session.getItem(KEY)).toBeNull()
    expect(local.getItem(KEY)).not.toBeNull()
  })

  it('drops corrupt or mismatched entries and clears both stores', () => {
    local.setItem(KEY, '{not json')
    expect(loadQuiz(LESSON)).toBeNull()
    local.setItem(KEY, JSON.stringify({ ...active(), lessonId: 'other' }))
    expect(loadQuiz(LESSON)).toBeNull()
    expect(local.getItem(KEY)).toBeNull()
    saveQuiz(active())
    session.setItem(KEY, JSON.stringify(results()))
    clearQuiz(LESSON)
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
    expect(() => saveQuiz(active())).not.toThrow()
    expect(loadQuiz(LESSON)).toBeNull()
  })
})
