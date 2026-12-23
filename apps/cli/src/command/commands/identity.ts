import { randomBytes } from 'node:crypto';
import { type ParsedArgs, requireFlag } from '../../args.js';
import type { CliContext, CliIo } from '../../context.js';
import { printJson, withIdentityContainer } from '../../context.js';
import type { Command } from './types.js';

/**
 * Identity management commands (docs/architecture/authentication.md, section "CLI and Account Provisioning").
 * All commands are gated by the 'auth' feature flag.
 */

type Role = 'admin' | 'issuer' | 'holder' | 'verifier';

type IdentityResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

type IdentityContainerLike = Parameters<Parameters<typeof withIdentityContainer>[1]>[0];

/** Builds an identity command, which is always gated by the 'auth' feature. */
const identityCommand = (name: string, description: string, run: Command['run']): Command => ({
  name,
  description,
  feature: 'auth',
  run,
});

const roleFlag = (args: ParsedArgs): Role => requireFlag(args, 'role') as Role;

/** Runs one identity use case, prints its outcome and returns the exit code. */
const runIdentityAction = <T>(
  context: CliContext,
  io: CliIo,
  action: (identity: IdentityContainerLike) => Promise<IdentityResult<T>>,
  onSuccess: (value: T) => string,
): Promise<number> =>
  withIdentityContainer(context, async (identity) => {
    const result = await action(identity);
    if (!result.ok) {
      io.stderr(`Error: ${result.error}`);
      return 1;
    }
    io.stdout(onSuccess(result.value));
    return 0;
  });

const authSecret = identityCommand('auth-secret', 'Generate a random JWT secret (32 bytes)', async (_args, _context, io) => {
  const secret = randomBytes(32).toString('hex');
  io.stdout(`ZK_JWT_SECRET=${secret}`);
  return 0;
});

const authMigrate = identityCommand('auth-migrate', 'Apply identity database migrations', async (_args, context, io) => {
  await withIdentityContainer(context, async (_identity) => {
    // NOSONAR(S7503): withIdentityContainer requires Promise-returning callback
    io.stdout('Database migrations applied successfully.');
  });
  return 0;
});

const userCreate = identityCommand('user-create', 'Create a user account', async (args, context, io) => {
  const username = requireFlag(args, 'username');
  const role = roleFlag(args);
  const password = requireFlag(args, 'password');

  return runIdentityAction(
    context,
    io,
    (identity) => identity.createUser({ username, password, role }),
    (user) => `User created: ${user.username} (${user.role})`,
  );
});

const userList = identityCommand('user-list', 'List user accounts', async (_args, context, io) => {
  return await withIdentityContainer(context, async (identity) => {
    const users = await identity.listUsers();
    printJson(io, users);
    return 0;
  });
});

const userSetRole = identityCommand('user-set-role', 'Change a user role', async (args, context, io) => {
  const username = requireFlag(args, 'username');
  const role = roleFlag(args);

  return runIdentityAction(
    context,
    io,
    (identity) => identity.setUserRole({ username, role }),
    (user) => `User role updated: ${user.username} -> ${user.role}`,
  );
});

/** Shared shape of commands that act on one user identified by `--username`. */
const usernameCommand = <T>(
  name: string,
  description: string,
  act: (identity: IdentityContainerLike, username: string) => Promise<IdentityResult<T>>,
  onSuccess: (value: T, username: string) => string,
): Command =>
  identityCommand(name, description, async (args, context, io) => {
    const username = requireFlag(args, 'username');

    return runIdentityAction(
      context,
      io,
      (identity) => act(identity, username),
      (value) => onSuccess(value, username),
    );
  });

/** Shared shape of `user-disable` and `user-enable`. */
const setUserStatusCommand = (name: string, description: string, status: 'active' | 'disabled', verb: string) =>
  usernameCommand(
    name,
    description,
    (identity, username) => identity.setUserStatus({ username, status }),
    (user) => `${verb}: ${user.username}`,
  );

const userDisable = setUserStatusCommand('user-disable', 'Disable a user account', 'disabled', 'User disabled');
const userEnable = setUserStatusCommand('user-enable', 'Enable a user account', 'active', 'User enabled');

const userResetPassword = identityCommand('user-reset-password', 'Reset a user password', async (args, context, io) => {
  const username = requireFlag(args, 'username');
  const newPassword = requireFlag(args, 'password');

  return runIdentityAction(
    context,
    io,
    (identity) => identity.resetPassword({ username, newPassword }),
    () => `Password reset for user: ${username}`,
  );
});

const sessionRevoke = usernameCommand(
  'session-revoke',
  'Revoke all sessions for a user',
  (identity, username) => identity.revokeSessions({ username }),
  (_value, username) => `All sessions revoked for user: ${username}`,
);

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
