/**
 * Utilities for organizing experiment results by timestamp and gas mode.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { byNewest } from '@zk-credential/shared/src/utilities/by-newest.js';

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

/**
 * Finds the latest timestamp folder in the results directory.
 * Returns undefined if no timestamp folders exist.
 */
export const findLatestTimestamp = async (repositoryRoot: string): Promise<string | undefined> => {
  const resultsDir = join(repositoryRoot, 'experiments', 'results');
  try {
    const entries = await readdir(resultsDir, { withFileTypes: true });
    const timestampFolders = entries
      .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}-\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort(byNewest);
    return timestampFolders[0];
  } catch {}
};

/**
 * Finds the latest timestamp folder that contains a specific file in a subdirectory.
 * @param repositoryRoot - The repository root directory
 * @param subfolder - The subfolder to check (e.g., 'gas', 'no-gas', 'privacy', 'scenarios')
 * @param filename - The filename to look for
 * Returns undefined if no matching timestamp folder exists.
 */
export const findLatestTimestampWithFile = async (
  repositoryRoot: string,
  subfolder: string,
  filename: string,
): Promise<string | undefined> => {
  const resultsDir = join(repositoryRoot, 'experiments', 'results');
  try {
    const entries = await readdir(resultsDir, { withFileTypes: true });
    const timestampFolders = entries
      .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}-\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort(byNewest);

    for (const timestamp of timestampFolders) {
      const filePath = join(resultsDir, timestamp, subfolder, filename);
      try {
        await readFile(filePath, 'utf8');
        return timestamp;
      } catch {
        // File doesn't exist in this timestamp, continue to next
      }
    }
    return undefined;
  } catch {
    return undefined;
  }
};

/**
 * Finds the latest timestamp folder that contains a specific file with a matching profile.
 * @param repositoryRoot - The repository root directory
 * @param subfolder - The subfolder to check (e.g., 'gas', 'no-gas')
 * @param filename - The filename to look for
 * @param featured - If true, accepts any profile. If false, only accepts core profile.
 * Returns undefined if no matching timestamp folder exists.
 */
export const findLatestTimestampWithProfile = async (
  repositoryRoot: string,
  subfolder: string,
  filename: string,
  featured: boolean,
): Promise<string | undefined> => {
  const resultsDir = join(repositoryRoot, 'experiments', 'results');
  try {
    const entries = await readdir(resultsDir, { withFileTypes: true });
    const timestampFolders = entries
      .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}-\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort(byNewest);

    for (const timestamp of timestampFolders) {
      const filePath = join(resultsDir, timestamp, subfolder, filename);
      try {
        const content = await readFile(filePath, 'utf8');
        const report = JSON.parse(content) as { environment?: { features?: { profile?: string } } };
        const profile = report.environment?.features?.profile ?? 'core';
        const isCore = profile === 'core';

        // If featured mode, accept any profile. If not featured, only accept core.
        if (featured || isCore) {
          return timestamp;
        }
      } catch {
        // File doesn't exist or can't be parsed, continue to next
      }
    }
    return undefined;
  } catch {
    return undefined;
  }
};
