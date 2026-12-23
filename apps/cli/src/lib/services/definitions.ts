import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { REPOSITORY_ROOT } from '@zk-credential/server/src/infrastructure.js';

export const SERVICE_NAMES = ['chain', 'server', 'web'] as const;
export type ServiceName = (typeof SERVICE_NAMES)[number];

export interface ServiceDefinition {
  readonly name: ServiceName;
  readonly description: string;
  /** package.json script, so the CLI and `pnpm <script>` never drift apart. */
  readonly script: string;
  /** The service is ready once this local port accepts connections. */
  readonly port: () => number;
}

/** Reads `.env` on every call: it may change while the shell is running. */
const envValue = (key: string): string | undefined => {
  const file = join(REPOSITORY_ROOT, '.env');
  return process.env[key] || (existsSync(file) ? parseEnv(readFileSync(file, 'utf8'))[key] : undefined);
};

/** Order = start order. */
export const SERVICES: readonly ServiceDefinition[] = [
  { name: 'chain', description: 'Hardhat node (local chain)', script: 'chain:node', port: () => 8545 },
  { name: 'server', description: 'Express API server', script: 'serve', port: () => Number(envValue('ZK_HTTP_PORT')) || 8787 },
  { name: 'web', description: 'Vite web UI', script: 'client', port: () => 5173 },
];

export const isServiceName = (value: string): value is ServiceName => (SERVICE_NAMES as readonly string[]).includes(value);

/** `[]` or `all` means every service; the result is always in start order. */
export const resolveServices = (requested: readonly string[]): ServiceName[] | undefined => {
  if (requested.length === 0 || requested.includes('all')) return [...SERVICE_NAMES];
  if (!requested.every(isServiceName)) return;
  return SERVICE_NAMES.filter((name) => requested.includes(name));
};
