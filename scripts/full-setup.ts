/**
 * Full automated setup for local development.
 * Usage: pnpm setup:full
 *
 * This script:
 * 1. Starts Hardhat node in background (logs shown in terminal)
 * 2. Runs ZK setup (compile circuits, trusted setup)
 * 3. Syncs verifier contracts
 * 4. Builds contracts
 * 5. Generates issuer key
 * 6. Deploys contracts
 * 7. Leaves the node running
 *
 * All credentials are automatically written to .env
 */
/** biome-ignore-all lint/complexity/noExcessiveLinesPerFunction: <> */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '../src/infrastructure/proof-system/artifact-paths.js';

const PID_FILE = join(REPOSITORY_ROOT, '.chain-node.pid');

/**
 * Run a command and wait for it to complete
 */
function runCommand(command: string, args: string[], cwd: string = REPOSITORY_ROOT): Promise<void> {
  return new Promise((resolve, reject) => {
    console.log(`\n> ${command} ${args.join(' ')}`);

    const child = spawn(command, args, {
      cwd,
      stdio: 'inherit',
      shell: process.platform === 'win32', // NOSONAR(S4036): required for Windows pnpm execution
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Command failed with exit code ${code}`));
      }
    });

    child.on('error', (error) => {
      reject(error);
    });
  });
}

/**
 * Stop the background node if running
 */
async function stopNode(): Promise<void> {
  if (!existsSync(PID_FILE)) {
    return;
  }

  try {
    const pidStr = await readFile(PID_FILE, 'utf-8');
    const pid = Number.parseInt(pidStr.trim(), 10);

    console.log(`\nStopping Hardhat node (PID ${pid})...`);

    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // Process may have already stopped
      }
    }

    await unlink(PID_FILE);
    console.log('Hardhat node stopped');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Error stopping node:', error);
    }
  }
}

const main = async (): Promise<void> => {
  console.log(' Full Automated Setup \n');

  let nodeChild: ReturnType<typeof spawn> | null = null;

  try {
    await stopNode();
    // Step 1: Start Hardhat node in background (non-detached to show logs)
    console.log('Step 1: Starting Hardhat node...');
    nodeChild = spawn('pnpm', ['chain:node'], {
      stdio: 'inherit',
      shell: process.platform === 'win32', // NOSONAR(S4036): required for Windows pnpm execution
    });

    // Save PID
    await writeFile(PID_FILE, String(nodeChild.pid), 'utf-8');
    console.log(`Hardhat node started with PID ${nodeChild.pid}`);

    // Wait for node to be ready
    console.log('Waiting for node to start...');
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Step 2: ZK setup
    console.log('\nStep 2: Running ZK setup...');
    await runCommand('pnpm', ['setup:zk', 'full']);

    // Step 3: Sync verifier contracts
    console.log('\nStep 3: Syncing verifier contracts...');
    await runCommand('pnpm', ['chain:sync']);

    // Step 4: Build contracts
    console.log('\nStep 4: Building contracts...');
    await runCommand('pnpm', ['chain:build']);

    // Step 5: Generate issuer key
    console.log('\nStep 5: Generating issuer key...');
    await runCommand('pnpm', ['generate:issuer-key']);

    // Step 6: Deploy contracts
    console.log('\nStep 6: Deploying contracts...');
    await runCommand('pnpm', ['chain:deploy']);

    console.log('\nSetup Complete');
    console.log('All credentials have been written to .env');
    console.log('Hardhat node is running (logs appear in this terminal)');
    console.log('To stop the node, run: pnpm chain:node:stop');

    // Keep the node running - exit without killing it
    process.exit(0);
  } catch (error) {
    console.error('\nSetup Failed ===');
    console.error(error instanceof Error ? error.message : String(error));

    // Try to stop the node on failure
    if (nodeChild) {
      console.log('\nStopping background node...');
      nodeChild.kill('SIGTERM');
    }

    process.exitCode = 1;
  }
};

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
