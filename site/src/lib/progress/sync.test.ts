import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayKey } from './dates'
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
  /** false = a server without the delete-account route (404) */
  deleteRoute = true
  /** lower-cased usernames on ADMIN_USERNAMES */
  admins = new Set<string>()
  /** true = a server that drops the first visit from what it stores (the live one until server/progress.ts keeps it) */
  dropsFirstVisit = false
  calls: string[] = []

  handle(method: string, path: string, headers: Record<string, string>, body: unknown): { status: number; body: unknown } {
    this.calls.push(`${method} ${path}`)
    if (method !== 'GET' && headers['Content-Type'] !== 'application/json') return { status: 415, body: { error: 'unsupported_media_type' } }
    const b = (body ?? {}) as Record<string, unknown>
    // like server/auth.ts: `admin: true` only for an admin, left out for everyone else
    const account = (key: string) => {
      const a = this.accounts.get(key)
      if (!a) return null
      return this.admins.has(key) ? { username: a.username, createdAt: a.createdAt, admin: true } : { username: a.username, createdAt: a.createdAt }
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
      case 'POST /api/auth/delete-account': {
        if (!this.deleteRoute) return { status: 404, body: { error: 'not_found' } }
        if (!this.session) return { status: 401, body: { error: 'unauthenticated' } }
        if (typeof b.password !== 'string') return { status: 400, body: { error: 'invalid_body' } }
        const acct = this.accounts.get(this.session)
        if (!acct || acct.password !== b.password) return { status: 403, body: { error: 'bad_credentials' } }
        if (this.admins.has(this.session)) return { status: 409, body: { error: 'admin_account' } }
        this.accounts.delete(this.session)
        this.progress.delete(this.session)
        this.session = null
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
        const state = structuredClone(b.state as ProgressState)
        if (this.dropsFirstVisit) delete state.firstVisit
        this.progress.set(this.session, { state, version })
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
    await expect(sync.signUp('sam', 'secret1')).rejects.toMatchObject({ message: 'That username is taken. Try another.' })
    server.online = false
    await expect(sync.signUp('newbie', 'secret1')).rejects.toMatchObject({ code: 'network' })
    expect(sync.getAccountSnapshot().account).toBeNull()
  })

  it('says a sign-up limit can mean a wait of up to an hour (not the few minutes of a sign-in lockout)', async () => {
    const { sync } = await load()
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429, headers: { 'Retry-After': '2700' } })))
    await expect(sync.signUp('newbie', 'secret1')).rejects.toMatchObject({
      code: 'signup_rate_limited',
      field: null,
      message: 'Too many new accounts right now. Try again later.',
    })
    expect(sync.getAccountSnapshot().account).toBeNull()
    // signing in keeps its own wording
    await expect(sync.signIn('newbie', 'secret1')).rejects.toMatchObject({ code: 'rate_limited', message: 'Too many tries. Wait a few minutes.' })
  })
})

