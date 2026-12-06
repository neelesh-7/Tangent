/**
 * Loading a page's code, and the screens around it (simulations, Dec 5):
 * - a page opened offline kept failing after the connection came back, until a full reload, since
 *   React.lazy keeps a failed import: lazyRoute starts it over once the error screen has shown, with
 *   a fresh load once the server answers (Vite fetches a failed stylesheet or chunk only once per
 *   page load, so importing again in place would bring the page back without its styles);
 * - the error screen said "Something went wrong" for a page that simply didn't load: it now says
 *   the page couldn't load, to check the connection and try again;
 * - its Try again, offline, answered before the next frame, so its spinner never showed and a second
 *   press changed nothing on screen (simulations, Dec 6): it stays busy a moment (checkConnection);
 * - with that moment, a second press emptied the "Still no connection" line for 0.4 s and the footer
 *   jumped up and back (simulations, Dec 6): the line keeps its space while it checks;
 * - a deploy that removed the old chunks reloads the page, only when the server answers and at most
 *   once in a few minutes, so a chunk that fails on every load never loops;
 * - a slow first visit was a blank screen: index.html holds a loading line until the app renders;
 * - the footer showed in the lower third while a page's chunk loaded, then jumped away: the
 *   fallback is a full screen tall.
 * Rendered with react-dom's static renderers (no DOM).
 */
