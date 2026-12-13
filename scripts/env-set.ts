import { readEnv, writeEnv } from './utils/env.js';

/**
 * CLI script to replace key-value pairs in .env file.
 * Usage: pnpm env:set KEY=VALUE KEY2=VALUE2 ...
 *
 * Examples:
 *   pnpm env:set ISSUER_ID=univ-a ISSUER_NAME="University A"
 *   pnpm env:set CHAIN_RPC_URL=http://127.0.0.1:8545
 */

const args = process.argv.slice(2);

if (args.length === 0) {
  console.error('Usage: pnpm env:set KEY=VALUE KEY2=VALUE2 ...');
  console.error('Example: pnpm env:set ISSUER_ID=univ-a ISSUER_NAME="University A"');
  process.exit(1);
}

const updates: Record<string, string> = {};

for (const arg of args) {
  const eqIndex = arg.indexOf('=');
  if (eqIndex === -1) {
    console.error(`Invalid argument: ${arg}. Expected format KEY=VALUE`);
    process.exit(1);
  }

  const key = arg.slice(0, eqIndex).trim();
  const value = arg.slice(eqIndex + 1).trim();

  if (!key) {
    console.error(`Invalid argument: ${arg}. Key cannot be empty`);
    process.exit(1);
  }

  updates[key] = value;
}

try {
  const currentEnv = await readEnv();
  const updatedEnv = { ...currentEnv, ...updates };
  await writeEnv(updatedEnv);

  console.log('Updated .env with:');
  for (const [key, value] of Object.entries(updates)) {
    console.log(`  ${key}=${value}`);
  }
} catch (error) {
  console.error(`Error updating .env: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