describe('the first visit goes with the progress (Days active starts there on every device)', () => {
  it('a second device signed into the account takes the account’s earlier first visit, with no upload for it alone', async () => {
    // the first device: opened in February, an answer, then an account
    const february = new Date(2026, 1, 10, 9).getTime()
    vi.setSystemTime(february)
    const phone = await load()
    answer(phone.store, true)
    await phone.sync.signUp('sam', 'secret1')
    expect(server.stored('sam').state?.firstVisit).toBe(february)
    expect(phone.store.getProgress().firstVisit).toBe(february)

    // a new browser, first opened in November, signs in
    storage.clear()
    vi.setSystemTime(new Date(2026, 10, 4, 12))
    const laptop = await load()
    server.calls = []
    await laptop.sync.signIn('sam', 'secret1')
    expect(laptop.store.getProgress().firstVisit).toBe(february)
    // it has nothing new: the first visit is not sent on its own
    expect(server.count('PUT /api/progress')).toBe(0)
  })

  it('an earlier first visit on this device is kept here and goes up with the next upload', async () => {
    server.accounts.set('sam', { username: 'sam', password: 'secret1', createdAt: 1 })
    const november = new Date(2026, 10, 1, 12).getTime()
    server.pushFromElsewhere('sam', { schemaVersion: 1, deviceId: 'phone', updatedAt: november, videos: {}, attempts: [], sessions: [], skills: {}, firstVisit: november })
    const march = new Date(2026, 2, 3, 8).getTime()
    vi.setSystemTime(march)
    const { store, sync } = await load()
    vi.setSystemTime(new Date(2026, 10, 4, 12))
    await sync.signIn('sam', 'secret1')
    expect(store.getProgress().firstVisit).toBe(march)
    const a = answer(store, true)
    await vi.advanceTimersByTimeAsync(3_000)
    expect(attemptIds(server.stored('sam').state)).toEqual([a.id])
    expect(server.stored('sam').state?.firstVisit).toBe(march)
  })

  it('a server that drops it (the live one today): this device keeps its own, and nothing is sent or replaced again for it', async () => {
    server.dropsFirstVisit = true
    const february = new Date(2026, 1, 10, 9).getTime()
    vi.setSystemTime(february)
    const { store, sync } = await load()
    let replaced = 0
    store.subscribeChanges((source) => {
      if (source === 'replace') replaced += 1
    })
    answer(store, true)
    await sync.signUp('sam', 'secret1')
    expect(server.stored('sam').state).not.toHaveProperty('firstVisit')
    expect(store.getProgress().firstVisit).toBe(february)
    server.calls = []
    replaced = 0

    const pullOnFocus = async () => {
      await vi.advanceTimersByTimeAsync(61_000)
      win.dispatchEvent(new Event('focus'))
      await vi.advanceTimersByTimeAsync(0)
    }
    // pulls with nothing new: no upload and no replace, however often
    for (let i = 0; i < 3; i++) await pullOnFocus()
    expect(server.count('GET /api/progress')).toBe(3)
    expect(server.count('PUT /api/progress')).toBe(0)
    expect(replaced).toBe(0)

    // another device saves (without a first visit, as the server keeps it): merged in once, nothing sent back
    const theirs = { ...(server.stored('sam').state as ProgressState), deviceId: 'phone' }
    theirs.attempts = [...theirs.attempts, { ...answerShape(), id: 'from-phone', ts: Date.now() - 1_000 }]
    server.pushFromElsewhere('sam', theirs)
    await pullOnFocus()
    expect(attemptIds(store.getProgress())).toContain('from-phone')
    expect(store.getProgress().firstVisit).toBe(february)
    expect(server.count('PUT /api/progress')).toBe(0)
    expect(replaced).toBe(1)

    // a new answer here: one upload, then quiet again
    answer(store, true)
    await vi.advanceTimersByTimeAsync(3_000)
    expect(server.count('PUT /api/progress')).toBe(1)
    for (let i = 0; i < 2; i++) await pullOnFocus()
    expect(server.count('PUT /api/progress')).toBe(1)
    expect(replaced).toBe(1)
    expect(store.getProgress().firstVisit).toBe(february)
  })
})

