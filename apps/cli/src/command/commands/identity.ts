import { randomBytes } from 'node:crypto';
import { requireFlag } from '../../args.js';
import { printJson, withIdentityContainer } from '../../context.js';
import type { Command } from './types.js';

/**
 * Identity management commands (docs/architecture/authentication.md, section "CLI and Account Provisioning").
 * All commands are gated by the 'auth' feature flag.
 */

const authSecret: Command = {
  name: 'auth-secret',
  description: 'Generate a random JWT secret (32 bytes)',
  feature: 'auth',
  run: async (_args, _context, io) => {
    const secret = randomBytes(32).toString('hex');
    io.stdout(`ZK_JWT_SECRET=${secret}`);
    return 0;
  },
};

const authMigrate: Command = {
  name: 'auth-migrate',
  description: 'Apply identity database migrations',
  feature: 'auth',
  run: async (_args, context, io) => {
    await withIdentityContainer(context, async (_identity) => {
      // NOSONAR(S7503): withIdentityContainer requires Promise-returning callback
      io.stdout('Database migrations applied successfully.');
    });
    return 0;
  },
};

const userCreate: Command = {
  name: 'user-create',
  description: 'Create a user account',
  feature: 'auth',
  run: async (args, context, io) => {
    const username = requireFlag(args, 'username');
    const role = requireFlag(args, 'role') as 'admin' | 'issuer' | 'holder' | 'verifier';
    const password = requireFlag(args, 'password');

    return await withIdentityContainer(context, async (identity) => {
      const result = await identity.createUser({ username, password, role });
      if (!result.ok) {
        io.stderr(`Error: ${result.error}`);
        return 1;
      }
      io.stdout(`User created: ${result.value.username} (${result.value.role})`);
      return 0;
    });
  },
};

const userList: Command = {
  name: 'user-list',
  description: 'List user accounts',
  feature: 'auth',
  run: async (_args, context, io) => {
    return await withIdentityContainer(context, async (identity) => {
      const users = await identity.listUsers();
      printJson(io, users);
      return 0;
    });
  },
};

const userSetRole: Command = {
  name: 'user-set-role',
  description: 'Change a user role',
  feature: 'auth',
  run: async (args, context, io) => {
    const username = requireFlag(args, 'username');
    const role = requireFlag(args, 'role') as 'admin' | 'issuer' | 'holder' | 'verifier';

    return await withIdentityContainer(context, async (identity) => {
      const result = await identity.setUserRole({ username, role });
      if (!result.ok) {
        io.stderr(`Error: ${result.error}`);
        return 1;
      }
      io.stdout(`User role updated: ${result.value.username} -> ${result.value.role}`);
      return 0;
    });
  },
};

const userDisable: Command = {
  name: 'user-disable',
  description: 'Disable a user account',
  feature: 'auth',
  run: async (args, context, io) => {
    const username = requireFlag(args, 'username');

    return await withIdentityContainer(context, async (identity) => {
      const result = await identity.setUserStatus({ username, status: 'disabled' });
      if (!result.ok) {
        io.stderr(`Error: ${result.error}`);
        return 1;
      }
      io.stdout(`User disabled: ${result.value.username}`);
      return 0;
    });
  },
};

const userEnable: Command = {
  name: 'user-enable',
  description: 'Enable a user account',
  feature: 'auth',
  run: async (args, context, io) => {
    const username = requireFlag(args, 'username');

    return await withIdentityContainer(context, async (identity) => {
      const result = await identity.setUserStatus({ username, status: 'active' });
      if (!result.ok) {
        io.stderr(`Error: ${result.error}`);
        return 1;
      }
      io.stdout(`User enabled: ${result.value.username}`);
      return 0;
    });
  },
};

const userResetPassword: Command = {
  name: 'user-reset-password',
  description: 'Reset a user password',
  feature: 'auth',
  run: async (args, context, io) => {
    const username = requireFlag(args, 'username');
    const newPassword = requireFlag(args, 'password');

    return await withIdentityContainer(context, async (identity) => {
      const result = await identity.resetPassword({ username, newPassword });
      if (!result.ok) {
        io.stderr(`Error: ${result.error}`);
        return 1;
      }
      io.stdout(`Password reset for user: ${username}`);
      return 0;
    });
  },
};

const sessionRevoke: Command = {
  name: 'session-revoke',
  description: 'Revoke all sessions for a user',
  feature: 'auth',
  run: async (args, context, io) => {
    const username = requireFlag(args, 'username');

    return await withIdentityContainer(context, async (identity) => {
      const result = await identity.revokeSessions({ username });
      if (!result.ok) {
        io.stderr(`Error: ${result.error}`);
        return 1;
      }
      io.stdout(`All sessions revoked for user: ${username}`);
      return 0;
    });
  },
};

export const identityCommands: readonly Command[] = [
  authSecret,
  authMigrate,
  userCreate,
  userList,
  userSetRole,
  userDisable,
  userEnable,
  userResetPassword,
  sessionRevoke,
];
