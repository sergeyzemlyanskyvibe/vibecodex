import Database from 'better-sqlite3';

export function up(db: Database.Database): void {
  // Add allocated_points column for skill point tracking
  db.exec(`ALTER TABLE skill_progress ADD COLUMN allocated_points INTEGER NOT NULL DEFAULT 0`);

  // Record migration
  db.prepare(`INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)`).run(2);
}
