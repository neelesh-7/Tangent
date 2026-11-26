#!/usr/bin/env node
/**
 * Makes the lesson teasers and covers for the home page ring (docs/REDESIGN.md section 5), for
 * every published lesson that src/content/lessonMedia.ts gives a teaser (a lesson whose video the
 * site serves itself; a video from the media host shows its poster and has no teaser yet):
 *
 *   media/teasers/<stem>.mp4   5 s of the lesson video from teaserStart(), muted, 640x360, H.264 High
 *                              CRF 28, yuv420p, faststart, no metadata (60 to 100 KB). Made from the
 *                              published 720p file, ../deploy/web-videos/<srcSd file> (never from
 *                              media/videos/*-720p.mp4: those are older, stale copies).
 *   media/covers/<stem>.webp   the poster at 640x360, WebP quality 78 (about 15 KB).
 *   media/covers/atlas.webp    every cover in one image, in course order, for the ring's texture;
 *   media/covers/atlas.json    where each lesson's cell is in it (by stem, in pixels).
 *
 * <stem> is the poster's file name (lessonMedia's `stem`). The script keeps
 * media/teasers/teasers.json: per stem, the start time, the source file (name, size, mtime and
 * sha256), the settings version and the file's size, so it only makes what is missing or out of
 * date and git never sees a file made again for nothing. Files it made for a stem no published
 * lesson uses any more are removed. deploy-pages.mjs publishes the .mp4 and .webp files of the
 * lessons the build shows with a teaser, and the atlas, next to the posters; teasers.json stays in
 * the repo.
 *
 * After a video is replaced from the admin dashboard, run it again and commit what it changes: the
 * lesson now plays from the media host, so its old teaser and cover are removed (deploy-pages.mjs
 * already leaves them out, and says "ring out of date" on its Staged line until then) and the atlas
 * is made again without its cell. --check fails until then.
 *
 * Usage (from site/):
 *   node scripts/make-teasers.mjs           make what is missing or out of date
 *   node scripts/make-teasers.mjs --force   make every file again
 *   node scripts/make-teasers.mjs --check   make nothing; exit 1 when a published lesson has no
 *                                           teaser or cover, or a file or its entry is out of date
 * Change where a teaser starts with the lesson video's `teaserT` (seconds), then run it again.
 *
 * Needs ffmpeg and ffprobe with libx264 and libwebp (FFMPEG= and FFPROBE= name other binaries).
 * --check needs neither: it compares the manifest with the lessons and the files. Where
 * ../deploy/web-videos is missing (another machine), the video sources are not compared.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tsImport } from 'tsx/esm/api'

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const WEB_VIDEOS = resolve(SITE, '..', 'deploy', 'web-videos')
const TEASERS = join(SITE, 'media', 'teasers')
const COVERS = join(SITE, 'media', 'covers')
const MANIFEST = join(TEASERS, 'teasers.json')
const ATLAS = join(COVERS, 'atlas.webp')
const ATLAS_JSON = join(COVERS, 'atlas.json')
const FFMPEG = process.env.FFMPEG || 'ffmpeg'
const FFPROBE = process.env.FFPROBE || 'ffprobe'

// Bump a version whenever the ffmpeg arguments of its kind change: every file of that kind is then made again.
const TEASER_SETTINGS = 1
const COVER_SETTINGS = 1
const ATLAS_SETTINGS = 1
const WIDTH = 640
const HEIGHT = 360
/** A GPU texture is at most 4096 px wide on many phones. */
const ATLAS_MAX_SIDE = 4096
/** 16:9 at 640x360: scaled to cover the frame, centre-cropped (a no-op for the 1280x720 videos and posters). */
const FIT = `scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=increase:flags=lanczos,crop=${WIDTH}:${HEIGHT},setsar=1`

const args = process.argv.slice(2)
for (const a of args) {
  if (a === '--help' || a === '-h') {
    console.log('usage: node scripts/make-teasers.mjs [--force | --check]')
    process.exit(0)
  }
  if (a !== '--force' && a !== '--check') {
    console.error(`unknown argument ${a}; usage: node scripts/make-teasers.mjs [--force | --check]`)
    process.exit(2)
  }
}
const force = args.includes('--force')
const check = args.includes('--check')
if (force && check) {
  console.error('--force and --check do not go together')
  process.exit(2)
}

// ---- the published lessons ------------------------------------------------------------------

const content = await tsImport('../src/content/index.ts', import.meta.url)
const { lessonMedia, teaserStart, TEASER_SEC } = await tsImport('../src/content/lessonMedia.ts', import.meta.url)

