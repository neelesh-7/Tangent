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

export const PROGRESS_BODY_LIMIT = '2mb'

/** Minimal structural check; the client owns the full ProgressState shape. */
export function isProgressState(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const v = value as Record<string, unknown>
  return v.schemaVersion === 1 && Array.isArray(v.attempts) && Array.isArray(v.sessions)
}

function parseStored(json: string): unknown {
  return JSON.parse(json) as unknown
}

export function createProgressRouter(db: Db, auth: Auth, now: () => number = Date.now): Router {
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
    if (!isProgressState(state)) return sendError(res, 400, 'invalid_state')

    const json = JSON.stringify(state)
    const t = now()
    const saved = baseVersion === 0 ? (db.insertProgress(user.id, json, t) ? 1 : undefined) : db.updateProgress(user.id, json, baseVersion, t)
    if (saved !== undefined) return void res.json({ version: saved })

    const current = db.getProgress(user.id)
    res.status(409).json({
      error: 'conflict',
      state: current ? parseStored(current.state) : null,
      version: current?.version ?? 0,
    })
  })

  return router
}
