#!/usr/bin/env node
/**
 * Build the static site and publish it to GitHub Pages (https://<github-user>.github.io),
 * served at the custom domain in CUSTOM_DOMAIN below (PAGES_DOMAIN= to turn it off).
 *
 *   node scripts/deploy-pages.mjs          build and stage into ../deploy/site
 *   node scripts/deploy-pages.mjs --push   …then commit and push it to <user>/<user>.github.io
 *
 * The static build (VITE_STATIC_SITE=1) has no server of its own: "Report a mistake" is switched
 * off and every lesson plays its 720p file. The optional accounts/sync talk to the API host in
 * API_ORIGIN below (default https://api.stayonthetangent.ca, which must allow this site in its
 * CORS_ORIGINS); PAGES_API_ORIGIN= (empty) builds the account-less site instead. With --push,
 * the API host's /api/health must answer { ok: true } first. Only the built site and the lesson
 * media are published, never the source code.
 *
 * Needs: ../deploy/web-videos/<id>-720p.mp4 for every lesson video the site serves (each under
 * GitHub's 100 MiB file limit) and the GitHub CLI (`gh`) signed in. A lesson whose video was replaced
 * from the admin dashboard (lessons/video-overrides/) plays from the media host, so its old 720p file
 * is skipped ("skipped N replaced video(s)"; docs/REUPLOAD.md). Every new lesson video streams from
 * the media host too: the site is near the Pages size cap (src/content/mcv4u/generated.test.ts).
 *
 * Every page of the app (App.tsx's routes, filled in from the published lessons) gets a copy of
 * index.html at its address, so a direct load or a refresh answers 200 instead of 404.html's 404
 * (scripts/pages-site.ts says how GitHub Pages finds them).
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEPLOY = resolve(SITE, '..', 'deploy')
const BUILD = join(DEPLOY, 'build') // fresh static build
const OUT = join(DEPLOY, 'site') // the published repo (keeps its .git)
const WEB_VIDEOS = join(DEPLOY, 'web-videos')
const MAX_FILE_BYTES = 95 * 1024 * 1024 // GitHub rejects files over 100 MiB
// GitHub Pages: a published site may be at most 1 GB. Compared in bytes, with room to spare.
const MAX_SITE_BYTES = 990_000_000
const push = process.argv.includes('--push')
const win = process.platform === 'win32'

// The custom domain (DNS in Cloudflare points at GitHub Pages). Written on every deploy because
// each deploy replaces the whole repo, and GitHub reads the domain from this file.
const CUSTOM_DOMAIN = process.env.PAGES_DOMAIN ?? 'stayonthetangent.ca'
// The API host for the optional accounts (built in as VITE_API_ORIGIN). Empty: no accounts.
const API_ORIGIN = process.env.PAGES_API_ORIGIN ?? 'https://api.stayonthetangent.ca'
if (API_ORIGIN) {
  let origin = null
  try {
    origin = new URL(API_ORIGIN).origin
  } catch {
    // reported below
  }
  if (origin !== API_ORIGIN || !/^https?:\/\//.test(API_ORIGIN)) {
    throw new Error(`PAGES_API_ORIGIN must be a bare origin like https://api.example.com (no path or trailing slash), not ${API_ORIGIN}`)
  }
}

/** Refuses to go on unless the API host answers GET /api/health with { ok: true }. */
async function requireHealthyApi(origin) {
  const url = `${origin}/api/health`
  const instead = 'Fix the API host, or publish the account-less site: PAGES_API_ORIGIN= bash site/scripts/publish-committed.sh'
  let res
  let body
  try {
    res = await fetch(url, {
      headers: { Accept: 'application/json', ...(CUSTOM_DOMAIN ? { Origin: `https://${CUSTOM_DOMAIN}` } : {}) },
      signal: AbortSignal.timeout(15_000),
    })
    body = await res.json()
  } catch (err) {
    throw new Error(`refusing to push: ${url} did not answer with JSON (${err instanceof Error ? err.message : err}). ${instead}`)
  }
  if (!res.ok || body === null || typeof body !== 'object' || body.ok !== true) {
    throw new Error(`refusing to push: ${url} answered ${res.status} ${JSON.stringify(body)}, not { ok: true }. ${instead}`)
  }
  // Without CORS for the site's origin every account request from the live site fails.
  if (CUSTOM_DOMAIN && res.headers.get('access-control-allow-origin') !== `https://${CUSTOM_DOMAIN}`) {
    console.warn(`\nWARNING, CORS error: ${origin} does not allow https://${CUSTOM_DOMAIN} (check CORS_ORIGINS on the API host); accounts will not work from the site.`)
  }
}

