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

export interface Db {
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
`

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
  }

  return {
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
    close() {
      if (db.isOpen) db.close()
    },
  }
}
