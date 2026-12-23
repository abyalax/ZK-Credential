import { CONFIGURATION_IDS } from '@zk-credential/core/src/application/index.js';

/** How the shell asks for one flag. */
export interface Input {
  readonly flag: string;
  readonly message: string;
  readonly kind: 'text' | 'password' | 'select' | 'credential' | 'challenge' | 'proof';
  readonly options?: readonly string[];
  readonly placeholder?: string;
}

const text = (flag: string, message: string, placeholder?: string): Input => ({
  flag,
  message,
  kind: 'text',
  ...(placeholder ? { placeholder } : {}),
});
const select = (flag: string, message: string, options: readonly string[]): Input => ({ flag, message, kind: 'select', options });
const pick = (flag: string, message: string, kind: 'credential' | 'challenge' | 'proof'): Input => ({ flag, message, kind });

const USERNAME = text('username', 'Username');
const PASSWORD: Input = { flag: 'password', message: 'Password', kind: 'password' };
const ROLE = select('role', 'Role', ['admin', 'issuer', 'holder', 'verifier']);
const VERIFIER = text('verifier-id', 'Verifier ID', 'verifier-a');
const THRESHOLD = text('threshold', 'GPA threshold', '3.50');
const CONFIGURATION = select('configuration', 'Configuration', CONFIGURATION_IDS);

/** Required flags per command. Optional flags can be typed inline, e.g. `credentials --mine`. */
export const REQUIRED_INPUTS: Readonly<Record<string, readonly Input[]>> = {
  issue: [
    text('student-number', 'Student number', '2210001'),
    text('name', 'Full name'),
    text('degree', 'Degree', 'S1 Informatika'),
    text('graduation-date', 'Graduation date', 'YYYY-MM-DD'),
    text('gpa', 'GPA', '3.75'),
  ],
  'diploma-issue': [pick('credential-id', 'Credential', 'credential')],
  'diploma-verify': [text('file', 'Diploma PDF path')],
  challenge: [VERIFIER],
  prove: [pick('credential-id', 'Credential', 'credential'), pick('challenge', 'Challenge', 'challenge'), VERIFIER, THRESHOLD],
  verify: [pick('proof', 'Proof file', 'proof'), VERIFIER, THRESHOLD],
  run: [CONFIGURATION, text('scenario', 'Scenario ID (see `scenarios`)', 'valid-accepted')],
  'db-schema': [text('table', 'Table name', 'users')],
  'db-delete-user': [text('id', 'User ID')],
  'db-delete-refresh-token': [text('id', 'Token ID')],
  'db-delete-login-attempt': [text('key', 'Attempt key')],
  'user-create': [USERNAME, ROLE, PASSWORD],
  'user-set-role': [USERNAME, ROLE],
  'user-disable': [USERNAME],
  'user-enable': [USERNAME],
  'user-reset-password': [USERNAME, PASSWORD],
  'session-revoke': [USERNAME],
};

/** Commands that change accounts or delete rows ask first. */
export const DESTRUCTIVE: ReadonlySet<string> = new Set([
  'db-delete-user',
  'db-delete-refresh-token',
  'db-delete-login-attempt',
  'user-disable',
  'session-revoke',
]);
