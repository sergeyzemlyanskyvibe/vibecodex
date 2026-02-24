import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { config } from '../config';
import { up as migration001 } from './migrations/001_initial';
import { up as migration002 } from './migrations/002_skill_allocation';

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return db;
}

export function initDb(dbPath?: string): Database.Database {
  const resolvedPath = dbPath || path.resolve(config.dbPath);
  const dir = path.dirname(resolvedPath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(resolvedPath);

  // Enable WAL mode for better concurrent read performance
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  runMigrations(db);
  return db;
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}

function runMigrations(database: Database.Database): void {
  const migrations = [
    { version: 1, up: migration001 },
    { version: 2, up: migration002 },
  ];

  // Check current version
  let currentVersion = 0;
  try {
    const row = database.prepare(
      `SELECT MAX(version) as version FROM schema_migrations`
    ).get() as { version: number } | undefined;
    currentVersion = row?.version || 0;
  } catch {
    // Table doesn't exist yet, will be created by migration
  }

  for (const migration of migrations) {
    if (migration.version > currentVersion) {
      database.transaction(() => {
        migration.up(database);
      })();
    }
  }
}
