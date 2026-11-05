/**
 * Import of an exported progress file (Settings → "Import progress").
 * The file is untrusted: it is validated with normalizeProgress, then merged
 * into this device's progress with mergeProgress (union by id, skills
 * recomputed), so importing the same file twice adds nothing and importing a
 * file from another device keeps both histories.
 */
import { mergeProgress } from './merge'
import { normalizeProgress } from './state'
import { parseJson } from './storage'
import { flushProgress, getProgress, replaceProgress } from './store'
import type { ProgressState } from './types'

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
  /** what this device doesn't have yet */
  newAnswers: number
  newSessions: number
  newVideos: number
  merged: ProgressState
}

/** What importing `incoming` into `local` would add. Pure. */
export function previewImport(local: ProgressState, incoming: ProgressState): ImportSummary {
  const haveAttempts = new Set(local.attempts.map((a) => a.id))
  const haveSessions = new Set(local.sessions.map((x) => x.id))
  return {
    answers: incoming.attempts.length,
    sessions: incoming.sessions.length,
    newAnswers: incoming.attempts.filter((a) => !haveAttempts.has(a.id)).length,
    newSessions: incoming.sessions.filter((x) => !haveSessions.has(x.id)).length,
    newVideos: Object.keys(incoming.videos).filter((id) => !local.videos[id]).length,
    merged: mergeProgress(local, incoming),
  }
}

/** Merge `incoming` into this device's progress. Returns what was added. */
export function importProgress(incoming: ProgressState): ImportSummary {
  flushProgress()
  const summary = previewImport(getProgress(), incoming)
  replaceProgress(summary.merged)
  return summary
}
