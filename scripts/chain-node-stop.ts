/**
 * Stops the background Hardhat node.
 * Usage: pnpm chain:node:stop
 */
import { readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { kill } from 'node:process';
import { REPOSITORY_ROOT } from '../src/infrastructure/proof-system/artifact-paths.js';

const PID_FILE = join(REPOSITORY_ROOT, '.chain-node.pid');

const main = async (): Promise<void> => {
  try {
    const pidStr = await readFile(PID_FILE, 'utf-8');
    const pid = Number.parseInt(pidStr.trim(), 10);

    const log = (msg: string) => {
      try {
        process.stdout.write(`${msg}\n`);
      } catch {
        // Ignore EPIPE errors when stdout is closed
      }
    };

    // Suppress uncaught EPIPE errors
    process.stdout.on('error', () => {});
    process.stderr.on('error', () => {});

    log(`Stopping Hardhat node (PID ${pid})...`);

    try {
      kill(pid, 'SIGTERM');
      log('Sent SIGTERM to process');
    } catch {
      // On Windows, SIGTERM might not work, try SIGKILL
      try {
        kill(pid, 'SIGKILL');
        log('Sent SIGKILL to process');
      } catch {
        log('Process may have already stopped');
      }
    }

    await unlink(PID_FILE);
    log('Removed PID file');
    log('Hardhat node stopped');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      try {
        process.stdout.write('No PID file found - node may not be running\n');
      } catch {
        // Ignore EPIPE errors
      }
    } else {
      throw error;
    }
  }
};

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