import { createElement, Suspense, type ComponentType, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { prerender } from 'react-dom/static'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import appSource from '../../App.tsx?raw'
import indexHtml from '../../../index.html?raw'
import indexCss from '../../index.css?raw'
import {
  checkConnection,
  CHUNK_RELOAD_KEY,
  isPageLoadError,
  lazyRoute,
  PageLoadError,
  RELOAD_GAP_MS,
  reloadForStaleChunk,
  retryFailedRoutes,
  type ReloadEnv,
  type RetryEnv,
  TRY_AGAIN_MIN_MS,
  watchChunkLoads,
} from './lazyRoute'
import { RouteError } from './RouteError'
import routeErrorSource from './RouteError.tsx?raw'

const EM_DASH = String.fromCharCode(0x2014)
const CHROME_OFFLINE = 'Failed to fetch dynamically imported module: https://site.test/assets/LessonPage-abc123.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Renders `node` to HTML, waiting for every lazy part; errors are collected, not thrown. */
async function prerendered(node: ReactNode): Promise<{ html: string; errors: unknown[] }> {
  const errors: unknown[] = []
  const { prelude } = await prerender(node, { onError: (e) => void errors.push(e) })
  return { html: await new Response(prelude).text(), errors }
}

/** A page's import that fails `failures` times, then loads. */
function flakyImport(failures: number) {
  const calls = { count: 0 }
  const load = async () => {
    calls.count += 1
    if (calls.count <= failures) throw new TypeError(CHROME_OFFLINE)
    return { default: () => createElement('h1', null, 'The Power Rule') }
  }
  return { load, calls }
}

const inSuspense = (Page: ComponentType) => createElement(Suspense, { fallback: createElement('p', null, 'loading') }, createElement(Page))

/** How a failed page starts over, recorded: whether the server answers, and the reloads asked for. */
function retryRecorder(reachable: boolean) {
  const state = { reachable, checks: 0, reloads: 0 }
  const env = (): RetryEnv => ({
    reachable: async () => {
      state.checks += 1
      return state.reachable
    },
    reload: () => void (state.reloads += 1),
  })
  return { state, env }
}

describe('lazyRoute', () => {
  it('starts a page over after a failed load, once the error screen has shown it: a fresh load once the server answers', async () => {
    const { load, calls } = flakyImport(1)
    const { state, env } = retryRecorder(false)
    const Page = lazyRoute(load, env)

    const offline = await prerendered(inSuspense(Page))
    expect(calls.count).toBe(1)
    expect(offline.html).not.toContain('The Power Rule')
    expect(offline.errors).toHaveLength(1)
    expect(offline.errors[0]).toBeInstanceOf(PageLoadError)
    expect((offline.errors[0] as Error).cause).toBeInstanceOf(TypeError)

    // until the error screen shows, the failure stands: nothing starts (React renders a failed
    // component once more before showing the error, and must not start a loop there)
    const again = await prerendered(inSuspense(Page))
    expect(again.html).not.toContain('The Power Rule')
    expect([calls.count, state.checks, state.reloads]).toEqual([1, 0, 0])

    // the error screen has shown it, and there is still no connection: the next visit fails at once,
    // with no reload (a reload offline would only show the browser's own offline page)
    retryFailedRoutes()
    const stillOffline = await prerendered(inSuspense(Page))
    expect(stillOffline.errors[0]).toBeInstanceOf(PageLoadError)
    expect([calls.count, state.checks, state.reloads]).toEqual([1, 1, 0])

    // back online: the visit after the error screen loads the page afresh (React.lazy never would).
    // A fresh load, never an import in place: Vite fetches a stylesheet or chunk that failed only
    // once per page load, so the page would come back without its styles.
    state.reachable = true
    retryFailedRoutes()
    expect(renderToStaticMarkup(inSuspense(Page))).toContain('loading')
    await vi.waitFor(() => expect(state.reloads).toBe(1))
    expect([calls.count, state.checks]).toEqual([1, 2])
  })

  it('leaves a page that loaded as it is', async () => {
    const { load, calls } = flakyImport(0)
    const { state, env } = retryRecorder(true)
    const Page = lazyRoute(load, env)
    expect((await prerendered(inSuspense(Page))).html).toContain('The Power Rule')
    retryFailedRoutes()
    expect((await prerendered(inSuspense(Page))).html).toContain('The Power Rule')
    expect([calls.count, state.checks, state.reloads]).toEqual([1, 0, 0])
  })

  it('is what App.tsx loads every page with (React.lazy keeps a failed import for good)', () => {
    const imports = appSource.match(/import\('\.\/pages\/\w+'\)/g) ?? []
    expect(imports.length).toBeGreaterThan(10)
    expect(appSource.match(/= lazyRoute\(\(\) => import\('\.\/pages\/\w+'\)\)/g)).toHaveLength(imports.length)
    expect(appSource).not.toMatch(/\blazy\(/)
    expect(appSource).toMatch(/^watchChunkLoads\(\)$/m)
  })
})

describe('isPageLoadError', () => {
  it('knows a page that did not load from a crash, in every browser', () => {
    expect(isPageLoadError(new PageLoadError(new TypeError(CHROME_OFFLINE)))).toBe(true)
    for (const message of [
      CHROME_OFFLINE,
      'error loading dynamically imported module: https://site.test/assets/x.js', // Firefox
      'Importing a module script failed.', // Safari
      'Unable to preload CSS for https://site.test/assets/MathText-Cf10xXFf.css', // Vite
    ]) {
      expect(isPageLoadError(new TypeError(message)), message).toBe(true)
    }
    expect(isPageLoadError(new Error('test crash'))).toBe(false)
    expect(isPageLoadError(new TypeError("Cannot read properties of undefined (reading 'id')"))).toBe(false)
    expect(isPageLoadError('Failed to fetch dynamically imported module')).toBe(false)
    expect(isPageLoadError(undefined)).toBe(false)
  })
})

describe('the reload for a chunk a deploy removed', () => {
  function env(over: Partial<ReloadEnv> = {}) {
    const map = new Map<string, string>()
    const reloads = { count: 0 }
    const clock = { t: Date.parse('2026-12-05T15:00:00Z') }
    const e: ReloadEnv = {
      storage: { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) },
      pathname: '/course/calculus-and-vectors/derivatives/power-rule',
      reachable: async () => true,
      reload: () => void (reloads.count += 1),
      now: () => clock.t,
      ...over,
    }
    return { env: e, map, reloads, clock }
  }

  it('reloads while the server answers, then not again for a few minutes', async () => {
    const { env: e, map, reloads, clock } = env()
    expect(await reloadForStaleChunk(e)).toBe(true)
    expect(reloads.count).toBe(1)
    expect(map.get(CHUNK_RELOAD_KEY)).toBe(String(clock.t))
    // the reloaded page fails too (a build missing a chunk): the error screen shows, no loop
    clock.t += 60_000
    expect(await reloadForStaleChunk(e)).toBe(false)
    expect(reloads.count).toBe(1)
    expect(RELOAD_GAP_MS).toBeGreaterThanOrEqual(2 * 60_000)
    // a later deploy, long after: it may reload again
    clock.t += RELOAD_GAP_MS
    expect(await reloadForStaleChunk(e)).toBe(true)
    expect(reloads.count).toBe(2)
  })

  it('never loops when a part inside a page fails on every load, though the page itself loads', async () => {
    const { env: e, map, reloads } = env()
    vi.stubGlobal('window', {
      sessionStorage: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) },
    })
    expect(await reloadForStaleChunk(e)).toBe(true)
    // after the reload the page's own chunk loads, then the part inside it fails again
    expect((await prerendered(inSuspense(lazyRoute(flakyImport(0).load)))).html).toContain('The Power Rule')
    expect(await reloadForStaleChunk(e)).toBe(false)
    expect(reloads.count).toBe(1)
  })

  it('never reloads offline, without storage to record it, or on the admin dashboard', async () => {
    const offline = env({ reachable: async () => false })
    expect(await reloadForStaleChunk(offline.env)).toBe(false)
    expect(offline.map.has(CHUNK_RELOAD_KEY)).toBe(false)
    expect(await reloadForStaleChunk(env({ storage: null }).env)).toBe(false)
    const throwing = env({
      storage: {
        getItem: () => {
          throw new Error('blocked')
        },
        setItem: () => {
          throw new Error('blocked')
        },
      },
    })
    expect(await reloadForStaleChunk(throwing.env)).toBe(false)
    for (const pathname of ['/admin', '/admin/']) {
      const admin = env({ pathname })
      expect(await reloadForStaleChunk(admin.env)).toBe(false)
      expect(admin.reloads.count).toBe(0)
    }
    expect(offline.reloads.count + throwing.reloads.count).toBe(0)
  })

  it('reloads only once when several chunks of a page fail together', async () => {
    const { env: e, reloads } = env()
    await Promise.all([reloadForStaleChunk(e), reloadForStaleChunk(e), reloadForStaleChunk(e)])
    expect(reloads.count).toBe(1)
  })

  it('listens for Vite’s vite:preloadError', async () => {
    const { env: e, reloads } = env()
    const target = new EventTarget()
    watchChunkLoads(target, () => e)
    target.dispatchEvent(new Event('vite:preloadError'))
    await vi.waitFor(() => expect(reloads.count).toBe(1))
  })
})

