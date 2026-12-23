import type { DatabaseSync } from 'node:sqlite';
import type { LoginAttemptStore } from '@zk-credential/core/src/application/index.js';

export const createSqliteLoginAttemptStore = (db: DatabaseSync): LoginAttemptStore => {
  const getStmt = db.prepare('SELECT failures, first_failure_at, locked_until FROM login_attempts WHERE key = ?');
  const saveStmt = db.prepare(
    'INSERT INTO login_attempts (key, failures, first_failure_at, locked_until) VALUES (?, ?, ?, ?) ' +
      'ON CONFLICT(key) DO UPDATE SET failures = excluded.failures, first_failure_at = excluded.first_failure_at, locked_until = excluded.locked_until',
  );
  const clearStmt = db.prepare('DELETE FROM login_attempts WHERE key = ?');

  return {
    get: async (key) => {
      const row = getStmt.get(key) as { failures: number; first_failure_at: number; locked_until: number | null } | undefined;
      if (!row) return;

      return {
        failures: row.failures,
        firstFailureAt: row.first_failure_at,
        lockedUntil: row.locked_until ?? undefined,
      };
    },

    save: async (key, state) => {
      saveStmt.run(key, state.failures, state.firstFailureAt, state.lockedUntil ?? null);
    },

    clear: async (key) => {
      clearStmt.run(key);
    },
  };
};
