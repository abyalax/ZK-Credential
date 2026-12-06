import { requireFlag } from '../args.js';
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
    // TODO: Implement after identity container is available
    io.stderr('Command not yet implemented: identity container required');
    return 1;
  },
};

const authMigrate: Command = {
  name: 'auth-migrate',
  description: 'Apply identity database migrations',
  feature: 'auth',
  run: async (_args, _context, io) => {
    // TODO: Implement after identity container is available
    io.stderr('Command not yet implemented: identity container required');
    return 1;
  },
};

const userCreate: Command = {
  name: 'user-create',
  description: 'Create a user account',
  feature: 'auth',
  run: async (args, _context, io) => {
    const _username = requireFlag(args, 'username');
    const _role = requireFlag(args, 'role');

    // TODO: Implement after identity container is available
    io.stderr('Command not yet implemented: identity container required');
    return 1;
  },
};

const userList: Command = {
  name: 'user-list',
  description: 'List user accounts',
  feature: 'auth',
  run: async (_args, _context, io) => {
    // TODO: Implement after identity container is available
    io.stderr('Command not yet implemented: identity container required');
    return 1;
  },
};

const userSetRole: Command = {
  name: 'user-set-role',
  description: 'Change a user role',
  feature: 'auth',
  run: async (args, _context, io) => {
    const _username = requireFlag(args, 'username');
    const _role = requireFlag(args, 'role');

    // TODO: Implement after identity container is available
    io.stderr('Command not yet implemented: identity container required');
    return 1;
  },
};

const userDisable: Command = {
  name: 'user-disable',
  description: 'Disable a user account',
  feature: 'auth',
  run: async (args, _context, io) => {
    const _username = requireFlag(args, 'username');

    // TODO: Implement after identity container is available
    io.stderr('Command not yet implemented: identity container required');
    return 1;
  },
};

const userEnable: Command = {
  name: 'user-enable',
  description: 'Enable a user account',
  feature: 'auth',
  run: async (args, _context, io) => {
    const _username = requireFlag(args, 'username');

    // TODO: Implement after identity container is available
    io.stderr('Command not yet implemented: identity container required');
    return 1;
  },
};

const userResetPassword: Command = {
  name: 'user-reset-password',
  description: 'Reset a user password',
  feature: 'auth',
  run: async (args, _context, io) => {
    const _username = requireFlag(args, 'username');

    // TODO: Implement after identity container is available (password prompt needed)
    io.stderr('Command not yet implemented: identity container required');
    return 1;
  },
};

const sessionRevoke: Command = {
  name: 'session-revoke',
  description: 'Revoke all sessions for a user',
  feature: 'auth',
  run: async (args, _context, io) => {
    const _username = requireFlag(args, 'username');

    // TODO: Implement after identity container is available
    io.stderr('Command not yet implemented: identity container required');
    return 1;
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
