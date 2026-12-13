/**
 * Starts Hardhat node and keeps it running, forwarding all logs to the current terminal.
 * Usage: pnpm chain:node:bg
 *
 * This script starts the Hardhat node as a subprocess and keeps it alive while forwarding
 * all stdout/stderr to the parent process. The process continues running until manually stopped.
 */
import { spawn } from 'node:child_process';
import { unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '../src/infrastructure/proof-system/artifact-paths.js';

const PID_FILE = join(REPOSITORY_ROOT, '.chain-node.pid');

const main = async (): Promise<void> => {
  // Check if already running
  try {
    await unlink(PID_FILE);
    console.log('Removed old PID file');
  } catch {
    // File doesn't exist, that's fine
  }

  console.log('Starting Hardhat node...');
  console.log('Logs will appear in this terminal. Press Ctrl+C to stop.\n');

  // Start hardhat with inherited stdio to show logs in this terminal
  const child = spawn('pnpm', ['chain:node'], {
    stdio: 'inherit',
    shell: process.platform === 'win32', // NOSONAR(S4036): required for Windows pnpm execution
  });

  // Save PID for later cleanup
  await writeFile(PID_FILE, String(child.pid), 'utf-8');

  console.log(`Hardhat node started with PID ${child.pid}`);
  console.log(`PID file: ${PID_FILE}`);
  console.log('To stop the node from another terminal, run: pnpm chain:node:stop\n');

  // Handle child process exit
  child.on('close', async (code) => {
    console.log(`\nHardhat node exited with code ${code}`);
    try {
      await unlink(PID_FILE);
    } catch {
      // Ignore if file doesn't exist
    }
    process.exit(code ?? 0);
  });

  child.on('error', (error) => {
    console.error('Failed to start Hardhat node:', error);
    process.exit(1);
  });

  // Handle parent process termination
  process.on('SIGINT', () => {
    console.log('\nStopping Hardhat node...');
    child.kill('SIGTERM');
  });

  process.on('SIGTERM', () => {
    child.kill('SIGTERM');
  });
};

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
