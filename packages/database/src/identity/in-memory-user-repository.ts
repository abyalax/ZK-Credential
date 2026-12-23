import type { UserCredentials, UserRepository } from '@zk-credential/core/src/application/index.js';
import { normalizeUsername, type User, type UserId } from '@zk-credential/core/src/domain/index.js';

/** Test double. Keyed by normalized username so lookups mirror the SQLite `COLLATE NOCASE` unique index. */
export const createInMemoryUserRepository = (): UserRepository => {
  const byId = new Map<UserId, User>();
  const hashes = new Map<UserId, string>();
  const idByUsername = new Map<string, UserId>();

  return {
    create: async (user, passwordHash) => {
      byId.set(user.id, user);
      hashes.set(user.id, passwordHash);
      idByUsername.set(normalizeUsername(user.username), user.id);
    },
    findCredentialsByUsername: async (normalizedUsername): Promise<UserCredentials | undefined> => {
      const id = idByUsername.get(normalizedUsername);
      if (!id) return;
      const user = byId.get(id);
      const passwordHash = hashes.get(id);
      return user && passwordHash !== undefined ? { user, passwordHash } : undefined;
    },
    findById: async (id) => byId.get(id),
    updateRole: async (id, role, now) => {
      const user = byId.get(id);
      if (user) byId.set(id, { ...user, role, updatedAt: now });
    },
    updateStatus: async (id, status, now) => {
      const user = byId.get(id);
      if (user) byId.set(id, { ...user, status, updatedAt: now });
    },
    updatePasswordHash: async (id, passwordHash, now) => {
      hashes.set(id, passwordHash);
      const user = byId.get(id);
      if (user) byId.set(id, { ...user, updatedAt: now });
    },
    list: async () => [...byId.values()].sort((a, b) => a.createdAt - b.createdAt),
  };
};
