/**
 * Import of an exported progress file (Settings → "Import progress").
 * The file is untrusted: it is validated with normalizeProgress, then merged
 * into this device's progress with mergeProgress (union by id, skills
 * recomputed), so importing the same file twice adds nothing and importing a
 * file from another device keeps both histories.
 */
import { SAME_DURATION_SEC } from '../../content/videoOverride'
import { mergeProgress } from './merge'
import { normalizeProgress } from './state'
import { parseJson } from './storage'
import { flushProgress, getProgress, replaceProgress } from './store'
import type { ProgressState, VideoProgress } from './types'
import { videoDays } from './videoDays'

/** Exported files are well under this (the server's own limit is 2 MB). */
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024

export type ImportProblem = 'too-big' | 'not-json' | 'not-progress' | 'empty'

export type ParsedImport = { ok: true; state: ProgressState } | { ok: false; problem: ImportProblem }

export const IMPORT_PROBLEM_COPY: Record<ImportProblem, string> = {
  'too-big': 'That file is too big to be a Tangent progress file.',
  'not-json': 'That file isn’t a Tangent progress file. Choose the .json file you downloaded from Settings.',
  'not-progress': 'That file isn’t a Tangent progress file. Choose the .json file you downloaded from Settings.',
  empty: 'That file has no answers, sessions or videos in it.',
}

/** Validate the text of a chosen file. */
export function parseProgressFile(text: string): ParsedImport {
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, problem: 'too-big' }
  const raw = parseJson(text.replace(/^﻿/, ''))
  if (raw === undefined) return { ok: false, problem: 'not-json' }
  const state = normalizeProgress(raw)
  if (!state) return { ok: false, problem: 'not-progress' }
  if (state.attempts.length === 0 && state.sessions.length === 0 && Object.keys(state.videos).length === 0) return { ok: false, problem: 'empty' }
  return { ok: true, state }
}

export interface ImportSummary {
  /** what the file holds */
  answers: number
  sessions: number
  videos: number
  /** what this device doesn't have yet */
  newAnswers: number
  newSessions: number
  newVideos: number
  /**
   * videos this device has that the import adds watching to: more of the video played, more time
   * spent playing it, a day it was played on that this device doesn't have (or more time that day),
   * or it now counts as watched
   */
  moreVideos: number
  merged: ProgressState
}

/** Shares this close are the same (a replaced video's record is moved onto the new length, merge.ts). */
const SAME_SHARE = 1e-6

/**
 * True when more of the video is played in `merged` than in `mine`. Lengths within
 * SAME_DURATION_SEC are the same video (two browsers can report its length a little apart), so the
 * seconds compare as they are, as merge.ts does. A replaced video (another length) compares as a
 * share of its length: the merge puts the older copy on the new length, which plays no more of it.
 */
function playedMore(mine: VideoProgress, merged: VideoProgress): boolean {
  if (mine.durationSec > 0 && merged.durationSec > 0 && Math.abs(mine.durationSec - merged.durationSec) > SAME_DURATION_SEC)
    return merged.maxWatchedSec / merged.durationSec > mine.maxWatchedSec / mine.durationSec + SAME_SHARE
  return merged.maxWatchedSec > mine.maxWatchedSec
}

/**
 * True when `merged` (this device's copy of a video merged with the file's, by the import's own
 * rules) holds more watching than `mine`. A newer resume point alone is not more watching.
 */
function addsWatching(mine: VideoProgress, merged: VideoProgress): boolean {
  if (merged.watchedSec > mine.watchedSec) return true
  if (merged.completed && !mine.completed) return true
  if (playedMore(mine, merged)) return true
  if (!merged.days) return false
  const have = videoDays(mine)
  return Object.entries(merged.days).some(([key, d]) => !have[key] || d.sec > have[key].sec)
}

/**
 * What importing `incoming` into `local` would add, counted on the merge itself (so the preview and
 * the import agree). Pure.
 */
export function previewImport(local: ProgressState, incoming: ProgressState): ImportSummary {
  const haveAttempts = new Set(local.attempts.map((a) => a.id))
  const haveSessions = new Set(local.sessions.map((x) => x.id))
  const merged = mergeProgress(local, incoming)
  const videoIds = Object.keys(incoming.videos)
  return {
    answers: incoming.attempts.length,
    sessions: incoming.sessions.length,
    videos: videoIds.length,
    newAnswers: incoming.attempts.filter((a) => !haveAttempts.has(a.id)).length,
    newSessions: incoming.sessions.filter((x) => !haveSessions.has(x.id)).length,
    newVideos: videoIds.filter((id) => !local.videos[id]).length,
    moreVideos: videoIds.filter((id) => local.videos[id] && merged.videos[id] && addsWatching(local.videos[id], merged.videos[id])).length,
    merged,
  }
}

/** True when the import would add nothing: everything in the file is already on this device. */
export function importAddsNothing(s: Pick<ImportSummary, 'newAnswers' | 'newSessions' | 'newVideos' | 'moreVideos'>): boolean {
  return s.newAnswers === 0 && s.newSessions === 0 && s.newVideos === 0 && s.moreVideos === 0
}

/** Merge `incoming` into this device's progress. Returns what was added. */
export function importProgress(incoming: ProgressState): ImportSummary {
  flushProgress()
  const summary = previewImport(getProgress(), incoming)
  replaceProgress(summary.merged)
  return summary
}
