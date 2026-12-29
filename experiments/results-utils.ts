/**
 * Utilities for organizing experiment results by timestamp and gas mode.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { byNewest } from '@zk-credential/shared/src/utilities/by-newest.js';

/** Node version and host, recorded next to every result. */
export const runtimeEnvironment = () => ({ node: process.version, platform: process.platform, arch: process.arch });

/**
 * Generates a timestamp string in format: YYYY-MM-DD-HHMMSS
 * Example: 2024-01-15-143022
 */
export const generateTimestamp = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}-${hours}${minutes}${seconds}`;
};

/**
 * Resolves the results directory path for a given timestamp and gas mode.
 * Structure: experiments/results/{timestamp}/{gas|no-gas}/
 */
export const resolveResultsPath = (repositoryRoot: string, timestamp: string, mode: 'with-gas' | 'no-gas'): string => {
  const gasFolder = mode === 'no-gas' ? 'no-gas' : 'gas';
  return `${repositoryRoot}/experiments/results/${timestamp}/${gasFolder}`;
};

/**
 * Resolves the results directory path for scenarios.
 * Structure: experiments/results/{timestamp}/scenarios/
 */
export const resolveScenariosPath = (repositoryRoot: string, timestamp: string): string => {
  return `${repositoryRoot}/experiments/results/${timestamp}/scenarios`;
};

/**
 * Resolves the results directory path for privacy experiments.
 * Structure: experiments/results/{timestamp}/privacy/
 */
export const resolvePrivacyPath = (repositoryRoot: string, timestamp: string): string => {
  return `${repositoryRoot}/experiments/results/${timestamp}/privacy`;
};

const resultsRoot = (repositoryRoot: string): string => join(repositoryRoot, 'experiments', 'results');

/** Timestamp folders, newest first. Throws when the results directory cannot be read. */
const listTimestampFolders = async (repositoryRoot: string): Promise<string[]> => {
  const entries = await readdir(resultsRoot(repositoryRoot), { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}-\d{6}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort(byNewest);
};

/** Newest timestamp folder whose `subfolder/filename` can be read and is accepted. */
const findNewestAccepted = async (
  repositoryRoot: string,
  subfolder: string,
  filename: string,
  accepts: (content: string) => boolean,
): Promise<string | undefined> => {
  try {
    for (const timestamp of await listTimestampFolders(repositoryRoot)) {
      try {
        const content = await readFile(join(resultsRoot(repositoryRoot), timestamp, subfolder, filename), 'utf8');
        if (accepts(content)) return timestamp;
      } catch {
        // File is missing or cannot be parsed in this folder, continue to the next one.
      }
    }
  } catch {
    // No results directory yet.
  }
};

/**
 * Finds the latest timestamp folder in the results directory.
 * Returns undefined if no timestamp folders exist.
 */
export const findLatestTimestamp = async (repositoryRoot: string): Promise<string | undefined> => {
  try {
    return (await listTimestampFolders(repositoryRoot))[0];
  } catch {}
};

/**
 * Finds the latest timestamp folder that contains a specific file in a subdirectory.
 * @param repositoryRoot - The repository root directory
 * @param subfolder - The subfolder to check (e.g., 'gas', 'no-gas', 'privacy', 'scenarios')
 * @param filename - The filename to look for
 * Returns undefined if no matching timestamp folder exists.
 */
export const findLatestTimestampWithFile = (
  repositoryRoot: string,
  subfolder: string,
  filename: string,
): Promise<string | undefined> => findNewestAccepted(repositoryRoot, subfolder, filename, () => true);

/**
 * Finds the latest timestamp folder that contains a specific file with a matching profile.
 * @param repositoryRoot - The repository root directory
 * @param subfolder - The subfolder to check (e.g., 'gas', 'no-gas')
 * @param filename - The filename to look for
 * @param featured - If true, accepts any profile. If false, only accepts core profile.
 * Returns undefined if no matching timestamp folder exists.
 */
export const findLatestTimestampWithProfile = (
  repositoryRoot: string,
  subfolder: string,
  filename: string,
  featured: boolean,
): Promise<string | undefined> =>
  findNewestAccepted(repositoryRoot, subfolder, filename, (content) => {
    const report = JSON.parse(content) as { environment?: { features?: { profile?: string } } };
    return featured || (report.environment?.features?.profile ?? 'core') === 'core';
  });