describe('the route error screen', () => {
  async function screen(error: unknown): Promise<{ html: string; text: string }> {
    const router = createMemoryRouter([
      {
        path: '/',
        loader: () => {
          throw error
        },
        element: createElement('div'),
        errorElement: createElement(RouteError),
      },
    ])
    for (let i = 0; i < 50 && !router.state.initialized; i++) await new Promise((r) => setTimeout(r, 10))
    const html = renderToStaticMarkup(createElement(RouterProvider, { router }))
    router.dispose()
    const text = html
      .replace(/<[^>]+>/g, ' ')
      .replace(/&#x27;/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
    return { html, text }
  }

  it('says a page that didn’t load couldn’t load, to check the connection and try again', async () => {
    for (const error of [new PageLoadError(new TypeError(CHROME_OFFLINE)), new TypeError(CHROME_OFFLINE)]) {
      const { html, text } = await screen(error)
      expect(/<h1[^>]*>([^<]*)<\/h1>/.exec(html)?.[1]).toBe('This page couldn’t load.')
      expect(text).toContain('Check your connection, then try again. Your progress is still saved on this device.')
      expect(html).toMatch(/<button [^>]*>.*Try again.*<\/button>/)
      // the line that says when the connection is still down is in the page from the start
      expect(html).toContain('role="status"')
      expect(html).toMatch(/<a [^>]*href="\/"[^>]*>.*Back to home<\/a>/)
      expect(html).toMatch(/<a [^>]*href="\/units"[^>]*>.*All units.*<\/a>/)
      expect(text).not.toContain('Something went wrong')
      expect(text).not.toContain('Reload the page')
      expect(text).not.toContain('dynamically imported')
      expect(text).not.toContain(EM_DASH)
    }
  })

  it('puts a keyboard user back on Try again when the check finds no connection (the button is disabled while it checks)', () => {
    expect(routeErrorSource).toMatch(/<Button ref=\{tryRef\} [^\n]*loading=\{checking\}/)
    expect(routeErrorSource).toMatch(/if \(stillOffline && \(document\.activeElement === null \|\| document\.activeElement === document\.body\)\) tryRef\.current\?\.focus\(\)/)
  })

  it('checks the connection with checkConnection, so the busy state and the cleared line are painted (simulations, Dec 6)', () => {
    const tryAgain = /const tryAgain = async \(\) => \{([\s\S]*?)\n {2}\}\n/.exec(routeErrorSource)?.[1] ?? ''
    expect(tryAgain).toMatch(/setChecking\(true\)\s+setStillOffline\(false\)[\s\S]*if \(await checkConnection\(\)\) \{/)
    expect(tryAgain).not.toContain('serverReachable')
    // the import from lazyRoute brings in checkConnection, not serverReachable (a comment may still name it)
    const lazyImport = /import \{([^}]*)\} from '\.\/lazyRoute'/.exec(routeErrorSource)?.[1] ?? ''
    expect(lazyImport).toContain('checkConnection')
    expect(lazyImport).not.toContain('serverReachable')
  })

  it('keeps the status line’s space while a second Try again checks, so the footer stays put (simulations, Dec 6)', () => {
    const tryAgain = /const tryAgain = async \(\) => \{([\s\S]*?)\n {2}\}\n/.exec(routeErrorSource)?.[1] ?? ''
    // the line's height is held in the same update that empties it (0 when it hasn't shown yet), read
    // exactly: it is fractional (text-body at line-height 1.35), and offsetHeight rounds it, which
    // still moved the footer a fraction of a pixel...
    expect(tryAgain).toMatch(/setHeldHeight\(statusRef\.current\?\.getBoundingClientRect\(\)\.height \?\? 0\)\s+setChecking\(true\)\s+setStillOffline\(false\)/)
    expect(tryAgain).not.toMatch(/offsetHeight|clientHeight|Math\.(round|floor|ceil)/)
    // ...and let go in the same update that brings it back
    expect(tryAgain).toMatch(/setChecking\(false\)\s+setStillOffline\(true\)\s+setHeldHeight\(0\)\s*$/)
    const lines = routeErrorSource.split(/\r?\n/)
    const at = lines.findIndex((line) => line.includes('role="status"'))
    const tag = lines[at] ?? ''
    expect(tag).toMatch(/<p ref=\{statusRef\} role="status" /)
    expect(tag).toContain('style={heldHeight > 0 ? { minHeight: heldHeight } : undefined}')
    // the text itself still goes while it checks, so a screen reader hears it again when it comes back
    // (hiding it instead would change nothing a live region announces)
    expect(lines[at + 1]?.trim()).toBe('{stillOffline ? \'Still no connection. Try again once you’re back online.\' : null}')
    expect(tag).not.toMatch(/invisible|hidden|opacity/)
  })

  it('still calls a crash a crash', async () => {
    const { html, text } = await screen(new Error('test crash'))
    expect(/<h1[^>]*>([^<]*)<\/h1>/.exec(html)?.[1]).toBe('Something went wrong on this page.')
    expect(text).toContain('Reload the page')
    expect(text).not.toContain('couldn’t load')
  })
})

describe('checkConnection (Try again on the error screen)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  /** Starts a check, recording its answer as it comes. */
  function started(check: Promise<boolean>) {
    const result: { answer?: boolean } = {}
    void check.then((ok) => (result.answer = ok))
    return result
  }

  it('stays busy a moment when the browser already knows it is offline, with no request made', async () => {
    vi.useFakeTimers()
    const fetches = vi.fn(async () => new Response(null))
    vi.stubGlobal('navigator', { onLine: false })
    vi.stubGlobal('fetch', fetches)
    expect(TRY_AGAIN_MIN_MS).toBeGreaterThanOrEqual(300)
    expect(TRY_AGAIN_MIN_MS).toBeLessThanOrEqual(1000)
    const check = started(checkConnection())
    // a few frames in, the spinner is still up: before, the answer came within the same task
    await vi.advanceTimersByTimeAsync(TRY_AGAIN_MIN_MS - 1)
    expect(check.answer).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1)
    expect(check.answer).toBe(false)
    expect(fetches).not.toHaveBeenCalled()
  })

  it('counts the check itself toward that moment, so a slow answer is never made longer', async () => {
    vi.useFakeTimers()
    const check = started(checkConnection(400, () => new Promise((resolve) => setTimeout(() => resolve(false), 1200))))
    await vi.advanceTimersByTimeAsync(1199)
    expect(check.answer).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1)
    expect(check.answer).toBe(false)
  })

  it('answers at once when the server answers, since the page then reloads', async () => {
    vi.useFakeTimers()
    const check = started(checkConnection(400, async () => true))
    await vi.advanceTimersByTimeAsync(0)
    expect(check.answer).toBe(true)
  })
})

