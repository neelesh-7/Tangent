#!/usr/bin/env node
/**
 * Build the static site and publish it to GitHub Pages (https://<github-user>.github.io),
 * served at the custom domain in CUSTOM_DOMAIN below (PAGES_DOMAIN= to turn it off).
 *
 *   node scripts/deploy-pages.mjs          build and stage into ../deploy/site
 *   node scripts/deploy-pages.mjs --push   …then commit and push it to <user>/<user>.github.io
 *
 * The static build (VITE_STATIC_SITE=1) has no server: the optional accounts/sync and
 * "Report a mistake" are switched off, and every lesson plays its 720p file. Only the built
 * site and the lesson media are published — never the source code.
 *
 * Needs: ../deploy/web-videos/<id>-720p.mp4 for every lesson video (each under GitHub's
 * 100 MB file limit) and the GitHub CLI (`gh`) signed in.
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
const MAX_FILE_BYTES = 95 * 1024 * 1024 // GitHub rejects files over 100 MB
const push = process.argv.includes('--push')
const win = process.platform === 'win32'

// npx is a .cmd script on Windows and needs a shell; git and gh are real executables, so their
// arguments (e.g. the credential helper below) are passed through untouched.
function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { stdio: 'inherit', shell: win && cmd === 'npx', ...opts })
}
function capture(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', shell: win && cmd === 'npx', ...opts }).trim()
}

// 1. Type-check, then build the static site.
run('npx', ['tsc', '-b'], { cwd: SITE })
run('npx', ['vite', 'build', '--outDir', BUILD, '--emptyOutDir'], { cwd: SITE, env: { ...process.env, VITE_STATIC_SITE: '1' } })

// 2. Replace the published folder's contents (but not its .git) with the new build.
mkdirSync(OUT, { recursive: true })
for (const entry of readdirSync(OUT)) if (entry !== '.git') rmSync(join(OUT, entry), { recursive: true, force: true })
cpSync(BUILD, OUT, { recursive: true })

// 3. Lesson media: 720p videos (from deploy/web-videos), posters and captions. No demo files.
const media = (sub) => join(OUT, 'media', sub)
for (const sub of ['videos', 'posters', 'captions']) mkdirSync(media(sub), { recursive: true })
// Only the 720p files that this build's lessons point at: deploy/web-videos may also hold
// renders of lessons that aren't committed (published) yet, and those must not go public.
const lessonDir = join(SITE, 'src', 'content', 'mcv4u', 'lessons')
const lessonFiles = readdirSync(lessonDir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
const videos = new Map() // file name -> the lesson file that needs it
for (const file of lessonFiles) {
  const src = readFileSync(join(lessonDir, file), 'utf8')
  for (const m of src.matchAll(/srcSd:\s*'\/media\/videos\/([^']+)'/g)) videos.set(m[1], file)
}
if (videos.size === 0) throw new Error('no lesson points at a 720p video')
for (const [name, file] of videos) {
  if (!existsSync(join(WEB_VIDEOS, name))) throw new Error(`missing ${name} (needed by ${file}) — put it in ${WEB_VIDEOS}`)
  cpSync(join(WEB_VIDEOS, name), join(media('videos'), name))
}
for (const [sub, ext] of [['posters', '.jpg'], ['captions', '.vtt']]) {
  for (const f of readdirSync(join(SITE, 'media', sub))) {
    if (f.endsWith(ext) && !f.startsWith('demo')) cpSync(join(SITE, 'media', sub, f), join(media(sub), f))
  }
}

// 4. GitHub Pages: serve files as-is, send unknown paths to the app, keep the preview out of search.
writeFileSync(join(OUT, '.nojekyll'), '')
// The custom domain (DNS in Cloudflare points at GitHub Pages). Written on every deploy because
// each deploy replaces the whole repo, and GitHub reads the domain from this file.
const CUSTOM_DOMAIN = process.env.PAGES_DOMAIN ?? 'stayonthetangent.ca'
if (CUSTOM_DOMAIN) writeFileSync(join(OUT, 'CNAME'), `${CUSTOM_DOMAIN}\n`)
const noindex = '<meta name="robots" content="noindex, nofollow" />'
const index = readFileSync(join(OUT, 'index.html'), 'utf8').replace('<head>', `<head>\n    ${noindex}`)
writeFileSync(join(OUT, 'index.html'), index)
writeFileSync(join(OUT, '404.html'), index) // client-side routes (/course/…) load the app
writeFileSync(join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n')

// 5. Nothing over GitHub's file limit.
let total = 0
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    if (entry === '.git') continue
    const p = join(dir, entry)
    const st = statSync(p)
    if (st.isDirectory()) walk(p)
    else {
      total += st.size
      if (st.size > MAX_FILE_BYTES) throw new Error(`${p} is ${(st.size / 1048576).toFixed(1)} MB — over GitHub's limit`)
    }
  }
}
walk(OUT)
console.log(`\nStaged ${OUT} (${(total / 1048576).toFixed(1)} MB)`)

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
