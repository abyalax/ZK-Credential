import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const DATABASE_PATH = '.zk-state/identity.sqlite';
const CURRENT_VERSION = 1;

/**
 * Opens or creates the identity SQLite database at `.zk-state/identity.sqlite`. This function
 * initializes PRAGMAs, checks the schema version, and applies pending migrations idempotently.
 *
 * The database is stored separately from credential and challenge JSON files to keep identity
 * concerns isolated. Migration 0001 creates the `users`, `refresh_tokens`, and `login_attempts`
 * tables with appropriate indexes and constraints.
 *
 * @throws If the database schema version is newer than the running application (version mismatch).
 */
export const openIdentityDatabase = (): DatabaseSync => {
  const dbPath = resolve(DATABASE_PATH);

  if (!existsSync(dbPath)) {
    const dir = resolve(DATABASE_PATH, '..');
    mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);

  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  const versionRow = db.prepare('PRAGMA user_version').get() as { user_version: number };
  const currentVersion = versionRow.user_version;

  if (currentVersion > CURRENT_VERSION) {
    db.close();
    throw new Error(
      `Database schema version ${currentVersion} is newer than application version ${CURRENT_VERSION}. ` +
        'Please upgrade the application or reset the database.',
    );
  }

  if (currentVersion < CURRENT_VERSION) {
    applyMigrations(db, currentVersion);
  }

  return db;
};

const applyMigrations = (db: DatabaseSync, fromVersion: number): void => {
  if (fromVersion < 1) {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    const migrationPath = resolve(__dirname, './migrations/0001-identity.sql');
    const migrationSql = readFileSync(migrationPath, 'utf-8');
    db.exec(migrationSql);
    db.exec('PRAGMA user_version = 1;');
  }
};
