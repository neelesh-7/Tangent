import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryStorage, storageEvent } from './testStorage'
import type { Attempt, ProgressState } from './types'

type Store = typeof import('./store')
type Sync = typeof import('./sync')

interface StoredProgress {
  state: ProgressState | null
  version: number
}

/** Just enough of the real server (docs/ARCHITECTURE.md → Server API) to exercise sync. */
class FakeServer {
  accounts = new Map<string, { username: string; password: string; createdAt: number }>()
  progress = new Map<string, StoredProgress>()
  session: string | null = null
  online = true
  /** false = a server without the change-password route (404) */
  passwordRoute = true
  calls: string[] = []

  handle(method: string, path: string, headers: Record<string, string>, body: unknown): { status: number; body: unknown } {
    this.calls.push(`${method} ${path}`)
    if (method !== 'GET' && headers['Content-Type'] !== 'application/json') return { status: 415, body: { error: 'unsupported_media_type' } }
    const b = (body ?? {}) as Record<string, unknown>
    const account = (key: string) => {
      const a = this.accounts.get(key)
      return a ? { username: a.username, createdAt: a.createdAt } : null
    }
    switch (`${method} ${path}`) {
      case 'POST /api/auth/signup': {
        const key = String(b.username).toLowerCase()
        if (this.accounts.has(key)) return { status: 409, body: { error: 'username_taken' } }
        this.accounts.set(key, { username: String(b.username), password: String(b.password), createdAt: 1_700_000_000_000 })
        this.session = key
        return { status: 201, body: { account: account(key) } }
      }
      case 'POST /api/auth/login': {
        const key = String(b.username).toLowerCase()
        if (this.accounts.get(key)?.password !== b.password) return { status: 401, body: { error: 'bad_credentials' } }
        this.session = key
        return { status: 200, body: { account: account(key) } }
      }
      case 'POST /api/auth/logout':
        this.session = null
        return { status: 200, body: { ok: true } }
      case 'POST /api/auth/password': {
        if (!this.passwordRoute) return { status: 404, body: { error: 'not_found' } }
        if (!this.session) return { status: 401, body: { error: 'unauthorized' } }
        const acct = this.accounts.get(this.session)
        if (!acct || acct.password !== b.current) return { status: 403, body: { error: 'bad_credentials' } }
        if (String(b.next).length < 6) return { status: 400, body: { error: 'weak_password' } }
        acct.password = String(b.next)
        return { status: 200, body: { ok: true } }
      }
      case 'GET /api/me':
        return this.session ? { status: 200, body: { account: account(this.session) } } : { status: 401, body: { error: 'unauthorized' } }
      case 'GET /api/progress': {
        if (!this.session) return { status: 401, body: { error: 'unauthorized' } }
        return { status: 200, body: this.stored(this.session) }
      }
      case 'PUT /api/progress': {
        if (!this.session) return { status: 401, body: { error: 'unauthorized' } }
        const cur = this.stored(this.session)
        if (b.baseVersion !== cur.version) return { status: 409, body: { error: 'conflict', ...cur } }
        const version = cur.version + 1
        this.progress.set(this.session, { state: structuredClone(b.state as ProgressState), version })
        return { status: 200, body: { version } }
      }
      default:
        return { status: 404, body: { error: 'not_found' } }
    }
  }

  stored(key: string): StoredProgress {
    return this.progress.get(key) ?? { state: null, version: 0 }
  }

  /** Another device uploads its own copy. */
  pushFromElsewhere(key: string, state: ProgressState) {
    const cur = this.stored(key)
    this.progress.set(key, { state: structuredClone(state), version: cur.version + 1 })
  }

  count(call: string): number {
    return this.calls.filter((c) => c === call).length
  }
}

let server: FakeServer
let storage: MemoryStorage
let win: EventTarget

async function load(): Promise<{ store: Store; sync: Sync }> {
  vi.resetModules()
  const store = await import('./store')
  const sync = await import('./sync')
  return { store, sync }
}

function answer(store: Store, correct: boolean, over: Partial<Omit<Attempt, 'id' | 'ts'>> = {}): Attempt {
  return store.recordAttempt({
    sessionId: 's',
    mode: 'practice',
    lessonId: 'L1',
    skillId: 'S1',
    seed: 1,
    difficulty: 1,
    correct,
    timeSec: 10,
    parts: [],
    stemSnapshot: '',
    ...over,
  })
}

