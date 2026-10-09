import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { STATUSES } from './constants.js'

export function openDatabase(file = ':memory:') {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new Database(file)
  db.pragma('foreign_keys = ON')
  if (file !== ':memory:') db.pragma('journal_mode = WAL')
  migrate(db)
  return db
}

function migrate(db) {
  const statusList = STATUSES.map((s) => `'${s}'`).join(', ')
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY,
      name          TEXT NOT NULL,
      email         TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS applications (
      id           INTEGER PRIMARY KEY,
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company      TEXT NOT NULL,
      role         TEXT NOT NULL,
      status       TEXT NOT NULL CHECK (status IN (${statusList})),
      location     TEXT NOT NULL DEFAULT '',
      url          TEXT NOT NULL DEFAULT '',
      notes        TEXT NOT NULL DEFAULT '',
      applied_date TEXT,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_applications_user_status ON applications (user_id, status);
  `)
}
