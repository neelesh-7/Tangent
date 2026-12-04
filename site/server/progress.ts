/**
 * Synced learner progress, one JSON document per user, with optimistic
 * concurrency: a PUT must name the version it was based on (`baseVersion`).
 * If someone else (another device) saved in between, the server answers 409
 * with its copy so the client can merge and retry.
 */
import express from 'express'
import type { Router } from 'express'
import type { Auth } from './auth.ts'
import type { Db } from './db.ts'
import { sendError } from './http.ts'

/** A full 3,000-answer history measured about 2.6 MB, so 2 MB was too tight for heavy users. */
export const PROGRESS_BODY_LIMIT = '4mb'

/** The client keeps at most 3,000 answers (MAX_ATTEMPTS) and 2,000 sessions; a little slack for merges. */
export const MAX_STORED_ATTEMPTS = 4_000
export const MAX_STORED_SESSIONS = 3_000
/** Lessons with video progress, skills, or skills in the folded baseline: far more than any course has. */
const MAX_STORED_KEYS = 5_000

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isListOfObjects = (v: unknown, max: number): v is Record<string, unknown>[] => Array.isArray(v) && v.length <= max && v.every(isPlainObject)
const isSmallMap = (v: unknown): v is Record<string, unknown> => isPlainObject(v) && Object.keys(v).length <= MAX_STORED_KEYS

/**
 * Structural check plus a whitelist: only the ProgressState fields the client
 * reads are kept (the client owns and fully validates their contents), so a
 * throwaway account can't park arbitrary JSON here. Returns what to store, or
 * null when the value isn't a progress state.
 */
export function sanitizeProgressState(value: unknown): Record<string, unknown> | null {
  if (!isPlainObject(value) || value.schemaVersion !== 1) return null
  const { deviceId, updatedAt, videos, attempts, sessions, skills, baseline, firstVisit } = value
  if (!isListOfObjects(attempts, MAX_STORED_ATTEMPTS) || !isListOfObjects(sessions, MAX_STORED_SESSIONS)) return null
  if (typeof deviceId !== 'string' || deviceId === '' || deviceId.length > 128) return null
  const out: Record<string, unknown> = {
    schemaVersion: 1,
    deviceId,
    updatedAt: typeof updatedAt === 'number' && Number.isFinite(updatedAt) ? updatedAt : 0,
    videos: isSmallMap(videos) ? videos : {},
    attempts,
    sessions,
    skills: isSmallMap(skills) ? skills : {},
  }
  if (isPlainObject(baseline) && typeof baseline.at === 'number' && isSmallMap(baseline.skills) && Array.isArray(baseline.ups)) {
    out.baseline = { at: baseline.at, skills: baseline.skills, ups: baseline.ups.filter((t) => typeof t === 'number').slice(-2_000) }
  }
  // the first visit (ms), where the Days active calendar starts; any other value is left out
  if (typeof firstVisit === 'number' && Number.isFinite(firstVisit) && firstVisit > 0) out.firstVisit = firstVisit
  return out
}

/** Kept for callers that only need the yes/no answer. */
export function isProgressState(value: unknown): value is Record<string, unknown> {
  return sanitizeProgressState(value) !== null
}

function parseStored(json: string): unknown {
  return JSON.parse(json) as unknown
}

export interface ProgressRouterOptions {
  /**
   * Called after each successful save with what was stored and its new version (account facts,
   * statsTypes.ts). Runs after the answer is sent; anything it throws, and the rejection of a
   * promise it returns (an async hook), is ignored, so it can never fail a save or stop the server.
   */
  onSaved?: (userId: number, clean: Record<string, unknown>, version: number) => void
}

export function createProgressRouter(db: Db, auth: Auth, now: () => number = Date.now, opts: ProgressRouterOptions = {}): Router {
  const { onSaved } = opts
  const router = express.Router()
  router.use(auth.requireUser)
  router.use(express.json({ limit: PROGRESS_BODY_LIMIT }))

  router.get('/', (req, res) => {
    const user = auth.currentUser(req)
    if (!user) return sendError(res, 401, 'unauthenticated')
    const row = db.getProgress(user.id)
    res.json(row ? { state: parseStored(row.state), version: row.version } : { state: null, version: 0 })
  })

  router.put('/', (req, res) => {
    const user = auth.currentUser(req)
    if (!user) return sendError(res, 401, 'unauthenticated')

    const body: unknown = req.body
    if (typeof body !== 'object' || body === null) return sendError(res, 400, 'invalid_body')
    const { state, baseVersion } = body as { state?: unknown; baseVersion?: unknown }
    if (typeof baseVersion !== 'number' || !Number.isSafeInteger(baseVersion) || baseVersion < 0) {
      return sendError(res, 400, 'invalid_version')
    }
    const clean = sanitizeProgressState(state)
    if (!clean) return sendError(res, 400, 'invalid_state')

    const json = JSON.stringify(clean)
    const t = now()
    const saved = baseVersion === 0 ? (db.insertProgress(user.id, json, t) ? 1 : undefined) : db.updateProgress(user.id, json, baseVersion, t)
    if (saved !== undefined) {
      res.json({ version: saved })
      if (onSaved) {
        try {
          // an async hook type-checks as `void` too; its rejection would be unhandled, which stops Node
          void Promise.resolve(onSaved(user.id, clean, saved)).catch(() => {})
        } catch {
          // counting must never fail a save
        }
      }
      return
    }

    const current = db.getProgress(user.id)
    res.status(409).json({
      error: 'conflict',
      state: current ? parseStored(current.state) : null,
      version: current?.version ?? 0,
    })
  })

  return router
}