const attemptIds = (s: ProgressState | null | undefined) => (s?.attempts ?? []).map((a) => a.id).sort()

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 10, 4, 12))
  server = new FakeServer()
  storage = new MemoryStorage()
  win = new EventTarget()
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('window', win)
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, init: RequestInit) => {
      if (!server.online) throw new TypeError('Failed to fetch')
      const body = typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined
      const res = server.handle(init.method ?? 'GET', path, (init.headers ?? {}) as Record<string, string>, body)
      return new Response(JSON.stringify(res.body), { status: res.status })
    }),
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('anonymous learners', () => {
  it('never touch the network', async () => {
    const { store, sync } = await load()
    sync.startAccountSync()
    answer(store, true)
    win.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(120_000)
    expect(server.calls).toEqual([])
    expect(sync.getAccountSnapshot()).toMatchObject({ account: null, status: 'local-only', ready: true })
  })
})

describe('signUp', () => {
  it('creates the account and uploads this device’s progress with baseVersion 0', async () => {
    const { store, sync } = await load()
    const a = answer(store, true)
    await sync.signUp('Sam_12', 'secret1')
    expect(server.calls).toEqual(['POST /api/auth/signup', 'PUT /api/progress'])
    expect(attemptIds(server.stored('sam_12').state)).toEqual([a.id])
    expect(server.stored('sam_12').version).toBe(1)
    expect(sync.getAccountSnapshot()).toMatchObject({ account: { username: 'Sam_12' }, status: 'synced' })
    expect(storage.getItem(sync.ACCOUNT_HINT_KEY)).toContain('Sam_12')
  })

  it('validates before calling the server', async () => {
    const { sync } = await load()
    await expect(sync.signUp('no', 'secret1')).rejects.toMatchObject({
      code: 'invalid_username',
      field: 'username',
      message: '3–24 letters, numbers, dots, dashes or underscores.',
    })
    await expect(sync.signUp('sammy', '123')).rejects.toMatchObject({ code: 'weak_password', message: 'Use at least 6 characters.' })
    expect(server.calls).toEqual([])
  })

  it('maps server errors to friendly messages', async () => {
    const { sync } = await load()
    server.accounts.set('sam', { username: 'sam', password: 'x', createdAt: 1 })
    await expect(sync.signUp('sam', 'secret1')).rejects.toMatchObject({ message: 'That username is taken — try another.' })
    server.online = false
    await expect(sync.signUp('newbie', 'secret1')).rejects.toMatchObject({ code: 'network' })
    expect(sync.getAccountSnapshot().account).toBeNull()
  })
})

describe('signIn', () => {
  it('merges the account copy with this device, uploads the merge and replaces local state', async () => {
    const other = await load()
    const remoteAttempt = answer(other.store, false)
    const remoteState = other.store.getProgress()
    server.accounts.set('sam', { username: 'sam', password: 'secret1', createdAt: 1 })
    server.pushFromElsewhere('sam', remoteState)

    storage.clear()
    const { store, sync } = await load()
    const localAttempt = answer(store, true)
    const deviceId = store.getProgress().deviceId
    await sync.signIn('sam', 'secret1')

    const expected = [remoteAttempt.id, localAttempt.id].sort()
    expect(attemptIds(store.getProgress())).toEqual(expected)
    expect(store.getProgress().deviceId).toBe(deviceId)
    expect(store.getProgress().skills.S1.total).toBe(2)
    expect(attemptIds(server.stored('sam').state)).toEqual(expected)
    expect(sync.getAccountSnapshot().status).toBe('synced')
  })

  it('does not upload when the account already has everything', async () => {
    const { store, sync } = await load()
    server.accounts.set('sam', { username: 'sam', password: 'secret1', createdAt: 1 })
    server.pushFromElsewhere('sam', store.getProgress())
    await sync.signIn('sam', 'secret1')
    expect(server.count('PUT /api/progress')).toBe(0)
  })

  it('reports bad credentials and rate limiting kindly', async () => {
    const { sync } = await load()
    await expect(sync.signIn('sam', 'wrong!')).rejects.toMatchObject({ message: 'Username or password doesn’t match.' })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 })))
    await expect(sync.signIn('sam', 'wrong!')).rejects.toMatchObject({ message: 'Too many tries. Wait a few minutes.' })
  })
})

