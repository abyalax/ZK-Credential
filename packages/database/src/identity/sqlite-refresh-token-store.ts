import type { DatabaseSync } from 'node:sqlite';
import type { RefreshTokenStore } from '@zk-credential/core/src/application/index.js';
import { asUserId } from '@zk-credential/core/src/domain/index.js';

/** One row of the refresh_tokens table, as SQLite returns it. */
export interface RefreshTokenRow {
  id: string;
  family_id: string;
  user_id: string;
  token_hash: string;
  issued_at: number;
  expires_at: number;
  used_at: number | null;
  revoked_at: number | null;
}

export const createSqliteRefreshTokenStore = (db: DatabaseSync): RefreshTokenStore => {
  const createStmt = db.prepare(
    'INSERT INTO refresh_tokens (id, family_id, user_id, token_hash, issued_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const findByIdStmt = db.prepare(
    'SELECT id, family_id, user_id, token_hash, issued_at, expires_at, used_at, revoked_at FROM refresh_tokens WHERE id = ?',
  );
  const markUsedStmt = db.prepare('UPDATE refresh_tokens SET used_at = ? WHERE id = ?');
  const revokeFamilyStmt = db.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE family_id = ? AND revoked_at IS NULL');
  const revokeAllForUserStmt = db.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL');

  return {
    create: async (record) => {
      createStmt.run(record.id, record.familyId, record.userId, record.tokenHash, record.issuedAt, record.expiresAt);
    },

    findById: async (id) => {
      const row = findByIdStmt.get(id) as RefreshTokenRow | undefined;
      if (!row) return;

      return {
        id: row.id,
        familyId: row.family_id,
        userId: asUserId(row.user_id),
        tokenHash: row.token_hash,
        issuedAt: row.issued_at,
        expiresAt: row.expires_at,
        usedAt: row.used_at ?? undefined,
        revokedAt: row.revoked_at ?? undefined,
      };
    },

    markUsed: async (id, at) => {
      markUsedStmt.run(at, id);
    },

    revokeFamily: async (familyId, at) => {
      revokeFamilyStmt.run(at, familyId);
    },

    revokeAllForUser: async (userId, at) => {
      revokeAllForUserStmt.run(at, userId);
    },
  };
};
