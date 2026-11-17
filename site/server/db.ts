/**
 * SQLite storage (node:sqlite, built into Node >= 22.5). Every query is a
 * prepared statement created once at open time. Times are ms epoch integers.
 */
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export interface UserRecord {
  id: number
  username: string
  passHash: string
  salt: string
  createdAt: number
}

export interface SessionRecord {
  userId: number
  createdAt: number
  expiresAt: number
  user: UserRecord
}

export interface ProgressRecord {
  /** raw JSON text of the learner's ProgressState */
  state: string
  version: number
  updatedAt: number
}

/** A "Report a mistake" submission. Never holds an IP address, name or email. */
export interface NewReport {
  createdAt: number
  kind: string
  category: string
  /** null when the reporter left the message box empty */
  message: string | null
  /** JSON text of the whitelisted context (lessonId, skillId, seed, difficulty, path) */
  contextJson: string
  /** the signed-in account, or null for an anonymous report */
  userId: number | null
}

export interface ReportRecord extends NewReport {
  id: number
}

/**
 * A raw lesson recording being uploaded in chunks (admin dashboard).
 * - uploading: chunks still arriving
 * - complete: every chunk is in and the sha256 is known (the job is queued)
 * - downloaded: the worker confirmed its copy, so the raw file was deleted
 * - expired: left incomplete for 48 hours; the raw file was deleted
 * - deleted: the raw file was cleaned up after the job finished
 */
export type UploadStatus = 'uploading' | 'complete' | 'downloaded' | 'expired' | 'deleted'

export interface UploadRecord {
  /** crypto.randomUUID(); the raw file on disk is `<id><ext>` */
  id: string
  jobId: string
  /** the browser's file name, display text only (never a path) */
  filename: string
  /** '.mov' | '.mp4' | '.m4v' */
  ext: string
  size: number
  chunkSize: number
  chunks: number
  /** chunk numbers received so far, ascending */
  received: number[]
  sha256: string | null
  status: UploadStatus
  createdBy: number | null
  createdAt: number
  updatedAt: number
}

/** Status flow: uploading → queued → processing → ready_for_review → approved → publishing → published, or failed / rejected. */
export type JobStatus =
  | 'uploading'
  | 'queued'
  | 'processing'
  | 'ready_for_review'
  | 'approved'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'rejected'

export interface LessonJobRecord {
  /** crypto.randomUUID() */
  id: string
  /** e.g. 'mcv4u.u3' */
  unitId: string
  slug: string
  title: string
  summary: string
  status: JobStatus
  step: string
  /** newline-separated, each line starts with an ISO time */
  log: string
  /** JSON array of board-example pairs (check_answers.py --job format) */
  answersJson: string
  /** JSON { chapters, callouts }, plus { moments, posterT } for a replacement */
  extrasJson: string
  /** JSON object: the worker's last `result`, or null */
  resultJson: string | null
  /** `${unitId}.${slug}` for a new lesson; the replaced lesson's own id for a replacement (job_replacements) */
  lessonId: string
  /** the admin's note on approve / reject */
  note: string | null
  /** file name under MEDIA_DIR/videos that this job published (it may overwrite it again) */
  publishedVideo: string | null
  createdBy: number | null
  createdAt: number
  updatedAt: number
  claimedAt: number | null
  heartbeatAt: number | null
}

/** How a replacement job (re-upload of a live lesson's video) was asked for. */
export type ReplaceMode = 'final' | 'raw'
export type ReplaceKeep = 'new' | 'keep'

/**
 * A job that replaces the video of a live lesson (src/admin/replaceTypes.ts, JobReplace). The
 * lesson's id is the job's `lesson_id`; the rest of the request is kept here.
 */
export interface JobReplacementRecord {
  jobId: string
  /** `${slug}-${jobId.slice(0, 8)}`: the new files are named by it (videos/<mediaId>-720p.mp4) */
  mediaId: string
  mode: ReplaceMode
  captions: ReplaceKeep
  poster: ReplaceKeep
  /** JSON text of the ReplaceBase the dashboard sent (at most 128 KB) */
  baseJson: string
  createdAt: number
}

export type NewJobReplacement = Omit<JobReplacementRecord, 'jobId' | 'createdAt'>

export interface NewUpload {
  id: string
  filename: string
  ext: string
  size: number
  chunkSize: number
  chunks: number
  createdBy: number | null
}