describe('while signed in', () => {
  async function signedIn() {
    const ctx = await load()
    await ctx.sync.signUp('sam', 'secret1')
    server.calls = []
    return ctx
  }

  it('pushes local changes after a 3 s pause', async () => {
    const { store } = await signedIn()
    const a = answer(store, true)
    await vi.advanceTimersByTimeAsync(2_000)
    const b = answer(store, false)
    await vi.advanceTimersByTimeAsync(2_999)
    expect(server.count('PUT /api/progress')).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(server.count('PUT /api/progress')).toBe(1)
    expect(attemptIds(server.stored('sam').state)).toEqual([a.id, b.id].sort())
  })

  it('on a 409 merges the newer server copy and retries', async () => {
    const { store, sync } = await signedIn()
    // a second device adds an attempt
    const theirs = { ...store.getProgress(), deviceId: 'phone' }
    theirs.attempts = [...theirs.attempts, { ...answerShape(), id: 'phone-attempt', ts: Date.now() - 1_000 }]
    server.pushFromElsewhere('sam', theirs)

    const mine = answer(store, true)
    await vi.advanceTimersByTimeAsync(3_000)
    expect(server.calls).toEqual(['PUT /api/progress', 'PUT /api/progress'])
    expect(attemptIds(server.stored('sam').state)).toEqual(['phone-attempt', mine.id].sort())
    expect(attemptIds(store.getProgress())).toEqual(['phone-attempt', mine.id].sort())
    expect(sync.getAccountSnapshot().status).toBe('synced')
  })

  it('pulls on focus at most once a minute', async () => {
    const { store } = await signedIn()
    const theirs = { ...store.getProgress(), deviceId: 'phone' }
    theirs.attempts = [{ ...answerShape(), id: 'from-phone', ts: 5 }]
    server.pushFromElsewhere('sam', theirs)

    win.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(0)
    expect(server.count('GET /api/progress')).toBe(0) // the sign-up sync counts as fresh

    await vi.advanceTimersByTimeAsync(61_000)
    win.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(0)
    expect(server.count('GET /api/progress')).toBe(1)
    expect(attemptIds(store.getProgress())).toContain('from-phone')

    win.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(0)
    expect(server.count('GET /api/progress')).toBe(1)
  })

  it('goes offline, backs off, and recovers', async () => {
    const { store, sync } = await signedIn()
    server.online = false
    const a = answer(store, true)
    await vi.advanceTimersByTimeAsync(3_000)
    expect(sync.getAccountSnapshot().status).toBe('offline')

    server.online = true
    win.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(sync.getAccountSnapshot().status).toBe('synced')
    expect(attemptIds(server.stored('sam').state)).toContain(a.id)
  })

  it('retries on its own after a failure', async () => {
    const { store, sync } = await signedIn()
    server.online = false
    answer(store, true)
    await vi.advanceTimersByTimeAsync(3_000)
    server.online = true
    await vi.advanceTimersByTimeAsync(sync.RETRY_BASE_MS * 1.2 + 1)
    expect(sync.getAccountSnapshot().status).toBe('synced')
  })

  it('a 401 signs out locally but keeps progress', async () => {
    const { store, sync } = await signedIn()
    server.session = null
    answer(store, true)
    await vi.advanceTimersByTimeAsync(3_000)
    expect(sync.getAccountSnapshot()).toMatchObject({ account: null, status: 'local-only' })
    expect(store.getProgress().attempts).toHaveLength(1)
    expect(storage.getItem(sync.ACCOUNT_HINT_KEY)).toBeNull()
  })

  it('never overwrites the account with a reset device', async () => {
    const { store, sync } = await signedIn()
    const a = answer(store, true)
    await vi.advanceTimersByTimeAsync(3_000)
    store.resetProgress()
    await sync.syncNow()
    expect(attemptIds(server.stored('sam').state)).toEqual([a.id])
    expect(attemptIds(store.getProgress())).toEqual([a.id])
  })

  it('signOut uploads pending changes, logs out and keeps local progress', async () => {
    const { store, sync } = await signedIn()
    const a = answer(store, true)
    await sync.signOut()
    expect(server.calls).toEqual(['PUT /api/progress', 'POST /api/auth/logout'])
    expect(attemptIds(server.stored('sam').state)).toEqual([a.id])
    expect(store.getProgress().attempts).toHaveLength(1)
    expect(sync.getAccountSnapshot()).toMatchObject({ account: null, status: 'local-only' })
    answer(store, true)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(server.calls).toHaveLength(2)
  })

  it('finishes an offline sign-out on the server later (next start or back online)', async () => {
    const { sync } = await signedIn()
    server.online = false
    await sync.signOut()
    expect(sync.getAccountSnapshot().account).toBeNull()
    expect(server.session).toBe('sam') // the server never heard
    expect(storage.getItem(sync.PENDING_LOGOUT_KEY)).toBe('1')
    server.online = true
    win.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(server.session).toBeNull()
    expect(storage.getItem(sync.PENDING_LOGOUT_KEY)).toBeNull()
  })

  it('a sign-in after an offline sign-out drops the pending logout (the new sign-in replaced that session)', async () => {
    const { sync } = await signedIn()
    server.online = false
    await sync.signOut()
    server.online = true
    await sync.signIn('sam', 'secret1')
    expect(storage.getItem(sync.PENDING_LOGOUT_KEY)).toBeNull()
    win.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(server.session).toBe('sam')
  })

  it('follows sign-out in another tab', async () => {
    const { sync } = await signedIn()
    storage.removeItem(sync.ACCOUNT_HINT_KEY)
    win.dispatchEvent(storageEvent(sync.ACCOUNT_HINT_KEY, null))
    expect(sync.getAccountSnapshot().account).toBeNull()
  })
})

