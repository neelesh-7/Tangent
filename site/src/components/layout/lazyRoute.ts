/**
 * Loading a route's page (App.tsx). Every page is its own chunk, fetched the first time it opens,
 * and two things can stop that fetch. This module gets the student past both.
 *
 * - The connection dropped. React.lazy keeps a failed import and throws it again on every later
 *   render, so the page stayed broken after the connection came back, until a full reload
 *   (simulations, Dec 5). lazyRoute() starts the page over on the next visit, once the route error
 *   screen has shown the failure (RouteError calls retryFailedRoutes). Not sooner: React renders a
 *   component that threw once more before it shows the error, and a new attempt there would fail
 *   and start again in a loop while offline. Starting over is a fresh load of the page, once the
 *   server answers. Importing again in place can't bring everything back: Vite's preload helper
 *   fetches each stylesheet and chunk a page needs only once per page load, even when that fetch
 *   failed (vite/dist/node/chunks/node.js, preloadOnce), so the page would come back without its
 *   styles, and a browser may keep a failed module too.
 * - A deploy replaced the chunks while the tab was open, so the old files are gone. Vite then fires
 *   vite:preloadError, and watchChunkLoads() reloads the page to pick up the new build: only when
 *   the server answers (offline, a reload would only show the browser's offline page), never on the
 *   admin dashboard (it handles its own pages), and at most once in RELOAD_GAP_MS (sessionStorage),
 *   so a build that is missing a chunk never reloads in a loop, even when the chunk that fails is a
 *   part inside a page that itself loads fine.
 *
 * RouteError tells a failed load (isPageLoadError) from a crash: it says the page couldn't load,
 * to check the connection and try again, and its Try again reloads once the server answers
 * (checkConnection, which stays busy a moment when it finds no connection).
 */
import { createElement, lazy, type ComponentType } from 'react'

/** A page's code that didn't arrive (offline, or a chunk a deploy removed). `cause` is the browser's own error. */
export class PageLoadError extends Error {
  constructor(cause: unknown) {
    super('The page code could not load', { cause })
    this.name = 'PageLoadError'
  }
}

/**
 * The browsers' words for a module or stylesheet that didn't load (Chrome, Firefox, Safari, and
 * Vite's CSS preload), for a load that didn't go through lazyRoute: a lazy part inside a page.
 */
const LOAD_FAILED = /dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (?:CSS )?chunk \S+ failed/i

/** True when the route error is code that didn't load, not a crash. */
export function isPageLoadError(error: unknown): boolean {
  if (error instanceof PageLoadError) return true
  return error instanceof Error && LOAD_FAILED.test(error.message)
}

/**
 * True when the site's server answers at all (any status): the connection works. False when the
 * browser knows it is offline, when the request fails, or after `timeoutMs`.
 */
export async function serverReachable(timeoutMs = 8000): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    await fetch(window.location.href, { method: 'HEAD', cache: 'no-store', signal: controller.signal })
    return true
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/** The shortest time Try again on the route error screen stays busy before it says there is still no connection. */
export const TRY_AGAIN_MIN_MS = 400

/**
 * Try again on the route error screen (RouteError): true when the server answers (serverReachable).
 * A false comes no sooner than `minMs` after the press, counting the check itself. The browser often
 * knows at once that it is offline, and a busy state that ends before the next frame is never
 * painted: the spinner never showed, and a second press changed nothing on screen (simulations,
 * Dec 6). A true comes at once, since the page then reloads and the spinner stays until it does.
 */
export async function checkConnection(minMs = TRY_AGAIN_MIN_MS, reachable: () => Promise<boolean> = () => serverReachable()): Promise<boolean> {
  const shortest = new Promise<void>((resolve) => setTimeout(resolve, minMs))
  if (await reachable()) return true
  await shortest
  return false
}

// ---------------------------------------------------------------------------
// A page that didn't load: start it over on the next visit
// ---------------------------------------------------------------------------

/** How a page that didn't load starts over (tests pass their own). */
export interface RetryEnv {
  reachable: () => Promise<boolean>
  /** loads the current address afresh: the router has already moved to the page being opened */
  reload: () => void
}

function browserRetry(): RetryEnv {
  return { reachable: () => serverReachable(), reload: () => window.location.reload() }
}

