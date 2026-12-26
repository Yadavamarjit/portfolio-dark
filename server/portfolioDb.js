import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { sources } from '../src/data/assistantKnowledge.js';

let documents;

export function portfolioDataDirectory() {
  return process.env.PORTFOLIO_DB_DIR || join(process.env.VERCEL ? tmpdir() : process.cwd(), '.portfolio-data');
}

export function portfolioDocuments() {
  if (documents) return documents;
  const directory = portfolioDataDirectory();
  mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(join(directory, 'knowledge.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout = 5000; CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, payload TEXT NOT NULL); BEGIN IMMEDIATE');
    const write = db.prepare('INSERT INTO documents VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload WHERE payload <> excluded.payload');
    for (const source of sources) write.run(source.id, JSON.stringify(source));
    db.prepare('DELETE FROM documents WHERE id NOT IN (SELECT value FROM json_each(?))').run(JSON.stringify(sources.map(s => s.id)));
    const records = db.prepare('SELECT payload FROM documents ORDER BY rowid').all();
    db.exec('COMMIT');
    documents = records.map(row => JSON.parse(row.payload));
    return documents;
  } finally {
    db.close();
  }
}