describe('progress saved before the days a video was played on were kept (here and on the server)', () => {
  it('loads with each video’s last day, uploads that once, and then stays quiet', async () => {
    const apr1 = new Date(2026, 3, 1, 16).getTime()
    const saved = { lessonId: 'L1', maxWatchedSec: 300, watchedSec: 300, lastPositionSec: 300, durationSec: 600, completed: false, updatedAt: apr1 }
    const old = { schemaVersion: 1, deviceId: 'laptop', updatedAt: apr1, attempts: [], sessions: [], skills: {}, videos: { L1: saved } }
    server.accounts.set('sam', { username: 'sam', password: 'secret1', createdAt: 1 })
    server.session = 'sam'
    server.progress.set('sam', { state: structuredClone(old) as unknown as ProgressState, version: 4 })
    // this device synced that very copy before the release (its fingerprint had no days)
    storage.setItem('tangent.progress.v1', JSON.stringify(old))
    storage.setItem('tangent.account', JSON.stringify({ account: { username: 'sam', createdAt: 1 }, version: 4, syncedFp: 'fingerprint from before days were kept', deviceId: 'laptop' }))

    const { store, sync } = await load()
    sync.startAccountSync()
    await vi.advanceTimersByTimeAsync(0)
    expect(server.calls).toEqual(['GET /api/me', 'GET /api/progress', 'PUT /api/progress'])
    const lastDay = { [dayKey(apr1)]: { at: apr1, sec: 300, total: true } }
    expect(store.getProgress().videos.L1).toEqual({ ...saved, days: lastDay })
    expect(server.stored('sam')).toMatchObject({ version: 5, state: { videos: { L1: { ...saved, days: lastDay } } } })

    server.calls = []
    for (let i = 0; i < 3; i++) {
      await vi.advanceTimersByTimeAsync(61_000)
      win.dispatchEvent(new Event('focus'))
      await vi.advanceTimersByTimeAsync(0)
    }
    expect(server.calls).toEqual(['GET /api/progress', 'GET /api/progress', 'GET /api/progress'])
    expect(store.getProgress().videos.L1.days).toEqual(lastDay)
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

describe('the admin flag (account menu: Admin dashboard)', () => {
  const hintAccount = (sync: Sync) => (JSON.parse(storage.getItem(sync.ACCOUNT_HINT_KEY) ?? 'null') as { account?: unknown } | null)?.account

  async function signedInAsAdmin() {
    const ctx = await load()
    server.accounts.set('neel', { username: 'Neel', password: 'secret1', createdAt: 1 })
    server.admins.add('neel')
    await ctx.sync.signIn('Neel', 'secret1')
    server.calls = []
    return ctx
  }

  it('signing in as an admin keeps admin: true with the account, in the hint too', async () => {
    const { sync } = await signedInAsAdmin()
    expect(sync.getAccountSnapshot().account).toEqual({ username: 'Neel', createdAt: 1, admin: true })
    expect(hintAccount(sync)).toEqual({ username: 'Neel', createdAt: 1, admin: true })

    // the next page load shows it straight away, before GET /api/me answers
    const next = await load()
    expect(next.sync.getAccountSnapshot()).toMatchObject({ account: { username: 'Neel', admin: true }, ready: false })
  })

  it('a learner has no flag at all', async () => {
    const { sync } = await load()
    server.accounts.set('sam', { username: 'sam', password: 'secret1', createdAt: 1 })
    await sync.signIn('sam', 'secret1')
    expect(sync.getAccountSnapshot().account).toEqual({ username: 'sam', createdAt: 1 })
    expect(hintAccount(sync)).toEqual({ username: 'sam', createdAt: 1 })
  })

  it('GET /api/me on start-up refreshes it (taken off the list: the item goes)', async () => {
    await signedInAsAdmin()
    server.admins.delete('neel')
    const { sync } = await load()
    sync.startAccountSync()
    await vi.advanceTimersByTimeAsync(0)
    expect(server.calls[0]).toBe('GET /api/me')
    expect(sync.getAccountSnapshot()).toMatchObject({ ready: true })
    expect(sync.getAccountSnapshot().account).toEqual({ username: 'Neel', createdAt: 1 })
    expect(hintAccount(sync)).toEqual({ username: 'Neel', createdAt: 1 })
  })

  it('follows the flag when another tab refreshes the same session', async () => {
    const { sync } = await signedInAsAdmin()
    const hint = JSON.parse(storage.getItem(sync.ACCOUNT_HINT_KEY) ?? '{}') as Record<string, unknown>
    storage.setItem(sync.ACCOUNT_HINT_KEY, JSON.stringify({ ...hint, account: { username: 'Neel', createdAt: 1 } }))
    win.dispatchEvent(storageEvent(sync.ACCOUNT_HINT_KEY, storage.getItem(sync.ACCOUNT_HINT_KEY)))
    expect(sync.getAccountSnapshot().account).toEqual({ username: 'Neel', createdAt: 1 })
  })

  it('recheckSession: a session that ended signs out here; a live one refreshes the account', async () => {
    const { sync } = await signedInAsAdmin()
    server.admins.delete('neel')
    await sync.recheckSession()
    expect(server.calls[0]).toBe('GET /api/me')
    expect(sync.getAccountSnapshot().account).toEqual({ username: 'Neel', createdAt: 1 })

    server.session = null
    await sync.recheckSession()
    expect(sync.getAccountSnapshot()).toMatchObject({ account: null, status: 'local-only', ready: true })

    // signed out: nothing to check
    server.calls = []
    await sync.recheckSession()
    expect(server.calls).toEqual([])
  })

  it("setAccountAdmin: the admin gate's answer sets the flag here and in the hint, with no request", async () => {
    const { sync } = await signedInAsAdmin()
    const hintBefore = JSON.parse(storage.getItem(sync.ACCOUNT_HINT_KEY) ?? '{}') as Record<string, unknown>
    let notified = 0
    const unsubscribe = sync.subscribeAccount(() => notified++)

    // another account's answer changes nothing
    sync.setAccountAdmin('sam', false)
    expect(sync.getAccountSnapshot().account).toEqual({ username: 'Neel', createdAt: 1, admin: true })

    // taken off the list while the tab was open: the menu item goes (usernames are case-insensitive)
    sync.setAccountAdmin('neel', false)
    expect(sync.getAccountSnapshot().account).toEqual({ username: 'Neel', createdAt: 1 })
    expect(hintAccount(sync)).toEqual({ username: 'Neel', createdAt: 1 })
    // the rest of the hint (the sync state) is kept
    const hintAfter = JSON.parse(storage.getItem(sync.ACCOUNT_HINT_KEY) ?? '{}') as Record<string, unknown>
    expect({ ...hintAfter, account: null }).toEqual({ ...hintBefore, account: null })

    // a flag that already matches: nothing to tell anyone
    sync.setAccountAdmin('Neel', false)
    sync.setAccountAdmin('Neel', true)
    expect(sync.getAccountSnapshot().account).toEqual({ username: 'Neel', createdAt: 1, admin: true })
    expect(hintAccount(sync)).toEqual({ username: 'Neel', createdAt: 1, admin: true })
    expect(notified).toBe(2)
    expect(server.calls).toEqual([])
    unsubscribe()

    // the next page load starts from the saved flag
    sync.setAccountAdmin('Neel', false)
    const next = await load()
    expect(next.sync.getAccountSnapshot().account).toEqual({ username: 'Neel', createdAt: 1 })
  })

  it('setAccountAdmin signed out: nothing', async () => {
    const { sync } = await load()
    sync.setAccountAdmin('neel', true)
    expect(sync.getAccountSnapshot().account).toBeNull()
    expect(storage.getItem(sync.ACCOUNT_HINT_KEY)).toBeNull()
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

describe('deleteAccount', () => {
  /** Signed in as sam with one attempt saved on the server too. */
  async function signedInWithProgress() {
    const ctx = await load()
    const a = answer(ctx.store, true)
    await ctx.sync.signUp('sam', 'secret1')
    expect(attemptIds(server.stored('sam').state)).toEqual([a.id])
    server.calls = []
    return { ...ctx, a }
  }

  /** The session is untouched: same account, hint kept, and a new answer still syncs. */
  async function expectStillSignedIn({ store, sync }: { store: Store; sync: Sync }) {
    expect(sync.getAccountSnapshot().account?.username).toBe('sam')
    expect(storage.getItem(sync.ACCOUNT_HINT_KEY)).toContain('sam')
    expect(server.accounts.has('sam')).toBe(true)
    server.online = true
    const b = answer(store, false)
    await vi.advanceTimersByTimeAsync(sync.PUSH_DEBOUNCE_MS)
    expect(attemptIds(server.stored('sam').state)).toContain(b.id)
  }

  it('deletes the account on the server, ends the session here and keeps this browser’s progress', async () => {
    const { store, sync, a } = await signedInWithProgress()
    // a change waiting for its push when the delete starts
    const pending = answer(store, false)
    await sync.deleteAccount('secret1')

    expect(server.calls).toEqual(['POST /api/auth/delete-account'])
    expect(server.accounts.has('sam')).toBe(false)
    expect(server.progress.has('sam')).toBe(false)
    expect(server.session).toBeNull()
    expect(sync.getAccountSnapshot()).toMatchObject({ account: null, status: 'local-only', lastSyncedAt: null, ready: true })
    expect(storage.getItem(sync.ACCOUNT_HINT_KEY)).toBeNull()
    expect(storage.getItem(sync.PENDING_LOGOUT_KEY)).toBeNull()
    expect(attemptIds(store.getProgress())).toEqual([a.id, pending.id].sort())

    // the pending push was cancelled and nothing else is sent from now on
    answer(store, true)
    win.dispatchEvent(new Event('focus'))
    win.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(sync.RETRY_MAX_MS)
    expect(server.calls).toEqual(['POST /api/auth/delete-account'])
    expect(store.getProgress().attempts).toHaveLength(3)
  })

  it('a wrong password leaves everything as it was', async () => {
    const ctx = await signedInWithProgress()
    const err = await ctx.sync.deleteAccount('nope-nope').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(Error)
    expect(err).toMatchObject({ name: 'AccountError', code: 'wrong_password', field: 'password', message: 'That password doesn’t match.' })
    await expectStillSignedIn(ctx)
  })

  it('checks the password is filled in, and that someone is signed in, before calling the server', async () => {
    const ctx = await signedInWithProgress()
    await expect(ctx.sync.deleteAccount('')).rejects.toMatchObject({ code: 'missing_password', field: 'password', message: 'Enter your password.' })
    expect(server.calls).toEqual([])
    await expectStillSignedIn(ctx)

    storage.clear()
    const anon = await load()
    server.calls = []
    await expect(anon.sync.deleteAccount('secret1')).rejects.toMatchObject({ code: 'delete_not_signed_in' })
    expect(server.calls).toEqual([])
  })

  it('refuses an admin account and keeps it signed in', async () => {
    const ctx = await signedInWithProgress()
    server.admins.add('sam')
    await expect(ctx.sync.deleteAccount('secret1')).rejects.toMatchObject({
      code: 'admin_account',
      field: null,
      message: 'This account is an admin account, so it can’t be deleted here.',
    })
    await expectStillSignedIn(ctx)
  })

  it('too many tries: says so and keeps the session', async () => {
    const ctx = await signedInWithProgress()
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 })))
    await expect(ctx.sync.deleteAccount('secret1')).rejects.toMatchObject({ code: 'rate_limited', message: 'Too many tries. Wait a few minutes.' })
    expect(ctx.sync.getAccountSnapshot().account?.username).toBe('sam')
    expect(storage.getItem(ctx.sync.ACCOUNT_HINT_KEY)).toContain('sam')
  })

  /** The fake server answers everything except the delete, which `onDelete` handles (`forward` sends it on). */
  function interceptDelete(onDelete: (forward: () => Promise<Response>, init: RequestInit) => Promise<Response>) {
    const routed = globalThis.fetch
    vi.stubGlobal(
      'fetch',
      vi.fn((path: string, init: RequestInit) => (path === '/api/auth/delete-account' ? onDelete(() => routed(path, init), init) : routed(path, init))),
    )
  }

  it('offline: says it couldn’t tell, without claiming either way, and keeps the session', async () => {
    const ctx = await signedInWithProgress()
    server.online = false
    await expect(ctx.sync.deleteAccount('secret1')).rejects.toMatchObject({
      code: 'delete_unknown',
      field: null,
      message: 'We couldn’t tell if your account was deleted. Check your connection and try again.',
    })
    expect(storage.getItem(ctx.sync.PENDING_LOGOUT_KEY)).toBeNull()
    await expectStillSignedIn(ctx)
  })

  it('no answer while the session still exists: says it couldn’t tell and keeps the session', async () => {
    const ctx = await signedInWithProgress()
    // the connection drops before the server gets the request; the follow-up check still answers
    interceptDelete(() => Promise.reject(new TypeError('Failed to fetch')))
    await expect(ctx.sync.deleteAccount('secret1')).rejects.toMatchObject({ code: 'delete_unknown' })
    expect(server.calls).toEqual(['GET /api/me'])
    expect(storage.getItem(ctx.sync.PENDING_LOGOUT_KEY)).toBeNull()
    await expectStillSignedIn(ctx)
  })

  it('a timeout after the server deleted the account: signs out here, keeps progress and doesn’t claim either way', async () => {
    const { store, sync, a } = await signedInWithProgress()
    const { DEFAULT_TIMEOUT_MS } = await import('../api')
    interceptDelete(async (forward, init) => {
      await forward() // the server deletes the account...
      // ...but its answer never arrives
      return new Promise<Response>((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError')))
      })
    })
    const result = sync.deleteAccount('secret1').catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUT_MS)
    expect(await result).toMatchObject({
      code: 'delete_unknown_signed_out',
      field: null,
      message: 'You’re signed out on this device, and we couldn’t tell if your account was deleted. Sign in again to check.',
    })
    expect(server.accounts.has('sam')).toBe(false)
    expect(server.calls).toEqual(['POST /api/auth/delete-account', 'GET /api/me'])
    expect(sync.getAccountSnapshot()).toMatchObject({ account: null, status: 'local-only' })
    expect(storage.getItem(sync.ACCOUNT_HINT_KEY)).toBeNull()
    expect(attemptIds(store.getProgress())).toEqual([a.id])

    // nothing more is sent, and trying again doesn't claim anything either
    await expect(sync.deleteAccount('secret1')).rejects.toMatchObject({ code: 'delete_not_signed_in' })
    await vi.advanceTimersByTimeAsync(sync.RETRY_MAX_MS)
    expect(server.calls).toEqual(['POST /api/auth/delete-account', 'GET /api/me'])
  })

  it('a server without the route says it isn’t available yet and keeps the session', async () => {
    const ctx = await signedInWithProgress()
    server.deleteRoute = false
    await expect(ctx.sync.deleteAccount('secret1')).rejects.toMatchObject({ code: 'delete_not_available' })
    await expectStillSignedIn(ctx)
  })

  it('a session the server already ended (signed out, or deleted on another device) signs out here too, keeping progress', async () => {
    const { store, sync, a } = await signedInWithProgress()
    server.session = null
    await expect(sync.deleteAccount('secret1')).rejects.toMatchObject({
      code: 'delete_not_signed_in',
      message: 'You’re signed out on this device. Sign in again if you still want to delete your account.',
    })
    expect(server.accounts.has('sam')).toBe(true)
    expect(sync.getAccountSnapshot()).toMatchObject({ account: null, status: 'local-only' })
    expect(storage.getItem(sync.ACCOUNT_HINT_KEY)).toBeNull()
    expect(attemptIds(store.getProgress())).toEqual([a.id])
  })
})

describe('a new password takes 6 to 200 characters, counted as the server counts them', () => {
  it('signUp refuses one over 200 characters with its own message, before calling the server', async () => {
    const { sync } = await load()
    await expect(sync.signUp('sammy', 'Zq7' + 'x'.repeat(198))).rejects.toMatchObject({
      code: 'password_too_long',
      field: 'password',
      message: 'Use 200 characters or fewer.',
    })
    // an emoji is one character, as on the server: 3 are too few, 200 are fine
    const emoji = '\u{1F600}'
    await expect(sync.signUp('sammy', emoji.repeat(3))).rejects.toMatchObject({ code: 'weak_password', field: 'password' })
    expect(server.calls).toEqual([])
    await sync.signUp('sammy', emoji.repeat(200))
    expect(server.calls).toEqual(['POST /api/auth/signup', 'PUT /api/progress'])
  })

  it('changePassword refuses a new one over 200 characters, before calling the server', async () => {
    const { sync } = await load()
    await sync.signUp('sam_12', 'secret1')
    server.calls = []
    await expect(sync.changePassword('secret1', 'y'.repeat(201))).rejects.toMatchObject({
      code: 'password_too_long',
      field: 'password',
      message: 'Use 200 characters or fewer.',
    })
    expect(server.calls).toEqual([])
    await sync.changePassword('secret1', 'y'.repeat(200))
    expect(server.calls).toEqual(['POST /api/auth/password'])
  })

  it('signIn sends any password: one that long gets the server’s answer', async () => {
    const { sync } = await load()
    server.accounts.set('sam', { username: 'sam', password: 'secret1', createdAt: 1 })
    await expect(sync.signIn('sam', 'x'.repeat(201))).rejects.toMatchObject({ code: 'bad_credentials', message: 'Username or password doesn’t match.' })
    expect(server.calls).toEqual(['POST /api/auth/login'])
  })
})

describe('the final upload before a sign-out (the site asks first when it did not reach the account)', () => {
  async function signedIn() {
    const ctx = await load()
    await ctx.sync.signUp('sam', 'secret1')
    server.calls = []
    return ctx
  }
  const fetchMock = () => vi.mocked(globalThis.fetch)

  it('online: uploads what is waiting, answers synced and signs nobody out', async () => {
    const { store, sync } = await signedIn()
    const a = answer(store, true)
    await expect(sync.uploadBeforeSignOut()).resolves.toBe('synced')
    expect(server.calls).toEqual(['PUT /api/progress'])
    expect(attemptIds(server.stored('sam').state)).toEqual([a.id])
    expect(sync.getAccountSnapshot()).toMatchObject({ account: { username: 'sam' }, status: 'synced' })
    expect(server.session).toBe('sam')
  })

  it('nothing new since the last sync: answers synced without a request, even offline', async () => {
    const { store, sync } = await signedIn()
    answer(store, true)
    await vi.advanceTimersByTimeAsync(sync.PUSH_DEBOUNCE_MS)
    expect(server.count('PUT /api/progress')).toBe(1)
    server.online = false
    fetchMock().mockClear()
    await expect(sync.uploadBeforeSignOut()).resolves.toBe('synced')
    expect(fetchMock()).not.toHaveBeenCalled()
  })

  it('offline: answers unsynced and keeps the session, so staying signed in still syncs on reconnect', async () => {
    const { store, sync } = await signedIn()
    server.online = false
    const a = answer(store, true)
    await expect(sync.uploadBeforeSignOut()).resolves.toBe('unsynced')
    expect(sync.getAccountSnapshot()).toMatchObject({ account: { username: 'sam' }, status: 'offline' })
    expect(storage.getItem(sync.ACCOUNT_HINT_KEY)).toContain('sam')
    expect(attemptIds(server.stored('sam').state)).toEqual([])
    server.online = true
    win.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(attemptIds(server.stored('sam').state)).toEqual([a.id])
    await expect(sync.uploadBeforeSignOut()).resolves.toBe('synced')
  })

  it('what the question says is true: signing out anyway keeps it here, and the next sign-in here uploads it', async () => {
    const { store, sync } = await signedIn()
    server.online = false
    const a = answer(store, true)
    await expect(sync.uploadBeforeSignOut()).resolves.toBe('unsynced')
    await sync.signOut()
    expect(sync.getAccountSnapshot().account).toBeNull()
    expect(attemptIds(store.getProgress())).toEqual([a.id])
    expect(attemptIds(server.stored('sam').state)).toEqual([])
    server.online = true
    await sync.signIn('sam', 'secret1')
    expect(attemptIds(server.stored('sam').state)).toEqual([a.id])
  })

  it('no answer in time: answers unsynced after SIGN_OUT_FLUSH_MS, still signed in', async () => {
    const { store, sync } = await signedIn()
    answer(store, true)
    // the upload's request hangs until the api's own timeout aborts it
    fetchMock().mockImplementationOnce(
      (_input: URL | RequestInfo, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError')))
        }),
    )
    let found: string | null = null
    void sync.uploadBeforeSignOut().then((r) => {
      found = r
    })
    await vi.advanceTimersByTimeAsync(sync.SIGN_OUT_FLUSH_MS - 1)
    expect(found).toBeNull()
    await vi.advanceTimersByTimeAsync(1)
    expect(found).toBe('unsynced')
    expect(sync.getAccountSnapshot().account?.username).toBe('sam')
  })

  it('a session the server already ended, or nobody signed in: answers signed-out', async () => {
    const { store, sync } = await signedIn()
    server.session = null
    answer(store, true)
    await expect(sync.uploadBeforeSignOut()).resolves.toBe('signed-out')
    expect(sync.getAccountSnapshot().account).toBeNull()
    fetchMock().mockClear()
    await expect(sync.uploadBeforeSignOut()).resolves.toBe('signed-out')
    expect(fetchMock()).not.toHaveBeenCalled()
  })
})

describe('an account copy saved before bonus answers were kept apart (store.ts settleBonusAnswers)', () => {
  it('uploads the copy as this device reads it, so the server holds the same and the fingerprints match', async () => {
    const at = (min: number) => new Date(2026, 10, 1, 9, min).getTime()
    const attempt = (id: string, correct: boolean, min: number): Attempt => ({ ...answerShape(), id, ts: at(min), sessionId: 'old-set', correct })
    const attempts = [attempt('q1', true, 1), attempt('q2', true, 2), attempt('q3', false, 3), attempt('bonus', false, 4)]
    // the old way: the missed bonus question saved as one more of the set's answers (2 of 4)
    const set = { id: 'old-set', mode: 'practice', lessonId: 'L1', startedAt: at(0), finishedAt: at(5), total: 4, correct: 2, attemptIds: attempts.map((a) => a.id) }
    const old = { schemaVersion: 1, deviceId: 'old-laptop', updatedAt: at(5), videos: {}, attempts, sessions: [set], skills: {} }
    server.accounts.set('sam', { username: 'sam', password: 'secret1', createdAt: 1 })
    server.pushFromElsewhere('sam', old as unknown as ProgressState)

    const { store, sync } = await load()
    await sync.signIn('sam', 'secret1')
    // this device reads the set without its bonus answer, which stays in attempts (review, mistakes)
    const settled = { attemptIds: ['q1', 'q2', 'q3'], total: 3, correct: 2 }
    expect(store.getProgress().sessions.find((x) => x.id === 'old-set')).toMatchObject(settled)
    expect(attemptIds(store.getProgress())).toContain('bonus')
    // the server now holds the same, not the merge as it was made before reading it
    expect(server.count('PUT /api/progress')).toBe(1)
    const stored = server.stored('sam').state as ProgressState
    expect(stored.sessions.find((x) => x.id === 'old-set')).toMatchObject(settled)
    const { progressFingerprint } = await import('./fingerprint')
    const hint = JSON.parse(storage.getItem(sync.ACCOUNT_HINT_KEY) ?? 'null') as { syncedFp: string }
    expect(hint.syncedFp).toBe(progressFingerprint(store.getProgress()))
    expect(progressFingerprint(stored)).toBe(hint.syncedFp)

    // quiet from then on: pulls find nothing to send, and a sign-out finds nothing waiting
    server.calls = []
    for (let i = 0; i < 2; i++) {
      await vi.advanceTimersByTimeAsync(61_000)
      win.dispatchEvent(new Event('focus'))
      await vi.advanceTimersByTimeAsync(0)
    }
    expect(server.calls).toEqual(['GET /api/progress', 'GET /api/progress'])
    await expect(sync.uploadBeforeSignOut()).resolves.toBe('synced')
    expect(server.count('PUT /api/progress')).toBe(0)
  })
})