describe('start-up', () => {
  it('with a remembered session: checks /api/me, then pulls', async () => {
    const first = await load()
    await first.sync.signUp('sam', 'secret1')
    server.calls = []

    const { sync } = await load()
    expect(sync.getAccountSnapshot()).toMatchObject({ account: { username: 'sam' }, status: 'syncing', ready: false })
    sync.startAccountSync()
    await vi.advanceTimersByTimeAsync(0)
    expect(server.calls).toEqual(['GET /api/me', 'GET /api/progress'])
    expect(sync.getAccountSnapshot()).toMatchObject({ status: 'synced', ready: true })
  })

  it('an expired session falls back to local-only', async () => {
    const first = await load()
    await first.sync.signUp('sam', 'secret1')
    server.session = null
    const { sync } = await load()
    sync.startAccountSync()
    await vi.advanceTimersByTimeAsync(0)
    expect(sync.getAccountSnapshot()).toMatchObject({ account: null, status: 'local-only', ready: true })
  })
})

function answerShape(): Attempt {
  return {
    id: 'x',
    ts: 0,
    sessionId: 's',
    mode: 'practice',
    lessonId: 'L1',
    skillId: 'S1',
    seed: 1,
    difficulty: 1,
    correct: true,
    timeSec: 10,
    parts: [],
    stemSnapshot: '',
  }
}

describe('changePassword', () => {
  it('changes the password of the signed-in account; the new one works at sign-in', async () => {
    const { sync } = await load()
    await sync.signUp('sam_12', 'secret1')
    await sync.changePassword('secret1', 'better-secret')
    expect(server.accounts.get('sam_12')?.password).toBe('better-secret')
    expect(sync.getAccountSnapshot().account?.username).toBe('sam_12')
  })

  it('validates first, then maps server answers to friendly errors', async () => {
    const { sync } = await load()
    await expect(sync.changePassword('secret1', 'whatever1')).rejects.toMatchObject({ code: 'not_signed_in' })
    await sync.signUp('sam_12', 'secret1')
    server.calls = []
    await expect(sync.changePassword('', 'whatever1')).rejects.toMatchObject({ code: 'missing_current_password', field: 'current' })
    await expect(sync.changePassword('secret1', '123')).rejects.toMatchObject({ code: 'weak_password', field: 'password' })
    await expect(sync.changePassword('secret1', 'secret1')).rejects.toMatchObject({ code: 'same_password', field: 'password' })
    expect(server.calls).toEqual([])
    await expect(sync.changePassword('nope-nope', 'whatever1')).rejects.toMatchObject({
      code: 'wrong_current_password',
      field: 'current',
      message: 'Your current password doesn’t match.',
    })
    server.passwordRoute = false
    await expect(sync.changePassword('secret1', 'whatever1')).rejects.toMatchObject({ code: 'not_available' })
  })

  it('a lost session signs out locally', async () => {
    const { sync } = await load()
    await sync.signUp('sam_12', 'secret1')
    server.session = null
    await expect(sync.changePassword('secret1', 'whatever1')).rejects.toMatchObject({ code: 'not_signed_in' })
    expect(sync.getAccountSnapshot().account).toBeNull()
  })
})
