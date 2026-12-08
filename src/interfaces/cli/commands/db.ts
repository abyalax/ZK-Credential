import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CliError, requireFlag } from '../args.js';
import { printJson } from '../context.js';
import type { Command } from './types.js';

const DATABASE_PATH = '.zk-state/identity.sqlite';

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  role: string;
  status: string;
  created_at: number;
  updated_at: number;
}

interface RefreshTokenRow {
  id: string;
  family_id: string;
  user_id: string;
  token_hash: string;
  issued_at: number;
  expires_at: number;
  used_at: number | null;
  revoked_at: number | null;
}

interface LoginAttemptRow {
  key: string;
  failures: number;
  first_failure_at: number;
  locked_until: number | null;
}

const openDatabase = (): DatabaseSync => {
  const dbPath = resolve(DATABASE_PATH);
  if (!existsSync(dbPath)) {
    throw new CliError(`Database not found at ${dbPath}. Run identity setup first.`);
  }
  return new DatabaseSync(dbPath);
};

const formatTimestamp = (timestamp: number | null): string => {
  if (!timestamp) return 'null';
  return new Date(timestamp).toISOString();
};

export const dbUsers: Command = {
  name: 'db-users',
  description: 'List all users from the identity database',
  run: async (_args, _context, io) => {
    const db = openDatabase();
    try {
      const rows = db
        .prepare('SELECT id, username, password_hash, role, status, created_at, updated_at FROM users ORDER BY created_at ASC')
        .all() as unknown as UserRow[];
      const users = rows.map((row) => ({
        id: row.id,
        username: row.username,
        passwordHash: row.password_hash,
        role: row.role,
        status: row.status,
        createdAt: formatTimestamp(row.created_at),
        updatedAt: formatTimestamp(row.updated_at),
      }));
      printJson(io, users);
      return 0;
    } finally {
      db.close();
    }
  },
};

export const dbRefreshTokens: Command = {
  name: 'db-refresh-tokens',
  description: 'List all refresh tokens from the identity database',
  run: async (_args, _context, io) => {
    const db = openDatabase();
    try {
      const rows = db
        .prepare(
          'SELECT id, family_id, user_id, token_hash, issued_at, expires_at, used_at, revoked_at FROM refresh_tokens ORDER BY issued_at DESC',
        )
        .all() as unknown as RefreshTokenRow[];
      const tokens = rows.map((row) => ({
        id: row.id,
        familyId: row.family_id,
        userId: row.user_id,
        tokenHash: row.token_hash,
        issuedAt: formatTimestamp(row.issued_at),
        expiresAt: formatTimestamp(row.expires_at),
        usedAt: formatTimestamp(row.used_at),
        revokedAt: formatTimestamp(row.revoked_at),
      }));
      printJson(io, tokens);
      return 0;
    } finally {
      db.close();
    }
  },
};

export const dbLoginAttempts: Command = {
  name: 'db-login-attempts',
  description: 'List all login attempts from the identity database',
  run: async (_args, _context, io) => {
    const db = openDatabase();
    try {
      const rows = db
        .prepare('SELECT key, failures, first_failure_at, locked_until FROM login_attempts ORDER BY first_failure_at DESC')
        .all() as unknown as LoginAttemptRow[];
      const attempts = rows.map((row) => ({
        key: row.key,
        failures: row.failures,
        firstFailureAt: formatTimestamp(row.first_failure_at),
        lockedUntil: formatTimestamp(row.locked_until),
      }));
      printJson(io, attempts);
      return 0;
    } finally {
      db.close();
    }
  },
};

export const dbTables: Command = {
  name: 'db-tables',
  description: 'List all tables in the identity database',
  run: async (_args, _context, io) => {
    const db = openDatabase();
    try {
      const rows = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as { name: string }[];
      const tables = rows.map((row) => row.name);
      printJson(io, tables);
      return 0;
    } finally {
      db.close();
    }
  },
};

export const dbSchema: Command = {
  name: 'db-schema',
  description: 'Show the schema of a table: --table <table_name>',
  run: async (args, _context, io) => {
    const tableName = args.flags.get('table');
    if (!tableName) {
      throw new CliError('--table flag is required. Usage: --table <table_name>');
    }
    const db = openDatabase();
    try {
      const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as {
        cid: number;
        name: string;
        type: string;
        notnull: number;
        dflt_value: string | null;
        pk: number;
      }[];
      const schema = rows.map((row) => ({
        cid: row.cid,
        name: row.name,
        type: row.type,
        notNull: row.notnull === 1,
        defaultValue: row.dflt_value,
        primaryKey: row.pk === 1,
      }));
      printJson(io, schema);
      return 0;
    } finally {
      db.close();
    }
  },
};

export const dbDeleteUser: Command = {
  name: 'db-delete-user',
  description: 'Delete a user by ID: --id <user_id>',
  run: async (args, _context, io) => {
    const userId = requireFlag(args, 'id');
    const db = openDatabase();
    try {
      const result = db.prepare('DELETE FROM users WHERE id = ?').run(userId);
      if (result.changes === 0) {
        throw new CliError(`User with id '${userId}' not found`);
      }
      io.stdout(`User with id '${userId}' deleted successfully\n`);
      return 0;
    } finally {
      db.close();
    }
  },
};

export const dbDeleteRefreshToken: Command = {
  name: 'db-delete-refresh-token',
  description: 'Delete a refresh token by ID: --id <token_id>',
  run: async (args, _context, io) => {
    const tokenId = requireFlag(args, 'id');
    const db = openDatabase();
    try {
      const result = db.prepare('DELETE FROM refresh_tokens WHERE id = ?').run(tokenId);
      if (result.changes === 0) {
        throw new CliError(`Refresh token with id '${tokenId}' not found`);
      }
      io.stdout(`Refresh token with id '${tokenId}' deleted successfully\n`);
      return 0;
    } finally {
      db.close();
    }
  },
};

export const dbDeleteLoginAttempt: Command = {
  name: 'db-delete-login-attempt',
  description: 'Delete a login attempt by key: --key <attempt_key>',
  run: async (args, _context, io) => {
    const key = requireFlag(args, 'key');
    const db = openDatabase();
    try {
      const result = db.prepare('DELETE FROM login_attempts WHERE key = ?').run(key);
      if (result.changes === 0) {
        throw new CliError(`Login attempt with key '${key}' not found`);
      }
      io.stdout(`Login attempt with key '${key}' deleted successfully\n`);
      return 0;
    } finally {
      db.close();
    }
  },
};