// npx is a .cmd script on Windows and needs a shell; git and gh are real executables, so their
// arguments (e.g. the credential helper below) are passed through untouched.
function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { stdio: 'inherit', shell: win && cmd === 'npx', ...opts })
}
function capture(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', shell: win && cmd === 'npx', ...opts }).trim()
}

// 0. With --push, the API host must be up first: a host that is down fails here in seconds, not after the build.
if (push && API_ORIGIN) await requireHealthyApi(API_ORIGIN)

/**
 * The commit this build is made from, for the admin dashboard's "Course as of commit ..." line
 * (Replace a video bundles the course): `git rev-parse --short=12 HEAD`, the same form as
 * ops/oracle-vm/deploy.sh. publish-committed.sh builds a clean worktree of the commit; a tree with
 * changes under site/ (tracked or new) isn't that commit, so it records nothing ('').
 */
function buildCommit() {
  try {
    if (capture('git', ['status', '--porcelain', '--', '.'], { cwd: SITE }) !== '') return ''
    return capture('git', ['rev-parse', '--short=12', 'HEAD'], { cwd: SITE })
  } catch {
    return ''
  }
}

// 1. Type-check, then build the static site.
run('npx', ['tsc', '-b'], { cwd: SITE })
const COMMIT = buildCommit()
console.log(COMMIT ? `building commit ${COMMIT}` : 'building a tree with uncommitted changes (no commit recorded)')
run('npx', ['vite', 'build', '--outDir', BUILD, '--emptyOutDir'], {
  cwd: SITE,
  // VITE_BUILD_COMMIT: the admin dashboard (/admin) shows it; Vite exposes VITE_* variables
  env: { ...process.env, VITE_STATIC_SITE: '1', VITE_API_ORIGIN: API_ORIGIN, VITE_BUILD_COMMIT: COMMIT },
})

// 2. Replace the published folder's contents (but not its .git) with the new build.
mkdirSync(OUT, { recursive: true })
for (const entry of readdirSync(OUT)) if (entry !== '.git') rmSync(join(OUT, entry), { recursive: true, force: true })
cpSync(BUILD, OUT, { recursive: true })