describe('the first visit on a slow connection', () => {
  const style = /<style>([\s\S]*?)<\/style>/.exec(indexHtml)?.[1] ?? ''
  const rule = /\.tg-boot \{([^}]*)\}/.exec(style)?.[1] ?? ''

  it('shows a loading line in #root until the app’s first render replaces it', () => {
    expect(indexHtml).toContain('<div id="root"><p class="tg-boot" role="status">Loading Tangent…</p></div>')
    expect(indexHtml).not.toContain(EM_DASH)
  })

  it('fades it in only after a moment, in the theme’s colours, fixed so nothing moves when it goes', () => {
    expect(rule).toContain('position: fixed;')
    expect(rule).toContain('pointer-events: none;')
    expect(rule).toContain('opacity: 0;')
    expect(rule).toMatch(/color: var\(--color-muted\b/)
    const delay = /animation: tg-boot-in [\d.]+s [\w-]+ ([\d.]+)s forwards;/.exec(rule)?.[1]
    expect(Number(delay)).toBeGreaterThanOrEqual(0.4)
    expect(style).toMatch(/@keyframes tg-boot-in \{\s*to \{\s*opacity: 1;/)
  })

  it('hides it when JavaScript is off (the noscript message says why instead)', () => {
    expect(indexHtml).toMatch(/<noscript>\s*<style>\s*\.tg-boot \{\s*display: none;\s*\}\s*<\/style>/)
  })
})

describe('the fallback while a page’s chunk loads', () => {
  it('is a full screen tall, so the footer waits below the fold', () => {
    const block = /\.page-loading \{([^}]*)\}/.exec(indexCss)?.[1] ?? ''
    expect(block).toContain('min-height: 100dvh;')
    expect(block).not.toContain('50vh')
    expect(appSource).toContain('<Suspense fallback={<div className="page-loading" aria-busy="true" />}>')
  })
})
