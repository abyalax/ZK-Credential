import type { RefreshTokenStore } from '@zk-credential/core/src/application/index.js';
import type { RefreshTokenRecord, UserId } from '@zk-credential/core/src/domain/index.js';

/** Test double, equivalent to `createSqliteRefreshTokenStore` but backed by a `Map`. */
export const createInMemoryRefreshTokenStore = (): RefreshTokenStore => {
  const byId = new Map<string, RefreshTokenRecord>();

  return {
    create: async (record) => {
      byId.set(record.id, { ...record });
    },
    findById: async (id) => byId.get(id),
    markUsed: async (id, at) => {
      const record = byId.get(id);
      if (record) byId.set(id, { ...record, usedAt: at });
    },
    revokeFamily: async (familyId, at) => {
      for (const [id, record] of byId) {
        if (record.familyId === familyId && record.revokedAt === undefined) byId.set(id, { ...record, revokedAt: at });
      }
    },
    revokeAllForUser: async (userId: UserId, at) => {
      for (const [id, record] of byId) {
        if (record.userId === userId && record.revokedAt === undefined) byId.set(id, { ...record, revokedAt: at });
      }
    },
  };
};
