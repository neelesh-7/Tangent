/**
 * Dev only: how bright each ring cover is, for stageContrast.test.ts (white page text over the ring
 * must stay at 4.5:1). Writes cover-light.json next to this file: for every media/covers/<stem>.webp
 * (not the atlas), its SHA-256 and the 99th-percentile brightest channel value (0..1) of the cover
 * shrunk to 160x90 by area averaging, about the size a card shows it at on the ring.
 *
 * Run it from site/ whenever the covers change (the test names the covers it has no figures for):
 *   node src/components/stage/__dev__/cover-light.mjs
 * Needs ffmpeg with libwebp on the PATH (FFMPEG= names another binary), as scripts/make-teasers.mjs does.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FFMPEG = process.env.FFMPEG || 'ffmpeg'
const W = 160
const H = 90
const PERCENTILE = 0.99

const here = fileURLToPath(new URL('.', import.meta.url))
const coversDir = fileURLToPath(new URL('../../../../media/covers/', import.meta.url))
const out = join(here, 'cover-light.json')

/** The cover as W x H rgb24 pixels. */
function pixels(file) {
  const run = spawnSync(FFMPEG, ['-v', 'error', '-i', file, '-vf', `scale=${W}:${H}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {
    maxBuffer: W * H * 3 * 2,
  })
  if (run.error) throw new Error(`needs ffmpeg on the PATH (or FFMPEG=): ${run.error.message}`)
  if (run.status !== 0 || run.stdout.length !== W * H * 3) throw new Error(`ffmpeg could not read ${file}: ${run.stderr}`)
  return run.stdout
}

const covers = {}
for (const name of readdirSync(coversDir).sort()) {
  if (!name.endsWith('.webp') || name.startsWith('atlas')) continue
  const file = join(coversDir, name)
  const px = pixels(file)
  const brightest = []
  for (let i = 0; i < px.length; i += 3) brightest.push(Math.max(px[i], px[i + 1], px[i + 2]) / 255)
  brightest.sort((a, b) => a - b)
  covers[name.slice(0, -'.webp'.length)] = {
    sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
    p99: Number(brightest[Math.floor(brightest.length * PERCENTILE)].toFixed(4)),
  }
}

const body = {
  about: 'Made by cover-light.mjs from media/covers; read by stageContrast.test.ts. p99: the 99th-percentile brightest channel (0..1) at 160x90.',
  sample: `${W}x${H} area`,
  percentile: PERCENTILE,
  covers,
}
writeFileSync(out, `${JSON.stringify(body, null, 2)}\n`)
console.log(`cover-light.json: ${Object.keys(covers).length} covers, brightest p99 ${Math.max(...Object.values(covers).map((c) => c.p99))}`)
