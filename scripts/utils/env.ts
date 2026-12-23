import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '@zk-credential/proof-system/src/engine/artifact-paths.js';

const ENV_FILE = join(REPOSITORY_ROOT, '.env');

/**
 * Read .env file and return as key-value pairs
 */
export async function readEnv(): Promise<Record<string, string>> {
  try {
    const content = await readFile(ENV_FILE, 'utf-8');
    const env: Record<string, string> = {};

    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      // Skip empty lines and comments
      if (!trimmed || trimmed.startsWith('#')) continue;

      const [key, ...valueParts] = trimmed.split('=');
      if (key) {
        env[key.trim()] = valueParts.join('=').trim();
      }
    }

    return env;
  } catch (error) {
    // If .env doesn't exist, return empty object
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return {};
    }
    throw error;
  }
}

/**
 * Load .env content, falling back to .env.example if .env doesn't exist
 */
async function loadEnvContent(): Promise<string> {
  try {
    return await readFile(ENV_FILE, 'utf-8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      try {
        return await readFile(join(REPOSITORY_ROOT, '.env.example'), 'utf-8');
      } catch {
        return '';
      }
    }
    throw error;
  }
}

/**
 * Check if a line is a comment or empty
 */
function isCommentOrEmpty(line: string): boolean {
  const trimmed = line.trim();
  return !trimmed || trimmed.startsWith('#');
}

/**
 * Extract key from an env line, or return null if not a key-value pair
 */
function extractKey(line: string): string | null {
  const trimmed = line.trim();
  const eqIndex = trimmed.indexOf('=');
  if (eqIndex === -1) return null;
  return trimmed.substring(0, eqIndex).trim() || null;
}

/**
 * Write .env file with given key-value pairs
 */
export async function writeEnv(env: Record<string, string>): Promise<void> {
  const content = await loadEnvContent();
  const lines = content.split('\n');
  const updatedLines: string[] = [];
  const updatedKeys = new Set<string>();

  // Update existing keys in place
  for (const line of lines) {
    if (isCommentOrEmpty(line)) {
      updatedLines.push(line);
      continue;
    }

    const key = extractKey(line);
    if (key && key in env) {
      updatedLines.push(`${key}=${env[key]}`);
      updatedKeys.add(key);
    } else {
      updatedLines.push(line);
    }
  }

  // Append new keys that weren't found
  for (const [key, value] of Object.entries(env)) {
    if (!updatedKeys.has(key)) {
      updatedLines.push(`${key}=${value}`);
    }
  }

  await writeFile(ENV_FILE, `${updatedLines.join('\n')}\n`, 'utf-8');
}

/**
 * Update a single key in .env
 */
export async function updateEnvKey(key: string, value: string): Promise<void> {
  const env = await readEnv();
  env[key] = value;
  await writeEnv(env);
}