const located = content.allLessons()
if (located.length === 0) throw new Error('the registry has no published lesson')

/** Every lesson that gets a teaser and a cover, in course order. */
const jobs = []
/** Lessons that show their poster only (their video plays from the media host). */
const posterOnly = []
const stems = new Map()
for (const { lesson } of located) {
  const media = lessonMedia(lesson)
  if (media.teaser === null) {
    posterOnly.push(`${lesson.id} (${media.stem})`)
    continue
  }
  if (stems.has(media.stem)) throw new Error(`${lesson.id} and ${stems.get(media.stem)} share the media stem ${media.stem}`)
  stems.set(media.stem, lesson.id)
  const video = lesson.video
  const sd = /^\/media\/videos\/([A-Za-z0-9][A-Za-z0-9._-]*\.mp4)$/.exec(video.srcSd ?? '')
  if (!sd) throw new Error(`${lesson.id}: its video has no 720p file under /media/videos/ (srcSd), so there is nothing to make a teaser from`)
  const poster = /^\/media\/posters\/([A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpg|jpeg|png|webp))$/.exec(media.poster)
  if (!poster) throw new Error(`${lesson.id}: the poster ${media.poster} is not a file under /media/posters/`)
  jobs.push({
    id: lesson.id,
    stem: media.stem,
    t: teaserStart(video),
    video: join(WEB_VIDEOS, sd[1]),
    poster: join(SITE, 'media', 'posters', poster[1]),
    teaser: join(TEASERS, `${media.stem}.mp4`),
    cover: join(COVERS, `${media.stem}.webp`),
  })
}

// ---- helpers --------------------------------------------------------------------------------

function sha256(file) {
  const hash = createHash('sha256')
  const buf = Buffer.alloc(4 * 1024 * 1024)
  const fd = openSync(file, 'r')
  try {
    for (let n; (n = readSync(fd, buf, 0, buf.length, null)) > 0; ) hash.update(buf.subarray(0, n))
  } finally {
    closeSync(fd)
  }
  return hash.digest('hex')
}

const sizeOf = (file) => (existsSync(file) ? statSync(file).size : -1)
const kb = (bytes) => `${(bytes / 1000).toFixed(1)} KB`

function readManifest() {
  if (!existsSync(MANIFEST)) return { teasers: {}, covers: {}, atlas: null }
  const m = JSON.parse(readFileSync(MANIFEST, 'utf8'))
  return {
    teasers: m && typeof m.teasers === 'object' && m.teasers ? m.teasers : {},
    covers: m && typeof m.covers === 'object' && m.covers ? m.covers : {},
    atlas: m && typeof m.atlas === 'object' ? m.atlas : null,
  }
}

const sorted = (obj) => Object.fromEntries(Object.keys(obj).sort().map((k) => [k, obj[k]]))

function manifestText(m) {
  const out = {
    about:
      'Made by scripts/make-teasers.mjs, do not edit: the teasers in this folder and the covers in ../covers, ' +
      'with where each teaser starts (s), its source and the settings version. Run the script again after a change.',
    teasers: sorted(m.teasers),
    covers: sorted(m.covers),
    atlas: m.atlas,
  }
  return `${JSON.stringify(out, null, 2)}\n`
}

/**
 * Why the source in `entry` is not `file` any more, or null when it still is. The video sources
 * are compared by size and mtime, then by content when only the mtime differs; `withMtime` false
 * (posters, which git checks out with new mtimes) compares size and content.
 * Returns { why, unverified, mtimeMs }.
 */
function sourceChange(entry, file, withMtime) {
  if (!entry || entry.name !== basename(file)) return { why: `source is now ${basename(file)}` }
  if (!existsSync(file)) return { why: null, unverified: true }
  const st = statSync(file)
  if (st.size !== entry.bytes) return { why: `${basename(file)} changed (size)` }
  const mtimeMs = Math.round(st.mtimeMs)
  if (withMtime && mtimeMs === entry.mtimeMs) return { why: null }
  if (sha256(file) !== entry.sha256) return { why: `${basename(file)} changed` }
  return { why: null, mtimeMs: withMtime ? mtimeMs : undefined }
}

function source(file, withMtime) {
  const st = statSync(file)
  return { name: basename(file), bytes: st.size, ...(withMtime ? { mtimeMs: Math.round(st.mtimeMs) } : {}), sha256: sha256(file) }
}

function ffmpeg(argv) {
  execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: ['ignore', 'inherit', 'inherit'] })
}

function probe(file) {
  return JSON.parse(
    execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,profile,width,height,pix_fmt', '-of', 'json', file], {
      encoding: 'utf8',
    }),
  )
}

