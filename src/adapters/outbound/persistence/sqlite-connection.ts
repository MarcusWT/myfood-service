import Database from 'better-sqlite3';

/**
 * Opens a SQLite connection with the project's standard pragmas. Must run
 * before migrations: `foreign_keys` is a no-op inside a transaction.
 */
export function openDatabase(dbPath: string): Database.Database {
  const db = new Database(dbPath);
  db.pragma('busy_timeout = 5000');
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  return db;
}
