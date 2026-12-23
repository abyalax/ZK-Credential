import type { DatabaseSync } from 'node:sqlite';
import type { UserRepository } from '@zk-credential/core/src/application/index.js';
import { asUserId, type User } from '@zk-credential/core/src/domain/index.js';

type UserRow = {
  id: string;
  username: string;
  role: string;
  status: string;
  created_at: number;
  updated_at: number;
};

const rowToUser = (row: UserRow): User => ({
  id: asUserId(row.id),
  username: row.username,
  role: row.role as User['role'],
  status: row.status as User['status'],
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const prepareStatements = (db: DatabaseSync) => ({
  createStmt: db.prepare(
    'INSERT INTO users (id, username, password_hash, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ),
  findCredentialsStmt: db.prepare(
    'SELECT id, username, password_hash, role, status, created_at, updated_at FROM users WHERE username = ? COLLATE NOCASE',
  ),
  findByIdStmt: db.prepare('SELECT id, username, role, status, created_at, updated_at FROM users WHERE id = ?'),
  updateRoleStmt: db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?'),
  updateStatusStmt: db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?'),
  updatePasswordHashStmt: db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?'),
  listStmt: db.prepare('SELECT id, username, role, status, created_at, updated_at FROM users ORDER BY created_at ASC'),
});

export const createSqliteUserRepository = (db: DatabaseSync): UserRepository => {
  const stmts = prepareStatements(db);

  return {
    create: async (user, passwordHash) => {
      stmts.createStmt.run(user.id, user.username, passwordHash, user.role, user.status, user.createdAt, user.updatedAt);
    },

    findCredentialsByUsername: async (normalizedUsername) => {
      const row = stmts.findCredentialsStmt.get(normalizedUsername) as (UserRow & { password_hash: string }) | undefined;
      if (!row) return;

      return { user: rowToUser(row), passwordHash: row.password_hash };
    },

    findById: async (id) => {
      const row = stmts.findByIdStmt.get(id) as UserRow | undefined;
      if (!row) return;

      return rowToUser(row);
    },

    updateRole: async (id, role, now) => {
      stmts.updateRoleStmt.run(role, now, id);
    },

    updateStatus: async (id, status, now) => {
      stmts.updateStatusStmt.run(status, now, id);
    },

    updatePasswordHash: async (id, passwordHash, now) => {
      stmts.updatePasswordHashStmt.run(passwordHash, now, id);
    },

    list: async () => {
      const rows = stmts.listStmt.all() as Array<UserRow>;
      return rows.map(rowToUser);
    },
  };
};