function requireTools() {
  let encoders = ''
  try {
    encoders = execFileSync(FFMPEG, ['-hide_banner', '-encoders'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    execFileSync(FFPROBE, ['-version'], { stdio: 'ignore' })
  } catch {
    throw new Error(`needs ffmpeg and ffprobe on the PATH (or FFMPEG= and FFPROBE=)`)
  }
  for (const enc of ['libx264', 'libwebp']) if (!new RegExp(`\\b${enc}\\b`).test(encoders)) throw new Error(`${FFMPEG} has no ${enc} encoder`)
}

function makeTeaser(job) {
  ffmpeg([
    '-ss', String(job.t), '-i', job.video, '-t', String(TEASER_SEC),
    '-map', '0:v:0', '-an', '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1',
    '-vf', FIT, '-r', '30',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', '150',
    // no SEI (x264 writes its version and settings there) and no muxer version: the same input gives the same bytes
    '-bsf:v', 'filter_units=remove_types=6', '-fflags', '+bitexact',
    '-movflags', '+faststart', '-f', 'mp4', job.teaser,
  ])
  const p = probe(job.teaser)
  const v = p.streams?.[0]
  const duration = Number(p.format?.duration)
  const ok =
    p.streams?.length === 1 && v.codec_type === 'video' && v.codec_name === 'h264' && v.profile === 'High' &&
    v.width === WIDTH && v.height === HEIGHT && v.pix_fmt === 'yuv420p' && Math.abs(duration - TEASER_SEC) < 0.1
  if (!ok) throw new Error(`${basename(job.teaser)} came out wrong: ${JSON.stringify(p)}`)
}

function makeCover(job) {
  ffmpeg([
    '-i', job.poster, '-vf', FIT, '-map_metadata', '-1', '-frames:v', '1',
    '-c:v', 'libwebp', '-quality', '78', '-compression_level', '6', '-preset', 'picture', '-f', 'webp', job.cover,
  ])
  const v = probe(job.cover).streams?.[0]
  if (v?.width !== WIDTH || v?.height !== HEIGHT) throw new Error(`${basename(job.cover)} came out wrong`)
}

/** The atlas grid for n covers: about square in cells, at most ATLAS_MAX_SIDE px wide and high. */
function atlasLayout(n) {
  const columns = Math.min(Math.ceil(Math.sqrt(n)), Math.floor(ATLAS_MAX_SIDE / WIDTH))
  const rows = Math.ceil(n / columns)
  if (rows * HEIGHT > ATLAS_MAX_SIDE) throw new Error(`${n} covers do not fit one ${ATLAS_MAX_SIDE} px atlas: split it`)
  return { columns, rows, width: columns * WIDTH, height: rows * HEIGHT }
}

function atlasJsonText(list, layout, key) {
  const cells = list.map((job, i) => ({ stem: job.stem, x: (i % layout.columns) * WIDTH, y: Math.floor(i / layout.columns) * HEIGHT }))
  const out = {
    image: '/media/covers/atlas.webp',
    version: key.slice(0, 12),
    width: layout.width,
    height: layout.height,
    cellWidth: WIDTH,
    cellHeight: HEIGHT,
    cells,
  }
  return `${JSON.stringify(out, null, 2)}\n`
}

function makeAtlas(list, layout) {
  const inputs = list.flatMap((job) => ['-i', job.poster])
  const fitted = list.map((_, i) => `[${i}:v]${FIT},format=yuv420p[c${i}]`)
  const positions = list.map((_, i) => `${(i % layout.columns) * WIDTH}_${Math.floor(i / layout.columns) * HEIGHT}`)
  const graph =
    list.length === 1
      ? `${fitted[0].replace('[c0]', '')}[atlas]`
      : `${fitted.join(';')};${list.map((_, i) => `[c${i}]`).join('')}xstack=inputs=${list.length}:layout=${positions.join('|')}:fill=black[atlas]`
  ffmpeg([
    ...inputs, '-filter_complex', graph, '-map', '[atlas]', '-map_metadata', '-1', '-frames:v', '1',
    '-c:v', 'libwebp', '-quality', '78', '-compression_level', '6', '-preset', 'picture', '-f', 'webp', ATLAS,
  ])
  const v = probe(ATLAS).streams?.[0]
  if (v?.width !== layout.width || v?.height !== layout.height) throw new Error(`atlas.webp came out ${v?.width}x${v?.height}, not ${layout.width}x${layout.height}`)
}

// ---- compare, then make ---------------------------------------------------------------------

const manifest = readManifest()
const next = { teasers: {}, covers: {}, atlas: null }
const problems = [] // --check: what is missing or out of date
const errors = [] // what could not be made
const notes = []
const rows = []
let toolsChecked = false
const tools = () => {
  if (!toolsChecked) requireTools()
  toolsChecked = true
}
let sourcesUnverified = 0

if (!check) {
  mkdirSync(TEASERS, { recursive: true })
  mkdirSync(COVERS, { recursive: true })
}

for (const job of jobs) {
  const row = { stem: job.stem, t: job.t, teaser: 'kept', cover: 'kept' }
  rows.push(row)

  // the teaser
  const te = manifest.teasers[job.stem]
  let why = null
  let refreshMtime
  if (!te || sizeOf(job.teaser) < 0) why = 'missing'
  else if (sizeOf(job.teaser) !== te.bytes) why = `${basename(job.teaser)} changed on disk`
  else if (te.settings !== TEASER_SETTINGS) why = 'new settings'
  else if (te.t !== job.t) why = `starts at ${job.t} s now, not ${te.t} s`
  else {
    const s = sourceChange(te.source, job.video, true)
    why = s.why
    refreshMtime = s.mtimeMs
    if (s.unverified) sourcesUnverified++
  }
  if (force && !check) why = why ?? 'forced'
  if (why === null) {
    next.teasers[job.stem] = refreshMtime === undefined ? te : { ...te, source: { ...te.source, mtimeMs: refreshMtime } }
  } else if (check) {
    problems.push(`${job.id}: teaser ${job.stem}.mp4: ${why}`)
    row.teaser = why
  } else if (!existsSync(job.video)) {
    errors.push(`${job.id}: teaser ${job.stem}.mp4 (${why}) needs ${job.video}, which is missing`)
    if (te) next.teasers[job.stem] = te
    row.teaser = 'MISSING SOURCE'
  } else {
    tools()
    try {
      makeTeaser(job)
      next.teasers[job.stem] = { t: job.t, source: source(job.video, true), settings: TEASER_SETTINGS, bytes: sizeOf(job.teaser) }
      row.teaser = why === 'missing' ? 'made' : `made (${why})`
    } catch (err) {
      rmSync(job.teaser, { force: true })
      errors.push(`${job.id}: teaser: ${err instanceof Error ? err.message : err}`)
      row.teaser = 'FAILED'
    }
  }

  // the cover
  const ce = manifest.covers[job.stem]
  why = null
  if (!ce || sizeOf(job.cover) < 0) why = 'missing'
  else if (sizeOf(job.cover) !== ce.bytes) why = `${basename(job.cover)} changed on disk`
  else if (ce.settings !== COVER_SETTINGS) why = 'new settings'
  else if (!existsSync(job.poster)) why = `the poster ${basename(job.poster)} is missing`
  else why = sourceChange(ce.source, job.poster, false).why
  if (force && !check) why = why ?? 'forced'
  if (why === null) {
    next.covers[job.stem] = ce
  } else if (check) {
    problems.push(`${job.id}: cover ${job.stem}.webp: ${why}`)
    row.cover = why
  } else if (!existsSync(job.poster)) {
    errors.push(`${job.id}: cover ${job.stem}.webp needs the poster ${job.poster}, which is missing`)
    row.cover = 'MISSING POSTER'
  } else {
    tools()
    try {
      makeCover(job)
      next.covers[job.stem] = { source: source(job.poster, false), settings: COVER_SETTINGS, bytes: sizeOf(job.cover) }
      row.cover = why === 'missing' ? 'made' : `made (${why})`
    } catch (err) {
      rmSync(job.cover, { force: true })
      errors.push(`${job.id}: cover: ${err instanceof Error ? err.message : err}`)
      row.cover = 'FAILED'
    }
  }
}

// the atlas: every lesson's cell, from its poster, in course order
const atlasList = jobs.filter((job) => next.covers[job.stem])
if (atlasList.length > 0 && atlasList.length === jobs.length) {
  const layout = atlasLayout(atlasList.length)
  const key = createHash('sha256')
    .update(JSON.stringify({ settings: ATLAS_SETTINGS, layout, cells: atlasList.map((job) => [job.stem, next.covers[job.stem].source.sha256]) }))
    .digest('hex')
  const jsonText = atlasJsonText(atlasList, layout, key)
  const ae = manifest.atlas
  let why = null
  if (!ae || sizeOf(ATLAS) < 0 || !existsSync(ATLAS_JSON)) why = 'missing'
  else if (sizeOf(ATLAS) !== ae.bytes) why = 'atlas.webp changed on disk'
  else if (ae.key !== key) why = 'the lessons or their posters changed'
  else if (readFileSync(ATLAS_JSON, 'utf8') !== jsonText) why = 'atlas.json changed on disk'
  if (force && !check) why = why ?? 'forced'
  if (why === null) next.atlas = ae
  else if (check) problems.push(`atlas: ${why}`)
  else {
    tools()
    try {
      makeAtlas(atlasList, layout)
      writeFileSync(ATLAS_JSON, jsonText)
      next.atlas = { key, settings: ATLAS_SETTINGS, covers: atlasList.length, bytes: sizeOf(ATLAS) }
      notes.push(`atlas: made (${why}), ${layout.columns}x${layout.rows} cells, ${layout.width}x${layout.height} px`)
    } catch (err) {
      errors.push(`atlas: ${err instanceof Error ? err.message : err}`)
    }
  }
} else if (jobs.length > 0) {
  ;(check ? problems : errors).push('atlas: not made, since a cover is missing or out of date')
} else if (!check) {
  // no lesson has a cover any more
  for (const file of [ATLAS, ATLAS_JSON]) rmSync(file, { force: true })
}

// files made for a stem that no published lesson uses any more
const gone = [
  ...Object.keys(manifest.teasers).filter((s) => !stems.has(s)).map((s) => join(TEASERS, `${s}.mp4`)),
  ...Object.keys(manifest.covers).filter((s) => !stems.has(s)).map((s) => join(COVERS, `${s}.webp`)),
]
for (const file of gone) {
  if (check) problems.push(`${basename(file)}: no published lesson uses it any more`)
  else if (existsSync(file)) {
    rmSync(file)
    notes.push(`removed ${basename(file)}: no published lesson uses it any more`)
  }
}
// files in the folders that the script did not make (deploy-pages.mjs would publish them)
const made = (kind) => new Set([...Object.keys(manifest[kind]), ...Object.keys(next[kind])])
const madeTeasers = made('teasers')
const madeCovers = made('covers')
const list = (dir) => (existsSync(dir) ? readdirSync(dir) : [])
const strays = [
  ...list(TEASERS).filter((f) => f.endsWith('.mp4') && !madeTeasers.has(f.slice(0, -'.mp4'.length))),
  ...list(COVERS).filter((f) => f.endsWith('.webp') && f !== 'atlas.webp' && !madeCovers.has(f.slice(0, -'.webp'.length))),
]
for (const f of strays) (check ? problems : notes).push(`${f} was not made by this script (it would be published): remove it`)

// ---- report ---------------------------------------------------------------------------------

const total = (entries) => Object.values(entries).reduce((sum, e) => sum + (e?.bytes ?? 0), 0)
const width = Math.max(...rows.map((r) => r.stem.length), 4)
for (const r of rows) {
  const tb = next.teasers[r.stem]?.bytes
  const cb = next.covers[r.stem]?.bytes
  console.log(
    `${r.stem.padEnd(width)}  t=${String(r.t).padStart(6)} s  teaser ${(tb ? kb(tb) : '-').padStart(8)} ${r.teaser.padEnd(10)}  cover ${(cb ? kb(cb) : '-').padStart(7)} ${r.cover}`,
  )
}
for (const p of posterOnly) console.log(`${p}: plays from the media host, so it shows its poster and has no teaser`)
for (const n of notes) console.log(n)
if (sourcesUnverified > 0) console.log(`(${sourcesUnverified} teaser source(s) not in ${WEB_VIDEOS}: not compared)`)
const teaserBytes = total(next.teasers)
const coverBytes = total(next.covers)
const atlasBytes = next.atlas?.bytes ?? 0
const jsonBytes = sizeOf(ATLAS_JSON) > 0 ? sizeOf(ATLAS_JSON) : 0
console.log(
  `\n${Object.keys(next.teasers).length} teasers ${kb(teaserBytes)}, ${Object.keys(next.covers).length} covers ${kb(coverBytes)}, ` +
    `atlas ${kb(atlasBytes + jsonBytes)}; published in all ${(teaserBytes + coverBytes + atlasBytes + jsonBytes).toLocaleString('en-US')} bytes`,
)

if (!check) {
  const text = manifestText(next)
  if (!existsSync(MANIFEST) || readFileSync(MANIFEST, 'utf8') !== text) writeFileSync(MANIFEST, text)
}

if (check && problems.length > 0) {
  console.error(`\n${problems.length} out of date (run node scripts/make-teasers.mjs):\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
if (errors.length > 0) {
  console.error(`\n${errors.length} error(s):\n  ${errors.join('\n  ')}`)
  process.exit(1)
}
if (check) console.log('every published lesson has an up-to-date teaser and cover, and the atlas is up to date')