/**
 * A fresh load of the page once the server answers: every file the page needs is fetched again.
 * Still offline, it fails at once (the error screen shows again, and the visit after that tries
 * again). It never resolves when it reloads: the spinner stays until the new page arrives.
 */
async function loadAfresh(env: RetryEnv): Promise<never> {
  if (!(await env.reachable())) throw new Error('Still no connection')
  env.reload()
  return new Promise<never>(() => {})
}

/** The routes whose last attempt failed, each with the way to start it over. */
const failedRoutes = new Set<() => void>()

/**
 * React.lazy for a route's page that can start over after a failure: the failure stays (and is
 * thrown as a PageLoadError) until retryFailedRoutes() runs, then the next render loads the page
 * afresh (loadAfresh). `retry` is for tests.
 */
export function lazyRoute(load: () => Promise<{ default: ComponentType }>, retry: () => RetryEnv = browserRetry): ComponentType {
  let current = lazy<ComponentType>(() => load().catch(failed))

  function failed(error: unknown): never {
    failedRoutes.add(startOver)
    throw new PageLoadError(error)
  }
  function startOver() {
    current = lazy<ComponentType>(() => loadAfresh(retry()).catch(failed))
  }
  function RoutePage() {
    return createElement(current)
  }
  return RoutePage
}

/** Lets every route whose last attempt failed start over the next time it renders. RouteError calls it once it shows. */
export function retryFailedRoutes(): void {
  for (const startOver of failedRoutes) startOver()
  failedRoutes.clear()
}

// ---------------------------------------------------------------------------
// A deploy replaced the chunks: reload, at most once in a while
// ---------------------------------------------------------------------------

/** sessionStorage: when the page last reloaded by itself for a chunk that failed (ms epoch). */
export const CHUNK_RELOAD_KEY = 'tangent.chunkReload'

/**
 * No second automatic reload within this time of the last one. Long enough that a chunk that fails
 * on every load (a broken build, or a part inside a page the network keeps refusing) shows the error
 * screen instead of reloading again; the new build a reload picks up has every chunk it names.
 */
export const RELOAD_GAP_MS = 5 * 60_000

function sessionStore(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/** What the reload needs from the browser (tests pass their own). */
export interface ReloadEnv {
  /** sessionStorage, or null when the browser blocks it */
  storage: Pick<Storage, 'getItem' | 'setItem'> | null
  /** the current path ('/admin' never reloads) */
  pathname: string
  reachable: () => Promise<boolean>
  reload: () => void
  now: () => number
}

function browserEnv(): ReloadEnv {
  return {
    storage: sessionStore(),
    pathname: window.location.pathname,
    reachable: () => serverReachable(),
    reload: () => window.location.reload(),
    now: () => Date.now(),
  }
}

/** True when the page reloaded by itself less than RELOAD_GAP_MS ago, or when that can't be known. */
const reloadedLately = (env: ReloadEnv): boolean => {
  try {
    if (env.storage === null) return true
    const last = env.storage.getItem(CHUNK_RELOAD_KEY)
    if (last === null) return false
    const since = env.now() - Number(last)
    return !(since >= RELOAD_GAP_MS)
  } catch {
    return true
  }
}

/**
 * After a chunk failed to load: reload the page when the server answers and it hasn't reloaded by
 * itself in the last RELOAD_GAP_MS. Without storage to record it, it never reloads (no loop can
 * start). Resolves to whether it reloaded. Exported for tests.
 */
export async function reloadForStaleChunk(env: ReloadEnv = browserEnv()): Promise<boolean> {
  if (/^\/admin(?:\/|$)/.test(env.pathname)) return false
  if (reloadedLately(env)) return false
  if (!(await env.reachable())) return false
  // several chunks of one page can fail at once: only the first to get here reloads
  if (reloadedLately(env)) return false
  try {
    env.storage?.setItem(CHUNK_RELOAD_KEY, String(env.now()))
  } catch {
    return false
  }
  env.reload()
  return true
}

/** Reloads, at most once in RELOAD_GAP_MS, for a chunk a deploy removed (Vite's vite:preloadError). Once, at startup (App.tsx). */
export function watchChunkLoads(target: EventTarget = window, env?: () => ReloadEnv): void {
  target.addEventListener('vite:preloadError', () => {
    void reloadForStaleChunk(env ? env() : browserEnv())
  })
}