export interface NewLessonJob {
  id: string
  unitId: string
  slug: string
  title: string
  summary: string
  lessonId: string
  createdBy: number | null
}

/** Fields a job update may set; undefined leaves a column as it is. */
export interface LessonJobPatch {
  status?: JobStatus
  step?: string
  answersJson?: string
  extrasJson?: string
  resultJson?: string
  note?: string
  publishedVideo?: string
  claimedAt?: number
  heartbeatAt?: number
}

export interface LessonJobUpdate {
  /** only update when the job is in one of these statuses (compare-and-swap) */
  expectStatus?: readonly JobStatus[]
  /** lines appended to the log (timestamped; the log keeps its last JOB_LOG_KEEP lines) */
  log?: readonly string[]
}

/** Lines kept in a job's stored log (the dashboard shows the last 200). */
export const JOB_LOG_KEEP = 1000
/** Longest stored log line, in characters. */
export const JOB_LOG_LINE_MAX = 500

export interface Db {
  /**
   * The open database, for modules that keep their own tables and statements on the same handle
   * (statsStore.ts, accountFacts.ts, adminAnalytics.ts). Their DDL is CREATE … IF NOT EXISTS too.
   */
  readonly sqlite: DatabaseSync
  ping(): boolean
  findUserByUsername(username: string): UserRecord | undefined
  findUserById(id: number): UserRecord | undefined
  /** Replaces the stored password hash. Returns false if the user no longer exists. */
  updatePassword(userId: number, passHash: string, salt: string): boolean
  /** Deletes every session of a user (all devices); returns how many. */
  deleteSessionsForUser(userId: number): number
  /** Inserts a user; returns undefined if the username (case-insensitive) is taken. */
  createUser(username: string, passHash: string, salt: string, createdAt: number): UserRecord | undefined
  createSession(tokenHash: string, userId: number, createdAt: number, expiresAt: number): void
  findSession(tokenHash: string): SessionRecord | undefined
  extendSession(tokenHash: string, expiresAt: number): void
  deleteSession(tokenHash: string): void
  /** Deletes sessions that expired at or before `now`; returns how many. */
  purgeExpiredSessions(now: number): number
  getProgress(userId: number): ProgressRecord | undefined
  /** First save for a user (version 1). Returns false if a row already exists. */
  insertProgress(userId: number, state: string, updatedAt: number): boolean
  /** Compare-and-swap on version. Returns the new version, or undefined if `baseVersion` is stale. */
  updateProgress(userId: number, state: string, baseVersion: number, updatedAt: number): number | undefined
  /** Stores a report; returns its id. */
  insertReport(report: NewReport): number
  /** Newest first. `beforeId` pages backwards (ids strictly below it). */
  listReports(opts: { limit: number; beforeId?: number }): ReportRecord[]
  /**
   * Creates an upload (status uploading) and its job (status uploading) together, and for a
   * replacement of a live lesson's video its job_replacements row, all in one transaction.
   */
  createUploadJob(upload: NewUpload, job: NewLessonJob, now: number, replacement?: NewJobReplacement): void
  /** The replacement request of a job, or undefined for a new lesson's job. */
  findReplacement(jobId: string): JobReplacementRecord | undefined
  /**
   * The replacement job of this lesson that went live most recently (replacementWentLive: published
   * and not a dry run, or failed after its commit was pushed), or undefined when the lesson still
   * plays its own video. Its id is the `overrideJobId` a new replacement must start from.
   */
  latestPublishedReplacement(lessonId: string): LessonJobRecord | undefined
  findUpload(id: string): UploadRecord | undefined
  findUploadForJob(jobId: string): UploadRecord | undefined
  listUploadsByStatus(status: UploadStatus): UploadRecord[]
  /** Uploads still receiving chunks. */
  countUploading(): number
  /** Adds chunk `n` to `received` (idempotent). Returns the new list, or undefined unless the upload is still uploading. */
  markChunkReceived(id: string, n: number, now: number): number[] | undefined
  /** Removes chunk `n` from `received` while it is being rewritten (so a broken rewrite isn't counted). */
  forgetChunk(id: string, n: number, now: number): boolean
  /** Moves an upload to `status` (and stores `sha256` when given) if it is currently in `from`. */
  setUploadStatus(id: string, status: UploadStatus, now: number, opts?: { from?: readonly UploadStatus[]; sha256?: string }): boolean
  findJob(id: string): LessonJobRecord | undefined
  /** Newest first. */
  listJobs(limit: number): LessonJobRecord[]
  /** A job with this slug that is not finished (failed, rejected and published jobs don't count). */
  findActiveJobBySlug(slug: string): LessonJobRecord | undefined
  /** The job that published MEDIA_DIR/videos/<name>, if any. */
  findJobByPublishedVideo(name: string): LessonJobRecord | undefined
  /** Every job that has published MEDIA_DIR/videos/<name>, newest first. */
  listJobsByPublishedVideo(name: string): LessonJobRecord[]
  /**
   * Sets the patch's fields, `updated_at = now` and appends log lines.
   * Returns the updated job, or undefined when it doesn't exist or isn't in `expectStatus`.
   */
  updateJob(id: string, patch: LessonJobPatch, now: number, opts?: LessonJobUpdate): LessonJobRecord | undefined
  /**
   * The oldest queued or approved job, moved to processing (queued) or publishing (approved),
   * with claimed_at and heartbeat_at set to `now`. Undefined when there is none.
   */
  claimNextJob(now: number): LessonJobRecord | undefined
  /**
   * Jobs in processing or publishing whose last heartbeat is older than `cutoff` go back to
   * queued or approved. Returns the jobs it moved (after the move).
   */
  requeueStaleJobs(cutoff: number, now: number): LessonJobRecord[]
  /** Published or rejected jobs last updated before `cutoff`. */
  listFinishedJobsBefore(cutoff: number): LessonJobRecord[]
  /**
   * Keeps the `admin_names` table in step with ADMIN_USERNAMES: a newly listed name is stored with
   * `now` as the time it was first listed, a stored name that is no longer listed is forgotten, and a
   * name listed before keeps its time across restarts. Returns name (lower-cased) → first-listed time
   * for every listed name. An account made at or after that time is never an admin (admin.ts).
   */
  syncAdminNames(names: readonly string[], now: number): Map<string, number>
  /** Forgets when `name` was first listed (scripts/admin-relist.ts); true when there was a row. */
  forgetAdminName(name: string): boolean
  close(): void
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash TEXT,
  salt TEXT,
  created_at INTEGER
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users ON DELETE CASCADE,
  created_at INTEGER,
  expires_at INTEGER
);
CREATE INDEX IF NOT EXISTS sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at ON sessions (expires_at);
CREATE TABLE IF NOT EXISTS progress (
  user_id INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  state TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  created_at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  category TEXT NOT NULL,
  message TEXT,
  context_json TEXT NOT NULL DEFAULT '{}',
  user_id INTEGER REFERENCES users ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS reports_created_at ON reports (created_at);
CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  job_id TEXT,
  filename TEXT,
  ext TEXT,
  size INTEGER,
  chunk_size INTEGER,
  chunks INTEGER,
  received TEXT NOT NULL DEFAULT '[]',
  sha256 TEXT,
  status TEXT,
  created_by INTEGER REFERENCES users ON DELETE SET NULL,
  created_at INTEGER,
  updated_at INTEGER
);
CREATE INDEX IF NOT EXISTS uploads_job_id ON uploads (job_id);
CREATE INDEX IF NOT EXISTS uploads_status ON uploads (status);
CREATE TABLE IF NOT EXISTS lesson_jobs (
  id TEXT PRIMARY KEY,
  unit_id TEXT,
  slug TEXT,
  title TEXT,
  summary TEXT,
  status TEXT,
  step TEXT,
  log TEXT,
  answers_json TEXT,
  extras_json TEXT,
  result_json TEXT,
  lesson_id TEXT,
  note TEXT,
  published_video TEXT,
  created_by INTEGER REFERENCES users ON DELETE SET NULL,
  created_at INTEGER,
  updated_at INTEGER,
  claimed_at INTEGER,
  heartbeat_at INTEGER
);
CREATE INDEX IF NOT EXISTS lesson_jobs_status ON lesson_jobs (status, created_at);
CREATE INDEX IF NOT EXISTS lesson_jobs_created_at ON lesson_jobs (created_at);
CREATE INDEX IF NOT EXISTS lesson_jobs_lesson_id ON lesson_jobs (lesson_id, status);
CREATE TABLE IF NOT EXISTS job_replacements (
  job_id TEXT PRIMARY KEY REFERENCES lesson_jobs(id) ON DELETE CASCADE,
  media_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  captions TEXT NOT NULL,
  poster TEXT NOT NULL,
  base_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_names (
  name TEXT PRIMARY KEY COLLATE NOCASE,
  listed_at INTEGER NOT NULL
);
`

const JOB_STATUSES: readonly JobStatus[] = [
  'uploading',
  'queued',
  'processing',
  'ready_for_review',
  'approved',
  'publishing',
  'published',
  'failed',
  'rejected',
]
const UPLOAD_STATUSES: readonly UploadStatus[] = ['uploading', 'complete', 'downloaded', 'expired', 'deleted']

type Row = Record<string, SQLOutputValue>

function num(v: SQLOutputValue | undefined): number {
  if (typeof v === 'number') return v
  if (typeof v === 'bigint') return Number(v)
  if (v === null || v === undefined) return 0
  throw new TypeError('Expected an integer column')
}

function str(v: SQLOutputValue | undefined): string {
  if (typeof v === 'string') return v
  if (v === null || v === undefined) return ''
  throw new TypeError('Expected a text column')
}

function toReport(row: Row): ReportRecord {
  return {
    id: num(row.id),
    createdAt: num(row.created_at),
    kind: str(row.kind),
    category: str(row.category),
    message: row.message === null || row.message === undefined ? null : str(row.message),
    contextJson: str(row.context_json) || '{}',
    userId: row.user_id === null || row.user_id === undefined ? null : num(row.user_id),
  }
}

function numOrNull(v: SQLOutputValue | undefined): number | null {
  return v === null || v === undefined ? null : num(v)
}

function strOrNull(v: SQLOutputValue | undefined): string | null {
  return v === null || v === undefined ? null : str(v)
}

function parseReceived(json: string): number[] {
  try {
    const value: unknown = JSON.parse(json)
    return Array.isArray(value) ? value.filter((n): n is number => Number.isSafeInteger(n) && n >= 0) : []
  } catch {
    return []
  }
}

function toUpload(row: Row): UploadRecord {
  const status = str(row.status) as UploadStatus
  return {
    id: str(row.id),
    jobId: str(row.job_id),
    filename: str(row.filename),
    ext: str(row.ext),
    size: num(row.size),
    chunkSize: num(row.chunk_size),
    chunks: num(row.chunks),
    received: parseReceived(str(row.received) || '[]'),
    sha256: strOrNull(row.sha256),
    status: UPLOAD_STATUSES.includes(status) ? status : 'uploading',
    createdBy: numOrNull(row.created_by),
    createdAt: num(row.created_at),
    updatedAt: num(row.updated_at),
  }
}

function toJob(row: Row): LessonJobRecord {
  const status = str(row.status) as JobStatus
  return {
    id: str(row.id),
    unitId: str(row.unit_id),
    slug: str(row.slug),
    title: str(row.title),
    summary: str(row.summary),
    status: JOB_STATUSES.includes(status) ? status : 'failed',
    step: str(row.step),
    log: str(row.log),
    answersJson: str(row.answers_json) || '[]',
    extrasJson: str(row.extras_json) || '{"chapters":[],"callouts":[]}',
    resultJson: strOrNull(row.result_json),
    lessonId: str(row.lesson_id),
    note: strOrNull(row.note),
    publishedVideo: strOrNull(row.published_video),
    createdBy: numOrNull(row.created_by),
    createdAt: num(row.created_at),
    updatedAt: num(row.updated_at),
    claimedAt: numOrNull(row.claimed_at),
    heartbeatAt: numOrNull(row.heartbeat_at),
  }
}

function toReplacement(row: Row): JobReplacementRecord {
  const mode = str(row.mode)
  const captions = str(row.captions)
  const poster = str(row.poster)
  return {
    jobId: str(row.job_id),
    mediaId: str(row.media_id),
    mode: mode === 'raw' ? 'raw' : 'final',
    captions: captions === 'keep' ? 'keep' : 'new',
    poster: poster === 'keep' ? 'keep' : 'new',
    baseJson: str(row.base_json) || '{}',
    createdAt: num(row.created_at),
  }
}

/** A job's stored worker result as an object, or undefined. */
function resultOf(job: LessonJobRecord): Record<string, unknown> | undefined {
  if (job.resultJson === null) return undefined
  try {
    const result: unknown = JSON.parse(job.resultJson)
    return typeof result === 'object' && result !== null && !Array.isArray(result) ? (result as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

/** A published job whose publish was a dry run (worker.py, WORKER_PUBLISH=dry-run): nothing went live. */
function wasDryRun(job: LessonJobRecord): boolean {
  return job.step === 'dry-run' || resultOf(job)?.dryRun === true
}

/**
 * Whether a replacement job's commit reached GitHub main, so its override is what the site plays (or
 * plays from the next site publish): published (a dry run never is), or failed after its push. The
 * worker posts the pushed commit as the job's result with the `pushed` step, and a site build that
 * keeps failing gives up at `publish-site`, which comes after the push; either one counts. A job
 * rolled back after a revert (admin.ts rollBackReplacement) is rejected, so it no longer counts.
 */
export function replacementWentLive(job: LessonJobRecord): boolean {
  if (job.status === 'published') return !wasDryRun(job)
  if (job.status !== 'failed') return false
  if (job.step === 'publish-site') return true
  const result = resultOf(job)
  return result?.dryRun === false && typeof result.commit === 'string' && result.commit !== ''
}

/** Appends timestamped lines (each trimmed to JOB_LOG_LINE_MAX characters) and keeps the last JOB_LOG_KEEP. */
function appendLog(log: string, lines: readonly string[], now: number): string {
  if (lines.length === 0) return log
  const stamp = new Date(now).toISOString()
  const added = lines.map((line) => `${stamp} ${[...line].slice(0, JOB_LOG_LINE_MAX).join('')}`)
  const all = log === '' ? added : [...log.split('\n'), ...added]
  return all.slice(-JOB_LOG_KEEP).join('\n')
}

function toUser(row: Row): UserRecord {
  return {
    id: num(row.id),
    username: str(row.username),
    passHash: str(row.pass_hash),
    salt: str(row.salt),
    createdAt: num(row.created_at),
  }
}

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })

  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true })
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA synchronous = NORMAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA busy_timeout = 5000')
  db.exec(SCHEMA)

  const userCols = 'id, username, pass_hash, salt, created_at'
  const uploadCols = 'id, job_id, filename, ext, size, chunk_size, chunks, received, sha256, status, created_by, created_at, updated_at'
  const jobCols = `id, unit_id, slug, title, summary, status, step, log, answers_json, extras_json, result_json, lesson_id, note,
    published_video, created_by, created_at, updated_at, claimed_at, heartbeat_at`
  const q = {
    ping: db.prepare('SELECT 1 AS ok'),
    userByName: db.prepare(`SELECT ${userCols} FROM users WHERE username = ?`),
    userById: db.prepare(`SELECT ${userCols} FROM users WHERE id = ?`),
    updatePassword: db.prepare('UPDATE users SET pass_hash = ?, salt = ? WHERE id = ?'),
    deleteUserSessions: db.prepare('DELETE FROM sessions WHERE user_id = ?'),
    insertUser: db.prepare(
      `INSERT INTO users (username, pass_hash, salt, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (username) DO NOTHING RETURNING ${userCols}`,
    ),
    insertSession: db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'),
    sessionByHash: db.prepare(
      `SELECT s.user_id AS user_id, s.created_at AS s_created_at, s.expires_at AS expires_at,
              u.id AS id, u.username AS username, u.pass_hash AS pass_hash, u.salt AS salt, u.created_at AS created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    ),
    extendSession: db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?'),
    deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
    purgeSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
    progressByUser: db.prepare('SELECT state, version, updated_at FROM progress WHERE user_id = ?'),
    insertProgress: db.prepare(
      'INSERT INTO progress (user_id, state, version, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT (user_id) DO NOTHING',
    ),
    updateProgress: db.prepare(
      'UPDATE progress SET state = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?',
    ),
    insertReport: db.prepare(
      'INSERT INTO reports (created_at, kind, category, message, context_json, user_id) VALUES (?, ?, ?, ?, ?, ?) RETURNING id',
    ),
    listReports: db.prepare(
      'SELECT id, created_at, kind, category, message, context_json, user_id FROM reports WHERE id < ? ORDER BY id DESC LIMIT ?',
    ),
    insertUpload: db.prepare(
      `INSERT INTO uploads (id, job_id, filename, ext, size, chunk_size, chunks, received, sha256, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, '[]', NULL, 'uploading', ?, ?, ?)`,
    ),
    insertJob: db.prepare(
      `INSERT INTO lesson_jobs (id, unit_id, slug, title, summary, status, step, log, answers_json, extras_json, result_json, lesson_id,
                                note, published_video, created_by, created_at, updated_at, claimed_at, heartbeat_at)
       VALUES (?, ?, ?, ?, ?, 'uploading', '', ?, '[]', '{"chapters":[],"callouts":[]}', NULL, ?, NULL, NULL, ?, ?, ?, NULL, NULL)`,
    ),
    insertReplacement: db.prepare(
      `INSERT INTO job_replacements (job_id, media_id, mode, captions, poster, base_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ),
    replacementByJob: db.prepare(
      'SELECT job_id, media_id, mode, captions, poster, base_json, created_at FROM job_replacements WHERE job_id = ?',
    ),
    // Newest first, by when each was made: replacements of one lesson go one at a time (one active job
    // per slug, and stale_base), so a later one that went live started from the one before. Not by
    // updated_at: a failed job's extras can still be edited, which would move it ahead.
    publishedReplacements: db.prepare(
      `SELECT ${jobCols.split(',').map((c) => `j.${c.trim()}`).join(', ')} FROM lesson_jobs j JOIN job_replacements r ON r.job_id = j.id
       WHERE j.lesson_id = ? AND j.status IN ('published', 'failed') ORDER BY j.created_at DESC, j.id DESC`,
    ),
    uploadById: db.prepare(`SELECT ${uploadCols} FROM uploads WHERE id = ?`),
    uploadByJob: db.prepare(`SELECT ${uploadCols} FROM uploads WHERE job_id = ? ORDER BY created_at DESC LIMIT 1`),
    uploadsByStatus: db.prepare(`SELECT ${uploadCols} FROM uploads WHERE status = ? ORDER BY created_at`),
    countUploading: db.prepare(`SELECT COUNT(*) AS n FROM uploads WHERE status = 'uploading'`),
    setReceived: db.prepare(`UPDATE uploads SET received = ?, updated_at = ? WHERE id = ? AND status = 'uploading'`),
    setUploadStatus: db.prepare('UPDATE uploads SET status = ?, sha256 = COALESCE(?, sha256), updated_at = ? WHERE id = ? AND status = ?'),
    jobById: db.prepare(`SELECT ${jobCols} FROM lesson_jobs WHERE id = ?`),
    listJobs: db.prepare(`SELECT ${jobCols} FROM lesson_jobs ORDER BY created_at DESC, id DESC LIMIT ?`),
    activeJobBySlug: db.prepare(
      `SELECT ${jobCols} FROM lesson_jobs WHERE slug = ? AND status NOT IN ('failed', 'rejected', 'published') ORDER BY created_at DESC LIMIT 1`,
    ),
    jobByVideo: db.prepare(`SELECT ${jobCols} FROM lesson_jobs WHERE published_video = ? ORDER BY updated_at DESC LIMIT 1`),
    jobsByVideo: db.prepare(`SELECT ${jobCols} FROM lesson_jobs WHERE published_video = ? ORDER BY updated_at DESC`),
    updateJob: db.prepare(
      `UPDATE lesson_jobs SET
         status = COALESCE(?, status), step = COALESCE(?, step), answers_json = COALESCE(?, answers_json),
         extras_json = COALESCE(?, extras_json), result_json = COALESCE(?, result_json), note = COALESCE(?, note),
         published_video = COALESCE(?, published_video), claimed_at = COALESCE(?, claimed_at),
         heartbeat_at = COALESCE(?, heartbeat_at), log = ?, updated_at = ?
       WHERE id = ? AND status = ?`,
    ),
    nextClaimable: db.prepare(
      `SELECT ${jobCols} FROM lesson_jobs WHERE status IN ('queued', 'approved') ORDER BY created_at ASC, id ASC LIMIT 1`,
    ),
    staleJobs: db.prepare(
      `SELECT ${jobCols} FROM lesson_jobs
       WHERE status IN ('processing', 'publishing') AND COALESCE(heartbeat_at, claimed_at, updated_at) < ?`,
    ),
    finishedBefore: db.prepare(`SELECT ${jobCols} FROM lesson_jobs WHERE status IN ('published', 'rejected') AND updated_at < ?`),
    insertAdminName: db.prepare('INSERT INTO admin_names (name, listed_at) VALUES (?, ?) ON CONFLICT (name) DO NOTHING'),
    adminNames: db.prepare('SELECT name, listed_at FROM admin_names'),
    deleteAdminName: db.prepare('DELETE FROM admin_names WHERE name = ?'),
  }

  function updateJob(id: string, patch: LessonJobPatch, now: number, opts: LessonJobUpdate = {}): LessonJobRecord | undefined {
    // node:sqlite is synchronous, so nothing else runs between this read and the compare-and-swap below.
    const row = q.jobById.get(id)
    if (!row) return undefined
    const current = toJob(row)
    if (opts.expectStatus && !opts.expectStatus.includes(current.status)) return undefined
    const changed = num(
      q.updateJob.run(
        patch.status ?? null,
        patch.step ?? null,
        patch.answersJson ?? null,
        patch.extrasJson ?? null,
        patch.resultJson ?? null,
        patch.note ?? null,
        patch.publishedVideo ?? null,
        patch.claimedAt ?? null,
        patch.heartbeatAt ?? null,
        appendLog(current.log, opts.log ?? [], now),
        now,
        id,
        current.status,
      ).changes,
    )
    if (changed !== 1) return undefined
    const updated = q.jobById.get(id)
    return updated ? toJob(updated) : undefined
  }

  return {
    sqlite: db,
    ping() {
      return num(q.ping.get()?.ok) === 1
    },
    findUserByUsername(username) {
      const row = q.userByName.get(username)
      return row ? toUser(row) : undefined
    },
    findUserById(id) {
      const row = q.userById.get(id)
      return row ? toUser(row) : undefined
    },
    updatePassword(userId, passHash, salt) {
      return num(q.updatePassword.run(passHash, salt, userId).changes) === 1
    },
    deleteSessionsForUser(userId) {
      return num(q.deleteUserSessions.run(userId).changes)
    },
    createUser(username, passHash, salt, createdAt) {
      const row = q.insertUser.get(username, passHash, salt, createdAt)
      return row ? toUser(row) : undefined
    },
    createSession(tokenHash, userId, createdAt, expiresAt) {
      q.insertSession.run(tokenHash, userId, createdAt, expiresAt)
    },
    findSession(tokenHash) {
      const row = q.sessionByHash.get(tokenHash)
      if (!row) return undefined
      return {
        userId: num(row.user_id),
        createdAt: num(row.s_created_at),
        expiresAt: num(row.expires_at),
        user: toUser(row),
      }
    },
    extendSession(tokenHash, expiresAt) {
      q.extendSession.run(expiresAt, tokenHash)
    },
    deleteSession(tokenHash) {
      q.deleteSession.run(tokenHash)
    },
    purgeExpiredSessions(now) {
      return num(q.purgeSessions.run(now).changes)
    },
    getProgress(userId) {
      const row = q.progressByUser.get(userId)
      if (!row) return undefined
      return { state: str(row.state), version: num(row.version), updatedAt: num(row.updated_at) }
    },
    insertProgress(userId, state, updatedAt) {
      return num(q.insertProgress.run(userId, state, updatedAt).changes) === 1
    },
    updateProgress(userId, state, baseVersion, updatedAt) {
      const changed = num(q.updateProgress.run(state, updatedAt, userId, baseVersion).changes)
      return changed === 1 ? baseVersion + 1 : undefined
    },
    insertReport(r) {
      const row = q.insertReport.get(r.createdAt, r.kind, r.category, r.message, r.contextJson, r.userId)
      return num(row?.id)
    },
    listReports({ limit, beforeId }) {
      return q.listReports.all(beforeId ?? Number.MAX_SAFE_INTEGER, limit).map(toReport)
    },
    createUploadJob(upload, job, now, replacement) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const created = replacement ? `created (replaces the video of ${job.lessonId})` : 'created'
        q.insertJob.run(job.id, job.unitId, job.slug, job.title, job.summary, appendLog('', [created], now), job.lessonId, job.createdBy, now, now)
        q.insertUpload.run(upload.id, job.id, upload.filename, upload.ext, upload.size, upload.chunkSize, upload.chunks, upload.createdBy, now, now)
        if (replacement) {
          const r = replacement
          q.insertReplacement.run(job.id, r.mediaId, r.mode, r.captions, r.poster, r.baseJson, now)
        }
        db.exec('COMMIT')
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    },
    findReplacement(jobId) {
      const row = q.replacementByJob.get(jobId)
      return row ? toReplacement(row) : undefined
    },
    latestPublishedReplacement(lessonId) {
      for (const row of q.publishedReplacements.all(lessonId)) {
        const job = toJob(row)
        if (replacementWentLive(job)) return job
      }
      return undefined
    },
    findUpload(id) {
      const row = q.uploadById.get(id)
      return row ? toUpload(row) : undefined
    },
    findUploadForJob(jobId) {
      const row = q.uploadByJob.get(jobId)
      return row ? toUpload(row) : undefined
    },
    listUploadsByStatus(status) {
      return q.uploadsByStatus.all(status).map(toUpload)
    },
    countUploading() {
      return num(q.countUploading.get()?.n)
    },
    markChunkReceived(id, n, now) {
      const row = q.uploadById.get(id)
      if (!row) return undefined
      const upload = toUpload(row)
      if (upload.status !== 'uploading') return undefined
      const received = upload.received.includes(n) ? upload.received : [...upload.received, n].sort((a, b) => a - b)
      const changed = num(q.setReceived.run(JSON.stringify(received), now, id).changes)
      return changed === 1 ? received : undefined
    },
    forgetChunk(id, n, now) {
      const row = q.uploadById.get(id)
      if (!row) return false
      const upload = toUpload(row)
      if (upload.status !== 'uploading' || !upload.received.includes(n)) return false
      const received = upload.received.filter((m) => m !== n)
      return num(q.setReceived.run(JSON.stringify(received), now, id).changes) === 1
    },
    setUploadStatus(id, status, now, opts = {}) {
      const row = q.uploadById.get(id)
      if (!row) return false
      const current = toUpload(row).status
      if (opts.from && !opts.from.includes(current)) return false
      return num(q.setUploadStatus.run(status, opts.sha256 ?? null, now, id, current).changes) === 1
    },
    findJob(id) {
      const row = q.jobById.get(id)
      return row ? toJob(row) : undefined
    },
    listJobs(limit) {
      return q.listJobs.all(limit).map(toJob)
    },
    findActiveJobBySlug(slug) {
      const row = q.activeJobBySlug.get(slug)
      return row ? toJob(row) : undefined
    },
    findJobByPublishedVideo(name) {
      const row = q.jobByVideo.get(name)
      return row ? toJob(row) : undefined
    },
    listJobsByPublishedVideo(name) {
      return q.jobsByVideo.all(name).map(toJob)
    },
    updateJob,
    claimNextJob(now) {
      // Synchronous: no other request can claim the same job between the select and the update.
      for (;;) {
        const row = q.nextClaimable.get()
        if (!row) return undefined
        const job = toJob(row)
        const status: JobStatus = job.status === 'approved' ? 'publishing' : 'processing'
        const claimed = updateJob(
          job.id,
          { status, step: 'claimed', claimedAt: now, heartbeatAt: now },
          now,
          { expectStatus: [job.status], log: [status === 'publishing' ? 'claimed by the worker to publish' : 'claimed by the worker'] },
        )
        if (claimed) return claimed
      }
    },
    requeueStaleJobs(cutoff, now) {
      const moved: LessonJobRecord[] = []
      for (const job of q.staleJobs.all(cutoff).map(toJob)) {
        const back: JobStatus = job.status === 'publishing' ? 'approved' : 'queued'
        const updated = updateJob(job.id, { status: back, step: 'requeued' }, now, {
          expectStatus: [job.status],
          log: [`the worker stopped reporting; back to ${back}`],
        })
        if (updated) moved.push(updated)
      }
      return moved
    },
    listFinishedJobsBefore(cutoff) {
      return q.finishedBefore.all(cutoff).map(toJob)
    },
    syncAdminNames(names, now) {
      const listed = new Set(names.map((name) => name.trim().toLowerCase()).filter((name) => name !== ''))
      const out = new Map<string, number>()
      db.exec('BEGIN IMMEDIATE')
      try {
        for (const name of listed) q.insertAdminName.run(name, now)
        for (const row of q.adminNames.all()) {
          const name = str(row.name).toLowerCase()
          if (listed.has(name)) out.set(name, num(row.listed_at))
          else q.deleteAdminName.run(str(row.name))
        }
        db.exec('COMMIT')
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
      return out
    },
    forgetAdminName(name) {
      return Number(q.deleteAdminName.run(name.trim().toLowerCase()).changes) > 0
    },
    close() {
      if (db.isOpen) db.close()
    },
  }
}
