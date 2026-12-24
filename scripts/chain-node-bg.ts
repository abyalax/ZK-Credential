import { unlink } from 'node:fs/promises';
import { PID_FILE, startChainNode } from './utils/chain-node.js';
import { runMain } from './utils/run-main.js';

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
  const child = await startChainNode();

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

await runMain(main);
