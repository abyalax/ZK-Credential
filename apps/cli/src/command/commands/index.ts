import { bench } from './bench.js';
import {
  dbDeleteLoginAttempt,
  dbDeleteRefreshToken,
  dbDeleteUser,
  dbLoginAttempts,
  dbRefreshTokens,
  dbSchema,
  dbTables,
  dbUsers,
} from './db.js';
import { shell, up } from './dev.js';
import { diplomaCert, diplomaIssue, diplomaVerify } from './diploma.js';
import { docs } from './docs.js';
import { features } from './features.js';
import { identityCommands } from './identity.js';
import { challenge, issue, prove, verify } from './protocol.js';
import { challenges, credentials, issuerInfo, run, scenarios } from './query.js';
import { keygen, registerIssuer } from './setup.js';
import { resetState } from './state.js';
import type { Command } from './types.js';

export type { Command } from './types.js';

/** Order = order in the help text: simulation flow first. */
export const protocolCommands: readonly Command[] = [
  docs,
  keygen,
  registerIssuer,
  issue,
  diplomaCert,
  diplomaIssue,
  diplomaVerify,
  challenge,
  prove,
  verify,
  issuerInfo,
  credentials,
  challenges,
  scenarios,
  run,
  bench,
  features,
  dbUsers,
  dbRefreshTokens,
  dbLoginAttempts,
  dbTables,
  dbSchema,
  dbDeleteUser,
  dbDeleteRefreshToken,
  dbDeleteLoginAttempt,
  resetState,
  ...identityCommands,
  shell,
  up,
];