// 3. Lesson media: 720p videos (from deploy/web-videos), posters, captions, and the home page ring's
// teasers, covers and cover atlas (made by scripts/make-teasers.mjs; its teasers.json stays in the
// repo). No demo files. Only the teasers and covers of the lessons this build shows with one
// (src/content/lessonMedia.ts, the rule make-teasers.mjs makes them by): a lesson whose video was
// replaced from the admin dashboard plays from the media host and shows its poster, so the teaser
// and cover made from its old video stay unpublished until make-teasers.mjs removes them.
const media = (sub) => join(OUT, 'media', sub)
for (const sub of ['videos', 'posters', 'captions', 'teasers', 'covers']) mkdirSync(media(sub), { recursive: true })
// Only the 720p files that this build's lessons point at: deploy/web-videos may also hold
// renders of lessons that aren't committed (published) yet, and those must not go public.
const lessonDir = join(SITE, 'src', 'content', 'mcv4u', 'lessons')
const lessonFiles = readdirSync(lessonDir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
const videos = new Map() // file name -> the lesson file that needs it
for (const file of lessonFiles) {
  const src = readFileSync(join(lessonDir, file), 'utf8')
  for (const m of src.matchAll(/srcSd:\s*'\/media\/videos\/([^']+)'/g)) videos.set(m[1], file)
}
// A lesson whose video was replaced from the admin dashboard (lessons/video-overrides/, written by
// media/pipeline/make_video_override.py) plays its new file from the media host, so the lesson
// file's own 720p copy is no longer published here. Each override's first lines carry a JSON header.
const overrideDir = join(lessonDir, 'video-overrides')
const OVERRIDE_TAG = '// tangent-video-override '
const overrideFiles = existsSync(overrideDir)
  ? readdirSync(overrideDir).filter((f) => f.endsWith('.ts') && f !== 'index.ts' && !f.endsWith('.test.ts'))
  : []
let skipped = 0
for (const file of overrideFiles) {
  const line = readFileSync(join(overrideDir, file), 'utf8')
    .split('\n', 5)
    .find((l) => l.startsWith(OVERRIDE_TAG))
  if (!line) throw new Error(`video-overrides/${file} has no "${OVERRIDE_TAG.trim()}" header line`)
  const head = JSON.parse(line.slice(OVERRIDE_TAG.length))
  const replaced = typeof head.replacesSrcSd === 'string' ? head.replacesSrcSd : ''
  if (replaced.startsWith('/media/videos/') && videos.delete(replaced.slice('/media/videos/'.length))) skipped++
}
console.log(`skipped ${skipped} replaced video(s)`)
if (videos.size === 0 && overrideFiles.length === 0) throw new Error('no lesson points at a 720p video')
for (const [name, file] of videos) {
  if (!existsSync(join(WEB_VIDEOS, name))) throw new Error(`missing ${name} (needed by ${file}): put it in ${WEB_VIDEOS}`)
  cpSync(join(WEB_VIDEOS, name), join(media('videos'), name))
}
for (const [sub, ext] of [['posters', '.jpg'], ['captions', '.vtt']]) {
  for (const f of readdirSync(join(SITE, 'media', sub))) {
    if (f.endsWith(ext) && !f.startsWith('demo')) cpSync(join(SITE, 'media', sub, f), join(media(sub), f))
  }
}
// The ring: the lessons as this build shows them (video overrides applied), read the way
// make-teasers.mjs reads them. A teaser or cover is published only for a stem in ringStems.
const { tsImport } = await import('tsx/esm/api')
const { allLessons, courses } = await tsImport('../src/content/index.ts', import.meta.url)
const { lessonMedia } = await tsImport('../src/content/lessonMedia.ts', import.meta.url)
const { appPagePaths, pageFiles, relativeUrls, routePatterns, sizeText } = await tsImport('./pages-site.ts', import.meta.url)
const ringStems = new Set()
for (const { lesson } of allLessons()) {
  const m = lessonMedia(lesson)
  if (m.teaser !== null) ringStems.add(m.stem)
}
const ringFiles = [...ringStems].flatMap((stem) => [['teasers', `${stem}.mp4`], ['covers', `${stem}.webp`]])
if (ringStems.size > 0) ringFiles.push(['covers', 'atlas.webp'], ['covers', 'atlas.json'])
const ringStale = [] // what make-teasers.mjs has to make again (the site is published without it, not refused)
for (const [sub, f] of ringFiles) {
  const from = join(SITE, 'media', sub, f)
  if (existsSync(from)) cpSync(from, join(media(sub), f))
  else ringStale.push(`${sub}/${f} missing`)
}
// The atlas has a cell for exactly these stems: after a replacement it still has the old video's
// cell (its old poster, published anyway) until make-teasers.mjs makes it again.
const atlasJson = join(SITE, 'media', 'covers', 'atlas.json')
if (ringStems.size > 0 && existsSync(atlasJson)) {
  const inAtlas = new Set((JSON.parse(readFileSync(atlasJson, 'utf8')).cells ?? []).map((c) => c.stem))
  if (inAtlas.size !== ringStems.size || [...ringStems].some((s) => !inAtlas.has(s))) ringStale.push('covers/atlas.json names other lessons')
}
const ringText = ringStale.length > 0 ? `; ring out of date, run node scripts/make-teasers.mjs and commit (${ringStale.join(', ')})` : ''
console.log(`ring: ${ringStems.size} teaser(s) and cover(s)${ringText}`)

// 4. GitHub Pages: serve files as-is, keep the site out of search, and answer every page of the app
// with the app. Pages has no rewrite for a single-page app: a path with no file gets 404.html with
// status 404, which the browser logs as an error. So index.html is written again at each page's
// address (`<path>.html` for /path and `<path>/index.html` for /path/; pages-site.ts has how Pages
// finds them). Any other path still gets 404.html, where the app shows "page not found".
writeFileSync(join(OUT, '.nojekyll'), '')
if (CUSTOM_DOMAIN) writeFileSync(join(OUT, 'CNAME'), `${CUSTOM_DOMAIN}\n`)
const noindex = '<meta name="robots" content="noindex, nofollow" />'
const index = readFileSync(join(OUT, 'index.html'), 'utf8').replace('<head>', `<head>\n    ${noindex}`)
if (!index.includes(noindex)) throw new Error('index.html has no <head> tag for the noindex line')
const relative = relativeUrls(index)
if (relative.length > 0) throw new Error(`index.html has links that do not start with / (${relative.join(', ')}): they break on pages in folders`)
writeFileSync(join(OUT, 'index.html'), index)
writeFileSync(join(OUT, '404.html'), index) // any other path: the app's "page not found"
writeFileSync(join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n')
const pagePaths = appPagePaths(routePatterns(readFileSync(join(SITE, 'src', 'App.tsx'), 'utf8')), courses)
for (const path of pagePaths) {
  for (const file of pageFiles(path)) {
    const to = join(OUT, ...file.split('/'))
    if (existsSync(to)) throw new Error(`the page ${path} would overwrite ${file}, which is already in the site`)
    mkdirSync(dirname(to), { recursive: true })
    writeFileSync(to, index)
  }
}

// 5. Nothing over GitHub's file limit, and the whole site under the Pages size cap.
let total = 0
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    if (entry === '.git') continue
    const p = join(dir, entry)
    const st = statSync(p)
    if (st.isDirectory()) walk(p)
    else {
      total += st.size
      if (st.size > MAX_FILE_BYTES) throw new Error(`${p} is ${sizeText(st.size)}, over the ${sizeText(MAX_FILE_BYTES)} file cap (GitHub rejects files over 100 MiB)`)
    }
  }
}
walk(OUT)
// (publish-committed.sh shows only lines matching Staged|->|Site:|rror|up-to-date; worker.py reads
// the byte count from the Staged line, so sizeText keeps it first: "N bytes, x MB, y MiB")
const accounts = API_ORIGIN ? `accounts on, API ${API_ORIGIN}` : 'accounts off'
// the skip count and a stale ring again here, since publish-committed.sh shows only this line of the log
const replacedText = skipped > 0 ? `; skipped ${skipped} replaced video(s)` : ''
console.log(`\nStaged ${OUT} (${sizeText(total)}; ${pagePaths.length} app pages; ${accounts}${replacedText}${ringText})`)
if (total > MAX_SITE_BYTES) {
  throw new Error(`the site is ${sizeText(total)}, over the ${sizeText(MAX_SITE_BYTES)} cap (GitHub Pages allows 1 GB): move videos to the media host`)
}

// 6. Publish.
if (push) {
  const user = capture('gh', ['api', 'user', '--jq', '.login'])
  const repo = `${user}.github.io`
  const remote = `https://github.com/${user}/${repo}.git`
  const git = (...args) => run('git', ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', ...args], { cwd: OUT })
  if (!existsSync(join(OUT, '.git'))) run('git', ['init', '-b', 'main'], { cwd: OUT })
  run('git', ['add', '-A'], { cwd: OUT })
  const changed = capture('git', ['status', '--porcelain'], { cwd: OUT })
  if (changed) {
    // GitHub's noreply address, so no personal email ends up in the public repo
    const id = capture('gh', ['api', 'user', '--jq', '.id'])
    const message = `Deploy ${new Date().toISOString()}`
    run('git', ['-c', `user.name=${user}`, '-c', `user.email=${id}+${user}@users.noreply.github.com`, 'commit', '-q', '-m', message], { cwd: OUT })
  }
  // a batch of new lesson videos is a few hundred MB: a bigger HTTP buffer avoids RPC/408 failures
  git('-c', 'http.postBuffer=524288000', 'push', '-f', remote, 'main')
  console.log(`\nPushed to ${remote}\nSite: https://${repo}/`)
}
