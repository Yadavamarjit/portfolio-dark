import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { portfolioDataDirectory } from './portfolioDb.js';

let db;

export function chatDatabase() {
  if (db) return db;
  const directory = portfolioDataDirectory();
  mkdirSync(directory, { recursive: true });
  const database = new DatabaseSync(join(directory, 'chat.sqlite'));
  database.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS visitors (
      id TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      visitor_id TEXT NOT NULL REFERENCES visitors(id),
      project_id TEXT,
      title TEXT NOT NULL DEFAULT 'New chat',
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_by_visitor ON sessions(visitor_id, updated_at);
    CREATE TABLE IF NOT EXISTS turns (
      sequence INTEGER PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id),
      message_id TEXT NOT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      UNIQUE(session_id, message_id)
    );
  `);
  db = database;
  return db;
}

export function createChat(visitorId, projectId) {
  const database = chatDatabase();
  const id = randomUUID();
  const now = Date.now();
  database.exec('BEGIN IMMEDIATE');
  try {
    database.prepare('INSERT OR IGNORE INTO visitors VALUES (?, ?)').run(visitorId, now);
    database.prepare('INSERT INTO sessions (id, visitor_id, project_id, updated_at) VALUES (?, ?, ?, ?)')
      .run(id, visitorId, projectId, now);
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
  return { id, projectId, messages: [] };
}

export function listChats(visitorId) {
  return chatDatabase().prepare(`
    SELECT id, project_id AS projectId, title FROM sessions
    WHERE visitor_id = ? ORDER BY updated_at DESC, rowid DESC
  `).all(visitorId);
}

export function getChat(visitorId, sessionId) {
  return chatDatabase().prepare('SELECT id, project_id AS projectId FROM sessions WHERE visitor_id = ? AND id = ?')
    .get(visitorId, sessionId);
}

function readTurn(row) {
  return { question: row.question, ...JSON.parse(row.answer) };
}

export function getTurns(sessionId) {
  return chatDatabase().prepare('SELECT question, answer FROM turns WHERE session_id = ? ORDER BY sequence')
    .all(sessionId).map(readTurn);
}

export function getTurn(sessionId, messageId) {
  const row = chatDatabase().prepare('SELECT question, answer FROM turns WHERE session_id = ? AND message_id = ?')
    .get(sessionId, messageId);
  return row && readTurn(row);
}

export function saveTurn(sessionId, messageId, question, answer) {
  const database = chatDatabase();
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = database.prepare(`
      INSERT INTO turns (session_id, message_id, question, answer) VALUES (?, ?, ?, ?)
      ON CONFLICT(session_id, message_id) DO NOTHING
    `).run(sessionId, messageId, question, JSON.stringify(answer));
    if (result.changes) {
      database.prepare(`
        UPDATE sessions SET updated_at = ?, title = CASE
          WHEN (SELECT count(*) FROM turns WHERE session_id = ?) = 1 THEN ? ELSE title END
        WHERE id = ?
      `).run(Date.now(), sessionId, question.replace(/\s+/g, ' ').slice(0, 80), sessionId);
    }
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
  return getTurn(sessionId, messageId);
}
