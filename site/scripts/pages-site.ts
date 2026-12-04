/**
 * Helpers for scripts/deploy-pages.mjs, kept in their own file so the site's tests can check them
 * (src/content/mcv4u/generated.test.ts).
 *
 * The app's pages on GitHub Pages. Pages has no rewrite rule for a single-page app: a path with no
 * file is answered by 404.html with status 404, and the browser logs that status as an error in the
 * console. So the deploy writes the app's index.html again at the address of every page of the app.
 * How GitHub Pages finds a file: its docs do not say, so this was checked on Dec 4 2026 with plain
 * GET requests to this site (/index, /index/, /index?a=b, /media, /robots) and to public Pages
 * sites that have a page and a folder of the same name (examples.html and examples/; both.html and
 * both/index.html at slorber.github.io/trailing-slash-guide):
 *   /units        serves units.html with 200 and no redirect, even when a folder units/ (with or
 *                 without an index.html) exists too
 *   /units?a=b    the same: the query does not change which file is served
 *   /units/       serves units/index.html; with no units/index.html it is a 404, even with units.html
 *   /units        with no units.html but a folder units/: a 301 redirect to /units/
 *   only .html is added: /robots is a 404 although robots.txt exists
 * So each page gets two files, `<path>.html` and `<path>/index.html`, and both addresses answer 200
 * with no redirect. Every link in index.html starts with / (relativeUrls checks it), so the page
 * works at any depth. Any other path still gets 404.html: the app's "page not found".
 */

/** What the address list needs from the content registry: its published courses (`courses`). */
export interface PagesCourse {
  slug: string
  units: readonly { slug: string; lessons: readonly { slug: string }[] }[]
}

type Level = 'course' | 'unit' | 'lesson'

/**
 * The route parameters of App.tsx and the slug each one takes. Addresses use slugs, never ids
 * (`paths` in src/components/course/courseHelpers.ts). A route with any other parameter stops the
 * deploy until it is added here, so no page of the app is left answering 404.
 */
const PARAMS: Readonly<Record<string, Level>> = {
  courseSlug: 'course',
  courseId: 'course',
  unitSlug: 'unit',
  unitId: 'unit',
  lessonSlug: 'lesson',
  lessonId: 'lesson',
}

const DEPTH: Readonly<Record<Level, number>> = { course: 1, unit: 2, lesson: 3 }

/** The route patterns of App.tsx's route table, in order: each `path: '...'`. */
export function routePatterns(appSource: string): string[] {
  const found = [...appSource.matchAll(/\bpath:\s*(['"])(.*?)\1/g)].map((m) => m[2])
  const all = appSource.match(/\bpath:/g)?.length ?? 0
  if (found.length !== all) throw new Error(`App.tsx has ${all} route paths but only ${found.length} are plain quoted strings`)
  return found
}

type Place = Record<Level, string>

/** Every course, unit or lesson of the published courses, with the slugs of what it sits in. */
function places(courses: readonly PagesCourse[], level: Level): Place[] {
  const out: Place[] = []
  for (const c of courses) {
    if (level === 'course') {
      out.push({ course: c.slug, unit: '', lesson: '' })
      continue
    }
    for (const u of c.units) {
      if (level === 'unit') {
        out.push({ course: c.slug, unit: u.slug, lesson: '' })
        continue
      }
      for (const l of u.lessons) out.push({ course: c.slug, unit: u.slug, lesson: l.slug })
    }
  }
  return out
}

/** One part of an address that is also a file or folder name: letters, digits, '-', '_', '.' and '~'. */
const SAFE_PART = /^[A-Za-z0-9._~-]+$/

/**
 * Routes App.tsx used to have, whose addresses one of its redirect routes (ending in '/*') still
 * catches: the mastery challenge was /challenge/<course> from Nov 6 until the Nov 28 redesign. Old
 * links to them get a page too, so they answer 200 and then redirect.
 */
const OLD_ROUTES: readonly string[] = ['/challenge/:courseId']

/**
 * The address of every page of the app: App.tsx's routes, each parameter filled in with the slugs of
 * the published courses, units and lessons, so a new lesson gets its pages on the next deploy.
 * Left out: '/' (index.html serves it) and '*' ("page not found", which 404.html serves). A route
 * ending in '/*' (old addresses that redirect) gets its own address and those of OLD_ROUTES under it.
 */
export function appPagePaths(patterns: readonly string[], courses: readonly PagesCourse[]): string[] {
  const out = new Set<string>()
  const routes = patterns.flatMap((pattern) => {
    if (!pattern.endsWith('/*')) return [{ pattern, route: pattern }]
    const base = pattern.slice(0, -2)
    return [{ pattern, route: base }, ...OLD_ROUTES.filter((old) => old.startsWith(`${base}/`)).map((old) => ({ pattern, route: old }))]
  })
  for (const { pattern, route } of routes) {
    if (pattern === '*' || pattern === '/') continue
    if (!route.startsWith('/') || route.endsWith('/') || /[*?]/.test(route)) {
      throw new Error(`App.tsx route ${pattern}: scripts/pages-site.ts cannot list its addresses`)
    }
    const parts = route.slice(1).split('/')
    let level: Level | null = null
    for (const part of parts) {
      if (!part.startsWith(':')) continue
      const name = part.slice(1)
      if (!Object.hasOwn(PARAMS, name)) {
        throw new Error(`App.tsx route ${pattern}: add :${name} to PARAMS in scripts/pages-site.ts, so its pages answer 200 on GitHub Pages`)
      }
      if (level === null || DEPTH[PARAMS[name]] > DEPTH[level]) level = PARAMS[name]
    }
    const fill: Place[] = level === null ? [{ course: '', unit: '', lesson: '' }] : places(courses, level)
    for (const place of fill) {
      const filled = parts.map((part) => (part.startsWith(':') ? place[PARAMS[part.slice(1)]] : part))
      for (const part of filled) {
        if (!SAFE_PART.test(part) || part === '.' || part === '..') {
          throw new Error(`App.tsx route ${pattern}: '${part}' cannot be part of a page address (only letters, digits, - _ . ~)`)
        }
      }
      out.add(`/${filled.join('/')}`)
    }
  }
  return [...out]
}

/** The two files that answer a page's address on GitHub Pages: `/units` (units.html) and `/units/` (units/index.html). */
export function pageFiles(path: string): [string, string] {
  const rel = path.replace(/^\/+/, '')
  if (rel === '' || rel.endsWith('/')) throw new Error(`no page files for the address '${path}'`)
  return [`${rel}.html`, `${rel}/index.html`]
}

/**
 * The src and href values in an HTML page that do not start with '/', 'http:', 'https:', 'data:' or
 * '#'. The app's pages sit in folders (/course/.../lesson), where a relative link would point inside
 * that folder, so index.html must have none.
 */
export function relativeUrls(html: string): string[] {
  return [...html.matchAll(/\s(?:src|href)\s*=\s*["']([^"']*)["']/g)]
    .map((m) => m[1])
    .filter((url) => !/^(?:\/|https?:|data:|#)/i.test(url))
}

/**
 * A size for the deploy log: the exact byte count first (media/pipeline/worker.py reads it from the
 * "Staged" line with `Staged .*?\(([\d,]+) bytes`), then megabytes (MB, 1,000,000 bytes) and
 * mebibytes (MiB, 1,048,576 bytes).
 */
export function sizeText(bytes: number): string {
  return `${bytes.toLocaleString('en-US')} bytes, ${(bytes / 1_000_000).toFixed(1)} MB, ${(bytes / 1_048_576).toFixed(1)} MiB`
}
